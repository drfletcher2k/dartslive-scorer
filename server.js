'use strict';

const express    = require('express');
const https      = require('https');
const http       = require('http');
const crypto     = require('crypto');
const fs         = require('fs');
const path       = require('path');
const os         = require('os');
const { execFileSync } = require('child_process');

// Load .env (KEY=VALUE per line) without adding a dependency. Existing
// process.env values (e.g. set by pm2/systemd) always win.
const ENV_FILE = path.join(__dirname, '.env');
if (fs.existsSync(ENV_FILE)) {
  fs.readFileSync(ENV_FILE, 'utf8').split('\n').forEach(line => {
    const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  });
}

const app        = express();
const PORT       = 3180;
const DATA_DIR   = path.join(__dirname, 'data');
const DATA_FILE  = path.join(DATA_DIR, 'history.json');
const CERT_DIR   = path.join(__dirname, 'certs');
const CERT_FILE  = path.join(CERT_DIR, 'cert.pem');
const KEY_FILE   = path.join(CERT_DIR, 'key.pem');
const DARTBOARD_OVERLAY_FILE = path.join(__dirname, 'dartboard-overlay.html');
const COLUMN_OVERLAY_FILE    = path.join(__dirname, 'overlay.html');
const CLOCK_OVERLAY_FILE     = path.join(__dirname, 'clock.html');
const SCENE_FILE             = path.join(__dirname, 'scene.html');

// ---------------------------------------------------------------------------
// Home Assistant LED ring integration (optional — no-ops if unconfigured)
// ---------------------------------------------------------------------------
const HA_BASE_URL = process.env.HA_BASE_URL || '';
const HA_TOKEN    = process.env.HA_TOKEN    || '';
const HA_SCRIPTS   = {
  game_on:  process.env.HA_SCRIPT_GAME_ON  || 'script.dartboard_game_on',
  game_off: process.env.HA_SCRIPT_GAME_OFF || 'script.dartboard_game_off',
  winner:   process.env.HA_SCRIPT_WINNER   || 'script.dartboard_winner',
};

app.use(express.json());
app.use(express.static(__dirname));

if (!fs.existsSync(DATA_DIR))  fs.mkdirSync(DATA_DIR);
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '[]');

