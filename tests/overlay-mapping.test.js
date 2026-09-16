// Verifies that a real BLE frame, decoded by ble.js, maps to the ring/segment
// the dartboard overlay expects. Extracts the real mapping code out of
// index.html so it tests what actually ships, not a copy.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
eval(fs.readFileSync(path.join(root, 'ble.js'), 'utf8') + ';globalThis.DartsLiveBLE = DartsLiveBLE;');

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const grab = (re, what) => {
  const m = html.match(re);
  if (!m) { console.error(`FAIL  could not find ${what} in index.html`); process.exit(1); }
  return m[0];
};
const ringMap  = grab(/const OVERLAY_RING_BY_ZONE = \{[\s\S]*?\};/, 'OVERLAY_RING_BY_ZONE');
const throwFn  = grab(/function pushOverlayThrow\(segment\) \{[\s\S]*?\n\}/, 'pushOverlayThrow()');

let sent = null;
globalThis.postOverlay = body => { sent = body; };
eval(ringMap + '\n' + throwFn + '\n;globalThis.pushOverlayThrow = pushOverlayThrow;');

let bad = 0;
const cases = [
  { name: 'captured S16', raw: [161, 3, 16, 0, 0], ring: 'SI',    segment: 16 }, // inner single
  { name: 'outer S16',    raw: [161, 3, 36, 0, 0], ring: 'S',     segment: 16 },
  { name: 'captured T11', raw: [161, 3, 71, 0, 0], ring: 'T',     segment: 11 },
  { name: 'double 20',    raw: [161, 3, 60, 0, 0], ring: 'D',     segment: 20 },
  { name: 'outer bull',   raw: [161, 3, 81, 0, 0], ring: 'BULL',  segment: 25 },
  { name: 'double bull',  raw: [161, 3, 82, 0, 0], ring: 'DBULL', segment: 25 },
  { name: 'miss',         raw: [161, 3, 0, 0, 0],  ring: 'MISS',  segment: 0  },
];

for (const c of cases) {
  sent = null;
  const seg = DartsLiveBLE.parseDart(new Uint8Array(c.raw));
  pushOverlayThrow(seg);
  const ok = sent && sent.type === 'throw' && sent.ring === c.ring && sent.segment === c.segment;
  if (!ok) bad++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.name}: ${seg ? seg.label : 'null'} -> ${sent ? sent.ring + sent.segment : 'nothing sent'}  expected ${c.ring}${c.segment}`);
}

// must not throw or emit on a rejected frame
sent = null;
pushOverlayThrow(DartsLiveBLE.parseDart(new Uint8Array([0, 0, 0, 0, 0])));
const nullOk = sent === null;
if (!nullOk) bad++;
console.log(`${nullOk ? 'PASS' : 'FAIL'}  rejected frame emits nothing`);

console.log(bad === 0 ? '\nALL PASS' : `\n${bad} FAILURE(S)`);
process.exit(bad ? 1 : 0);
