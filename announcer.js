'use strict';
// Cutthroat Cricket announcer: preloaded clips, one at a time, plus the app-wide
// sound toggle. Clips come from scripts/generate-dart-audio.js.

(function (root) {
  const MUTE_KEY = 'dartslive-sound-muted';
  const WAKE_LEAD = 0.2;      // head start after idle so a sleeping output cannot eat the clip
  const IDLE_SECONDS = 1.5;
  const FART_SECONDS = 0.8;   // fart.mp3 runs 2 s; cut it here with a quick fade

  // Which clip a Cutthroat dart earns. marksBefore is the thrower's marks on the
  // number before throwDart(). A dart counts if it adds a mark the thrower still
  // needed or dealt points to an open opponent; everything else is a fart.
  function clipForDart(segment, result, marksBefore) {
    if (!result || !result.valid) return null;
    const n = result.number;
    const counted = n != null && (result.pointsScored > 0 || (marksBefore != null && marksBefore < 3));
    if (!counted) return 'fart';
    const prefix = { 1: 'single', 2: 'double', 3: 'triple' }[segment.multiplier];
    return prefix + '-' + (n === 25 ? 'bull' : n);
  }

  const CLIP_NAMES = ['fart', 'single-bull', 'double-bull'];
  for (const prefix of ['single', 'double', 'triple']) {
    for (let n = 15; n <= 20; n++) CLIP_NAMES.push(prefix + '-' + n);
  }

  const buffers = new Map();
  const loading = new Set();
  let ctx = null;
  let current = null;
  let synthFart = null;
  let muted = false;
  let lastPlayed = -Infinity;   // context time of the last clip start

  function context() {
    if (!ctx) {
      ctx = new (root.AudioContext || root.webkitAudioContext)();
      keepWarm(ctx);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  // The output device powers down when idle and eats the start of the first clip
  // ("triple twenty" played as "twenty"). Digital silence does not keep Bluetooth
  // or HDMI outputs awake, so play a 25 Hz tone that speakers cannot reproduce.
  function keepWarm(ac) {
    try {
      const osc = ac.createOscillator();
      const level = ac.createGain();
      osc.frequency.value = 25;
      level.gain.value = 0.06;
      osc.connect(level);
      level.connect(ac.destination);
      osc.start();
    } catch (_) { /* audio must never interrupt scoring */ }
  }

  // Where the sound starts and the gain that brings its peak to a common level,
  // so quiet callouts match the fart and no clip opens with dead air.
  function cue(buffer) {
    const data = buffer.getChannelData(0);
    let first = -1;
    let peak = 0;
    for (let i = 0; i < data.length; i++) {
      const level = Math.abs(data[i]);
      if (first < 0 && level > 0.02) first = i;
      if (level > peak) peak = level;
    }
    return {
      offset: Math.max(0, first) / buffer.sampleRate,
      gain: peak ? 0.9 / peak : 1,
    };
  }

  // Missing clips are retried on the next game start, so newly generated files
  // are picked up without a page reload.
  function preload() {
    for (const name of CLIP_NAMES) {
      if (buffers.has(name) || loading.has(name)) continue;
      loading.add(name);
      fetch('audio/' + name + '.mp3')
        .then(res => (res.ok ? res.arrayBuffer() : null))
        .then(data => data && context().decodeAudioData(data))
        .then(buffer => { if (buffer) buffers.set(name, { buffer, ...cue(buffer) }); })
        .catch(() => {})
        .finally(() => loading.delete(name));
    }
  }

  // Stand-in used until fart.mp3 exists.
  function makeFart() {
    const ac = context();
    const length = Math.floor(ac.sampleRate * 0.45);
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      phase += (95 - 45 * t + (Math.random() - 0.5) * 60) / ac.sampleRate;
      const buzz = (phase % 1) < 0.35 ? 1 : -0.4;
      data[i] = 0.35 * buzz * Math.min(1, t * 25) * (1 - t);
    }
    return buffer;
  }

  function stop() {
    if (!current) return;
    try { current.stop(); } catch (_) { /* already ended */ }
    current = null;
  }

  // Cuts off whatever is playing. fallback runs when the clip is not loaded.
  function play(name, fallback) {
    try {
      stop();
      if (muted || !name) return;
      let clip = buffers.get(name);
      if (!clip && name === 'fart') clip = synthFart || (synthFart = { buffer: makeFart(), offset: 0, gain: 1 });
      if (!clip) { if (fallback) fallback(); return; }
      const source = context().createBufferSource();
      const volume = context().createGain();
      source.buffer = clip.buffer;
      volume.gain.value = clip.gain;
      source.connect(volume);
      volume.connect(context().destination);
      const now = context().currentTime;
      const startAt = now + (now - lastPlayed > IDLE_SECONDS ? WAKE_LEAD : 0);
      lastPlayed = startAt;
      source.start(startAt, clip.offset);
      if (name === 'fart') {
        const end = startAt + FART_SECONDS;
        volume.gain.setValueAtTime(clip.gain, end - 0.15);
        volume.gain.linearRampToValueAtTime(0, end);
        source.stop(end);
      }
      current = source;
    } catch (_) { /* audio must never interrupt scoring */ }
  }

  function renderToggles() {
    document.querySelectorAll('.sound-toggle').forEach(btn => {
      btn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
      btn.setAttribute('aria-pressed', String(muted));
    });
  }

  function init() {
    try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (_) { /* private mode */ }
    document.querySelectorAll('.ble-bar').forEach(bar => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sound-toggle';
      btn.addEventListener('click', () => {
        muted = !muted;
        if (muted) stop();
        try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (_) { /* ignore */ }
        renderToggles();
      });
      bar.appendChild(btn);
    });
    renderToggles();
    // BLE darts are not user gestures; any tap unlocks audio for them.
    document.addEventListener('pointerdown', () => {
      try { context(); } catch (_) { /* audio not available */ }
    });
  }

  const api = { clipForDart, CLIP_NAMES, preload, play, stop, init, isMuted: () => muted };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Announcer = api;
})(typeof window !== 'undefined' ? window : globalThis);