app.get('/api/history', (req, res) => {
  try {
    res.json(JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')));
  } catch (e) {
    res.json([]);
  }
});

app.post('/api/history', (req, res) => {
  try {
    const history = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    history.push(req.body);
    fs.writeFileSync(DATA_FILE, JSON.stringify(history, null, 2));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Fire-and-forget: tell Home Assistant to run the script for this LED event.
// Always responds fast so a slow/unreachable HA never stalls the scoring UI.
app.post('/api/led', (req, res) => {
  const entityId = HA_SCRIPTS[req.body.event];
  if (!entityId) return res.status(400).json({ error: 'unknown event' });

  res.json({ ok: true });
  if (!HA_BASE_URL || !HA_TOKEN) return; // LED integration not configured

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  fetch(`${HA_BASE_URL}/api/services/script/turn_on`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${HA_TOKEN}`,
      'Content-Type':  'application/json',
    },
    body: JSON.stringify({ entity_id: entityId }),
    signal: controller.signal,
  })
    .catch(e => console.error(`HA LED call failed (${req.body.event}):`, e.message))
    .finally(() => clearTimeout(timeout));
});

// Duck the main floor music while an announcer clip plays. The clips play in the
// browser, so the scorer tells us when one starts and ends; we lower the HA
// player's volume only if it is playing, then put the exact level back.
const DUCK_PLAYER   = process.env.HA_DUCK_PLAYER || 'media_player.main_floor_player_sp';
const DUCK_FACTOR   = Number(process.env.HA_DUCK_FACTOR) || 0.25;
const DUCK_HOLD_MS  = 600;   // keeps volume down across back-to-back clips
const DUCK_MAX_MS   = 8000;  // safety net if the "off" call never arrives
let duckOriginal = null;     // volume to restore, null when not ducked
let duckTimer = null;
let duckBusy = Promise.resolve();

function haFetch(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  return fetch(`${HA_BASE_URL}${path}`, {
    ...options,
    headers: { 'Authorization': `Bearer ${HA_TOKEN}`, 'Content-Type': 'application/json' },
    signal: controller.signal,
  }).finally(() => clearTimeout(timeout));
}

function setDuckVolume(level) {
  return haFetch('/api/services/media_player/volume_set', {
    method: 'POST',
    body: JSON.stringify({ entity_id: DUCK_PLAYER, volume_level: level }),
  });
}

function duckDown() {
  clearTimeout(duckTimer);
  duckTimer = setTimeout(duckUp, DUCK_MAX_MS);
  if (duckOriginal !== null) return Promise.resolve();
  return haFetch(`/api/states/${DUCK_PLAYER}`)
    .then(r => r.json())
    .then(s => {
      const level = s && s.attributes && s.attributes.volume_level;
      if (s.state !== 'playing' || typeof level !== 'number') return;
      duckOriginal = level;
      return setDuckVolume(Math.max(0, level * DUCK_FACTOR));
    });
}

function duckUp() {
  clearTimeout(duckTimer);
  duckTimer = null;
  if (duckOriginal === null) return Promise.resolve();
  const level = duckOriginal;
  duckOriginal = null;
  return setDuckVolume(level);
}

app.post('/api/duck', (req, res) => {
  res.json({ ok: true });
  if (!HA_BASE_URL || !HA_TOKEN) return;
  if (req.body && req.body.on) {
    duckBusy = duckBusy.then(duckDown);
  } else {
    clearTimeout(duckTimer);
    duckTimer = setTimeout(() => { duckBusy = duckBusy.then(duckUp); }, DUCK_HOLD_MS);
  }
  duckBusy = duckBusy.catch(e => console.error('HA duck call failed:', e.message));
});

// ---------------------------------------------------------------------------
// Live overlay feed — the scoring client mirrors its current game state here
// and OBS (or any spectator) subscribes over SSE. Memory only, never persisted.
// ---------------------------------------------------------------------------
let liveState = { active: false };
const liveClients = new Set();

let overlayState = { darts: [] };
const overlayClients = new Set();
// SSE twin of the WebSocket feed - the HTTPS port has no WS upgrade handler, so
// scene.html's dartboard (any browser, HA dashboard) listens here instead.
const overlaySseClients = new Set();

function normaliseOverlayRing(value) {
  const ring = String(value || '').trim().toUpperCase();
  if (['T', 'TRIPLE', 'TREBLE'].includes(ring)) return 'T';
  if (['D', 'DOUBLE'].includes(ring)) return 'D';
  if (['BULL', 'SB', 'OUTERBULL', '25'].includes(ring)) return 'BULL';
  if (['DBULL', 'DB', 'D25', '50'].includes(ring)) return 'DBULL';
  if (['MISS', 'M', 'OUT', '0'].includes(ring)) return 'MISS';
  if (['SI', 'IS', 'INNER', 'SINGLE_INNER'].includes(ring)) return 'SI';
  return 'S';
}

// 'scored' | 'none' | undefined - whether the throw was worth anything. The
// overlay colours the bed green or grey with it. Anything else is dropped, so a
// malformed value leaves the bed neutral rather than propagating.
function normaliseOverlayVerdict(value) {
  return (value === 'scored' || value === 'none') ? value : undefined;
}

function normaliseOverlayDart(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const segment = Number.parseInt(raw.segment, 10);
  const ring = normaliseOverlayRing(raw.ring);
  // NB: this is a WHITELIST - a field not named here never reaches the overlay.
  // That is exactly what silently swallowed 'verdict' when it was first added.
  const verdict = normaliseOverlayVerdict(raw.verdict);
  if (ring === 'BULL' || ring === 'DBULL') return { segment: 25, ring, verdict };
  if (ring === 'MISS') return { segment: Number.isFinite(segment) ? segment : 0, ring, verdict };
  if (!Number.isFinite(segment) || segment < 1 || segment > 20) return null;
  return { segment, ring, verdict };
}

function overlayWsFrame(payload) {
  const body = Buffer.from(payload);
  const length = body.length;
  // Server->client frames are never masked. Under 126 bytes the length rides in
  // the second byte; 126..65535 put 126 there and follow with a 16-bit big-endian
  // length. This used to throw above 125, which was survivable only while a dart
  // was two fields - a 3-dart 'state' sync carrying verdicts is about 166 bytes
  // and would have taken the whole state broadcast down.
  if (length < 126) return Buffer.concat([Buffer.from([0x81, length]), body]);
  if (length < 65536) {
    const header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(length, 2);
    return Buffer.concat([header, body]);
  }
  throw new Error('overlay frame too large');
}

function overlayBroadcast(message, options = {}) {
  const payload = JSON.stringify(message);
  const frame = overlayWsFrame(payload);
  for (const socket of overlayClients) {
    if (!socket.destroyed && socket.writable) socket.write(frame);
  }
  for (const res of overlaySseClients) res.write(`data: ${payload}\n\n`);
  if (message.type === 'throw' && Number.isFinite(options.sourceTs)) {
    const delta = Date.now() - options.sourceTs;
    console.log(`[overlay] ${message.ring}${message.segment} relay delta=${delta}ms`);
  } else if (message.type === 'clear') {
    console.log('[overlay] clear');
  }
}

function overlaySetState(darts) {
  overlayState = { darts: darts.slice(0, 3) };
}

function mountOverlay(target) {
  target.post('/api/overlay/event', (req, res) => {
    const type = String(req.body?.type || '').trim().toLowerCase();
    if (type === 'clear') {
      overlaySetState([]);
      overlayBroadcast({ type: 'clear' });
      return res.json({ ok: true });
    }
    if (type !== 'throw') return res.status(400).json({ error: 'unknown overlay event' });

    const dart = normaliseOverlayDart(req.body);
    if (!dart) return res.status(400).json({ error: 'invalid dart event' });

    const message = { type: 'throw', ...dart };
    overlayState = { darts: [...overlayState.darts, dart].slice(-3) };
    overlayBroadcast(message, { sourceTs: Number(req.body?.sourceTs) });
    return res.json({ ok: true });
  });

  target.post('/api/overlay/state', (req, res) => {
    const darts = Array.isArray(req.body?.darts)
      ? req.body.darts.map(normaliseOverlayDart).filter(Boolean).slice(0, 3)
      : [];
    overlaySetState(darts);
    overlayBroadcast({ type: 'state', darts: overlayState.darts });
    res.json({ ok: true });
  });

  target.get('/api/overlay/state', (req, res) => {
    res.json({ type: 'state', darts: overlayState.darts });
  });

  target.get('/api/overlay/stream', (req, res) => {
    res.writeHead(200, {
      'Content-Type':  'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection':    'keep-alive',
    });
    res.write(`data: ${JSON.stringify({ type: 'state', darts: overlayState.darts })}\n\n`);
    overlaySseClients.add(res);
    const ping = setInterval(() => res.write(': ping\n\n'), 25000);
    req.on('close', () => { clearInterval(ping); overlaySseClients.delete(res); });
  });
}

function mountLive(target) {
  target.post('/api/live', (req, res) => {
    liveState = req.body;
    res.json({ ok: true });
    const frame = `data: ${JSON.stringify(liveState)}\n\n`;
    for (const client of liveClients) client.write(frame);
  });

  target.get('/api/live', (req, res) => res.json(liveState));

  target.get('/api/live/stream', (req, res) => {
    res.writeHead(200, {
      'Content-Type':  'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection':    'keep-alive',
    });
    res.write(`data: ${JSON.stringify(liveState)}\n\n`);
    liveClients.add(res);
    // Keep proxies and OBS's CEF from dropping an idle connection
    const ping = setInterval(() => res.write(': ping\n\n'), 25000);
    req.on('close', () => { clearInterval(ping); liveClients.delete(res); });
  });
}

mountLive(app);
mountOverlay(app);

// ---------------------------------------------------------------------------
// Self-signed certificate — generated once, stored in certs/
// Includes the machine's LAN IP in the SAN so Chrome accepts it.
// ---------------------------------------------------------------------------
function getLanIP() {
  for (const nets of Object.values(os.networkInterfaces())) {
    for (const net of nets) {
      if (net.family === 'IPv4' && !net.internal) return net.address;
    }
  }
  return '127.0.0.1';
}

function generateCert(ip) {
  if (!fs.existsSync(CERT_DIR)) fs.mkdirSync(CERT_DIR);
  execFileSync('openssl', [
    'req', '-x509', '-newkey', 'rsa:2048', '-sha256',
    '-days', '3650', '-nodes',
    '-keyout', KEY_FILE,
    '-out',    CERT_FILE,
    '-subj',   '/CN=dartslive-scorer',
    '-addext', `subjectAltName=IP:${ip},IP:127.0.0.1,DNS:localhost`,
  ]);
  console.log(`Certificate generated for IP: ${ip}`);
}

const lanIP = getLanIP();

if (!fs.existsSync(CERT_FILE) || !fs.existsSync(KEY_FILE)) {
  generateCert(lanIP);
}

const httpsOptions = {
  key:  fs.readFileSync(KEY_FILE),
  cert: fs.readFileSync(CERT_FILE),
};

// HTTP on 3181 serves the overlays, scene.html and their live feeds to the LAN
// (e.g. the HA darts-view dashboard) - no self-signed cert to accept, and the
// overlays need no Web Bluetooth, so they don't need a secure context.
// Everything else on 3181 still redirects to HTTPS (handles stale bookmarks).
const httpApp = express();
httpApp.use(express.json());
mountLive(httpApp);
mountOverlay(httpApp);
// Two different overlays, two different URLs. '/overlay.html' is the column
// scoreboard's long-standing URL and an OBS browser source points at it, so it
// must NOT be folded in with the dartboard routes.
httpApp.get('/overlay.html', (req, res) => {
  res.sendFile(COLUMN_OVERLAY_FILE);
});
httpApp.get(['/overlay', '/dartboard-overlay.html'], (req, res) => {
  res.sendFile(DARTBOARD_OVERLAY_FILE);
});
httpApp.get('/clock.html', (req, res) => {
  res.sendFile(CLOCK_OVERLAY_FILE);
});
httpApp.get('/scene.html', (req, res) => {
  res.sendFile(SCENE_FILE);
});
httpApp.use((req, res) => {
  const host = (req.headers.host || '').replace(/:.*/, '');
  res.writeHead(301, { Location: `https://${host}:${PORT}${req.url}` });
  res.end();
});
const httpServer = http.createServer(httpApp);
httpServer.on('upgrade', (req, socket) => {
  if (req.url !== '/overlay/ws') {
    socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
    socket.destroy();
    return;
  }
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
    socket.destroy();
    return;
  }
  const accept = crypto
    .createHash('sha1')
    .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`, 'binary')
    .digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n'
    + 'Upgrade: websocket\r\n'
    + 'Connection: Upgrade\r\n'
    + `Sec-WebSocket-Accept: ${accept}\r\n`
    + '\r\n'
  );
  overlayClients.add(socket);
  socket.write(overlayWsFrame(JSON.stringify({ type: 'state', darts: overlayState.darts })));
  socket.on('close', () => overlayClients.delete(socket));
  socket.on('end', () => overlayClients.delete(socket));
  socket.on('error', () => overlayClients.delete(socket));
});
httpServer.listen(3181, '0.0.0.0');

https.createServer(httpsOptions, app).listen(PORT, '0.0.0.0', () => {
  console.log(`Dartslive scorer running at https://localhost:${PORT}`);
  console.log(`Network access:             https://${lanIP}:${PORT}`);
  console.log(`\nFirst visit: click Advanced → Proceed to accept the self-signed certificate.`);
  console.log(`OBS scoreboard overlay:     http://127.0.0.1:3181/overlay.html`);
  console.log(`OBS dartboard overlay:      http://127.0.0.1:3181/overlay?ws=ws://127.0.0.1:3181/overlay/ws`);
  console.log(`Scene (LAN, plain http):    http://${lanIP}:3181/scene.html`);
  console.log(`Old http:// bookmarks on port 3181 will redirect automatically.\n`);
});
