'use strict';
// Generates the Cutthroat announcer clips into audio/ with ElevenLabs.
//   node scripts/generate-dart-audio.js [--force]
// Reads ELEVENLABS_API_KEY from .env; optional ELEVENLABS_VOICE_ID, ELEVENLABS_MODEL_ID.
// Existing files are kept unless --force is passed (use it after changing voice).

const fs   = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT  = path.join(ROOT, 'audio');
const API  = 'https://api.elevenlabs.io/v1';

const VOICE_SETTINGS = { stability: 0.35, similarity_boost: 0.75, style: 0.7, use_speaker_boost: true };
const FART_PROMPT    = 'short comedic wet fart sound effect';

const CLIPS = [];
for (const [prefix, word] of [['single', 'Single'], ['double', 'Double'], ['triple', 'Triple']]) {
  for (let n = 15; n <= 20; n++) CLIPS.push({ name: `${prefix}-${n}`, text: `${word} ${n}!` });
}
CLIPS.push({ name: 'single-bull', text: 'Bullseye!' });
CLIPS.push({ name: 'double-bull', text: 'Double Bullseye!' });
CLIPS.push({ name: 'fart', sfx: FART_PROMPT });

function loadEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  fs.readFileSync(file, 'utf8').split('\n').forEach(line => {
    const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  });
}

async function call(url, options = {}) {
  const res = await fetch(API + url, {
    ...options,
    headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status} on ${url}: ${(await res.text()).slice(0, 300)}`);
  return res;
}

// Higher is better; -1 means not British or Irish.
function scoreVoice(voice) {
  const labels = voice.labels || {};
  if (!/british|irish/i.test(labels.accent || '')) return -1;
  const text = [voice.name, voice.description, ...Object.values(labels)].join(' ').toLowerCase();
  return ['announcer', 'energetic', 'excited', 'sports', 'hype', 'upbeat', 'lively', 'confident']
    .reduce((score, word, i, all) => score + (text.includes(word) ? all.length - i : 0), 0);
}

async function pickVoice() {
  if (process.env.ELEVENLABS_VOICE_ID) {
    return { voice_id: process.env.ELEVENLABS_VOICE_ID, name: '(from ELEVENLABS_VOICE_ID)' };
  }
  const { voices } = await (await call('/voices')).json();
  const ranked = voices.map(v => ({ v, score: scoreVoice(v) }))
    .filter(x => x.score >= 0)
    .sort((a, b) => b.score - a.score);
  if (!ranked.length) {
    throw new Error('No British or Irish voice on this account. Add one in ElevenLabs or set ELEVENLABS_VOICE_ID.');
  }
  console.log('Candidates: ' + ranked.slice(0, 5).map(x => `${x.v.name} [${x.v.voice_id}]`).join(', '));
  return ranked[0].v;
}

async function generate(clip, voiceId) {
  const res = clip.sfx
    ? await call('/sound-generation', {
      method: 'POST',
      body: JSON.stringify({ text: clip.sfx, duration_seconds: 1, prompt_influence: 0.5 }),
    })
    : await call(`/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
      method: 'POST',
      body: JSON.stringify({
        text: clip.text,
        model_id: process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2',
        voice_settings: VOICE_SETTINGS,
      }),
    });
  const file = path.join(OUT, clip.name + '.mp3');
  // Write then rename so an interrupted run never leaves a truncated clip behind.
  fs.writeFileSync(file + '.tmp', Buffer.from(await res.arrayBuffer()));
  fs.renameSync(file + '.tmp', file);
}

async function main() {
  const force = process.argv.includes('--force');
  fs.mkdirSync(OUT, { recursive: true });
  const todo = CLIPS.filter(c => force || !fs.existsSync(path.join(OUT, c.name + '.mp3')));
  if (!todo.length) return console.log(`All ${CLIPS.length} clips exist. Use --force to regenerate.`);

  loadEnv();
  if (!process.env.ELEVENLABS_API_KEY) throw new Error('ELEVENLABS_API_KEY is not set (add it to .env).');

  let voice = null;
  if (todo.some(c => c.text)) {
    voice = await pickVoice();
    console.log(`Voice: ${voice.name} [${voice.voice_id}] (override with ELEVENLABS_VOICE_ID)`);
  }
  for (const clip of todo) {
    await generate(clip, voice && voice.voice_id);
    console.log(`  audio/${clip.name}.mp3`);
  }
  console.log(`Generated ${todo.length}, skipped ${CLIPS.length - todo.length}.`);
}

if (require.main === module) {
  main().catch(err => { console.error(err.message); process.exitCode = 1; });
}

module.exports = { CLIPS, scoreVoice };
