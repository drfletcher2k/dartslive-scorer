// Builds narration text from src/data.json, synthesizes it with local Windows SAPI,
// times each line into its scene slot, and writes captions (SRT/TXT) plus src/narration.json.
// Also synthesizes two short restrained sound effects (no third-party audio).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const data = JSON.parse(readFileSync(path.join(root, 'src/data.json'), 'utf8'));
const pubDir = path.join(root, 'public/narration');
const sfxDir = path.join(root, 'public/sfx');
const outDir = path.join(root, 'narration');
for (const d of [pubDir, sfxDir, outDir]) mkdirSync(d, { recursive: true });
for (const f of readdirSync(pubDir)) unlinkSync(path.join(pubDir, f));

// ---------- number words ----------
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function words(n) {
  if (!Number.isInteger(n)) {
    const [a, b] = String(+n.toFixed(2)).split('.');
    return `${words(+a)} point ${b.split('').map((d) => ONES[+d]).join(' ')}`;
  }
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '');
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} hundred` + (n % 100 ? ` ${words(n % 100)}` : '');
  return String(n);
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const month = (ts) => new Date(ts).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'long' });
const year = (ts) => +new Date(ts).toLocaleDateString('en-US', { timeZone: 'America/New_York', year: 'numeric' });
const yearWords = (y) => `${words(Math.floor(y / 100))} ${words(y % 100)}`;
const mprText = (v) => v.toFixed(2);

// ---------- lines (spoken + caption), derived from data ----------
const g0 = data.games[0];
const rr = data.roundsRecord;
const mt = data.mpr.top;
const second = data.mpr.sameGame[0];
const st = data.streak;

function roundsLine() {
  const n = rr.rounds;
  const [a, b, c] = rr.games;
  if (rr.games.length === 3 && a.winner === b.winner && c.winner !== a.winner) {
    return {
      spoken: `${a.winner} sets the ${words(n)}-round benchmark, then does it again. In ${month(c.ts)}, ${c.winner} joins ${a.winner}. The record is shared.`,
      caption: `${a.winner} sets the ${n}-round benchmark, then does it again. In ${month(c.ts)}, ${c.winner} joins ${a.winner}. The record is shared.`,
    };
  }
  const holders = [...new Set(rr.games.map((g) => g.winner))];
  const t = `The ${n}-round record belongs to ${holders.join(' and ')}.`;
  return { spoken: t.replace(String(n), words(n)), caption: t };
}

// slot = [start seconds, latest end seconds]
const r60 = data.rating.ranking60;
const ratingWords = (v) => words(+v.toFixed(2));
const lines = [
  { slot: [0.4, 5.1],
    spoken: `Every game leaves a mark. Our recorded story starts in ${month(g0.ts)}, ${yearWords(year(g0.ts))}.`,
    caption: `Every game leaves a mark. Our recorded story starts in ${month(g0.ts)} ${year(g0.ts)}.` },
  { slot: [5.4, 12.0],
    spoken: 'Then the names keep coming. New rivals. Familiar faces. Everyone becomes part of the story.',
    caption: 'Then the names keep coming. New rivals. Familiar faces. Everyone becomes part of the story.' },
  { slot: [12.4, 19.6],
    spoken: 'Our ranking is not total wins. Every game gives each player a fair share: one half with two players, one quarter with four.',
    caption: 'Our ranking is not total wins. Every game gives each player a fair share: ½ with two players, ¼ with four.' },
  { slot: [19.8, 26.8],
    spoken: 'Add up those shares to get expected wins. Your rating is wins divided by expected wins. One point oh is even.',
    caption: 'Add up those shares to get expected wins. Your rating is wins ÷ expected wins. 1.0× is even.' },
  { slot: [27.4, 33.0],
    spoken: `Here is the rolling ${words(data.rating.windowDays)}-day rating, game by game. Watch the lead change hands.`,
    caption: `Here is the rolling ${data.rating.windowDays}-day rating, game by game. Watch the lead change hands.` },
  { slot: [39.2, 44.8],
    spoken: `At the latest result: ${r60.slice(0, 3).map((p) => `${p.name} ${ratingWords(p.rating)}`).join(', ')}.`,
    caption: `At the latest result: ${r60.slice(0, 3).map((p) => `${p.name} ${p.rating.toFixed(2)}×`).join(', ')}.` },
  { slot: [45.6, 55.6], ...roundsLine() },
  { slot: [56.6, 65.8],
    spoken: `Once marks per round are tracked, another race begins. ${mt.holders.join(' and ')} reaches ${words(mt.v)}. ${second.name} hits ${words(second.v)} in that same game.`,
    caption: `Once marks per round are tracked, another race begins. ${mt.holders.join(' and ')} reaches ${mprText(mt.v)}. ${second.name} hits ${mprText(second.v)} in that same game.` },
  { slot: [66.4, 73.8],
    spoken: `${st.runs[0].name} strings together ${words(st.len)} straight wins. ${cap(words(data.totals.games))} games recorded. And every player has helped write this.`,
    caption: `${st.runs[0].name} strings together ${st.len} straight wins. ${data.totals.games} games recorded. And every player has helped write this.` },
  { slot: [74.8, 78.6],
    spoken: "Who's writing the next record?",
    caption: "Who's writing the next record?" },
];

function wavSeconds(file) {
  const b = readFileSync(file);
  let off = 12, rate = 48000;
  while (off < b.length) {
    const id = b.toString('ascii', off, off + 4); const size = b.readUInt32LE(off + 4);
    if (id === 'fmt ') rate = b.readUInt32LE(off + 12);
    if (id === 'data') {
      const n = size / 2; const s = new Array(n);
      for (let i = 0; i < n; i++) s[i] = b.readInt16LE(off + 8 + i * 2) / 32768;
      const pad = Math.round(rate * 0.04);
      let a = s.findIndex((v) => Math.abs(v) > 0.01); let z = n - 1;
      while (z > 0 && Math.abs(s[z]) <= 0.01) z--;
      a = Math.max(0, a - pad); z = Math.min(n - 1, z + pad);
      const trimmed = s.slice(a, z + 1);
      writeWav(file, trimmed, rate);
      return trimmed.length / rate;
    }
    off += 8 + size + (size % 2);
  }
  throw new Error(`no data chunk in ${file}`);
}

const out = [];
lines.forEach((l, idx) => {
  const file = path.join(pubDir, `line-${idx + 1}.wav`);
  const room = l.slot[1] - l.slot[0];
  let dur = Infinity, rate = 0;
  for (rate = 0; rate <= 5 && dur > room; rate++) {
    execFileSync('pwsh', ['-NoProfile', '-NonInteractive', '-File', path.join(here, 'tts.ps1'), '-Text', l.spoken, '-Out', file, '-Rate', String(rate)], { stdio: 'pipe', windowsHide: true });
    dur = wavSeconds(file);
  }
  if (dur > room) throw new Error(`line ${idx + 1} (${dur.toFixed(2)}s) does not fit its ${room}s slot`);
  out.push({ id: idx + 1, file: `narration/line-${idx + 1}.wav`, start: l.slot[0], end: +(l.slot[0] + dur).toFixed(3), rate: rate - 1, spoken: l.spoken, caption: l.caption });
});

writeFileSync(path.join(root, 'src/narration.json'), JSON.stringify(out, null, 2));
const srtTime = (s) => {
  const ms = Math.round(s * 1000);
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
writeFileSync(path.join(outDir, 'narration.srt'), out.map((l, i) => `${i + 1}\n${srtTime(l.start)} --> ${srtTime(Math.min(79, l.end + 0.4))}\n${l.caption}\n`).join('\n'));
writeFileSync(path.join(outDir, 'narration.txt'),
  '# Every Game Leaves a Mark - narration (voice: local Windows SAPI "Microsoft Zira Desktop")\n\n' +
  out.map((l) => `[${l.start.toFixed(1)}s-${l.end.toFixed(1)}s] ${l.caption}`).join('\n') + '\n');

// ---------- sound effects: synthesized, restrained ----------
function writeWav(file, samples, rate = 48000) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(s * 32767))), 44 + i * 2));
  writeFileSync(file, b);
}
function tone(seconds, f0, f1, decay, amp, bright) {
  const n = Math.round(48000 * seconds); const s = new Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / 48000; const f = f1 + (f0 - f1) * Math.exp(-t * 18);
    ph += (2 * Math.PI * f) / 48000;
    const env = Math.min(1, t / 0.004) * Math.exp(-t * decay);
    s[i] = amp * env * (Math.sin(ph) + bright * Math.sin(2 * ph) * Math.exp(-t * 30));
  }
  return s;
}
writeWav(path.join(sfxDir, 'impact.wav'), tone(0.6, 220, 110, 7, 0.55, 0.35)); // new record
writeWav(path.join(sfxDir, 'soft.wav'), tone(0.45, 520, 390, 9, 0.28, 0.15)); // matched record / reveal

out.forEach((l) => console.log(`${l.id} ${l.start.toFixed(2)}-${l.end.toFixed(2)}s rate=${l.rate} ${l.caption}`));
