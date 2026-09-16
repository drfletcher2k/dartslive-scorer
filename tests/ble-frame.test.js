// Regression test for the dlb0003 frame parser, built from REAL captured frames.
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'ble.js'), 'utf8');
eval(src + ';globalThis.DartsLiveBLE = DartsLiveBLE;');

let bad = 0;
const accept = [
  { hex: 'A1 03 10 00 00', raw: [161, 3, 16, 0, 0], label: 'S16',   score: 16, band: 'inner' }, // captured
  { hex: 'A1 03 24 00 00', raw: [161, 3, 36, 0, 0], label: 'S16',   score: 16, band: 'outer' },
  { hex: 'A1 03 14 00 00', raw: [161, 3, 20, 0, 0], label: 'S20',   score: 20, band: 'inner' }, // last inner byte
  { hex: 'A1 03 15 00 00', raw: [161, 3, 21, 0, 0], label: 'S1',    score: 1,  band: 'outer' }, // first outer byte
  { hex: 'A1 03 47 00 00', raw: [161, 3, 71, 0, 0], label: 'T11',   score: 33 }, // captured
  { hex: 'A1 03 3C 00 00', raw: [161, 3, 60, 0, 0], label: 'D20',   score: 40 },
  { hex: 'A1 03 52 00 00', raw: [161, 3, 82, 0, 0], label: 'DBULL', score: 50 },
  { hex: 'A1 03 51 00 00', raw: [161, 3, 81, 0, 0], label: 'BULL',  score: 25 },
  { hex: 'A1 03 00 00 00', raw: [161, 3, 0, 0, 0],  label: 'MISS',  score: 0  },
  { hex: 'A2 03 10 00 00', raw: [162, 3, 16, 0, 0], label: 'S16',   score: 16, band: 'inner' }, // tolerated alt
];
const show = s => s ? s.label + ' (' + s.score + ')' + (s.band ? ' ' + s.band : '') : 'REJECTED';
for (const c of accept) {
  const seg = DartsLiveBLE.parseDart(new Uint8Array(c.raw));
  const ok = seg && seg.label === c.label && seg.score === c.score && seg.band === c.band;
  if (!ok) bad++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.hex} -> ${show(seg)}  expected ${c.label} (${c.score})${c.band ? ' ' + c.band : ''}`);
}

const reject = [
  ['wrong length', [161, 3, 16, 0]],
  ['wrong byte[1]', [161, 9, 16, 0, 0]],
  ['all zero header', [0, 0, 0, 0, 0]],
];
for (const [name, raw] of reject) {
  const ok = DartsLiveBLE.parseDart(new Uint8Array(raw)) === null;
  if (!ok) bad++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  correctly rejects ${name}`);
}

console.log(bad === 0 ? '\nALL PASS' : `\n${bad} FAILURE(S)`);
process.exit(bad ? 1 : 0);
