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
const throwFn  = grab(/function pushOverlayThrow\(segment[^)]*\) \{[\s\S]*?\n\}/, 'pushOverlayThrow()');
const val01Fn  = grab(/function overlayValue01\([\s\S]*?\n\}/, 'overlayValue01()');
const valCktFn = grab(/function overlayValueCricket\([\s\S]*?\n\}/, 'overlayValueCricket()');

let sent = null;
globalThis.postOverlay = body => { sent = body; };
eval([ringMap, throwFn, val01Fn, valCktFn].join('\n') +
     '\n;Object.assign(globalThis, {pushOverlayThrow, overlayValue01, overlayValueCricket});');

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

// the scored/none verdict reaches the wire under the name the overlay reads.
// It is NOT called 'value': normalise() in the overlay has used o.value as an
// alias for the segment number since long before this existed.
sent = null;
pushOverlayThrow(DartsLiveBLE.parseDart(new Uint8Array([161, 3, 71, 0, 0])), 'scored');
const verdictOk = sent && sent.verdict === 'scored' && sent.ring === 'T';
if (!verdictOk) bad++;
console.log(`${verdictOk ? 'PASS' : 'FAIL'}  verdict rides on the throw event as 'verdict'`);

// ---------------------------------------------------------------------------
// Was the throw worth anything? Green when yes, grey when no.
// ---------------------------------------------------------------------------
const OK   = { valid: true, bust: false, win: false, skipped: false };
const T20  = { number: 20, multiplier: 3, score: 60, zone: 'triple' };
const MISS = { number: 0,  multiplier: 0, score: 0,  zone: 'miss'   };

const v01 = [
  ['a scoring dart is green',              OK,                                    T20,  'scored'],
  ['a miss is grey',                       OK,                                    MISS, 'none'  ],
  ['a bust is grey',                       { ...OK, bust: true },                 T20,  'none'  ],
  ['a dart before double-in is grey',      { ...OK, skipped: true },              T20,  'none'  ],
  ['a dart after the game is won is grey', { valid: false },                      T20,  'none'  ],
];
for (const [name, result, segment, want] of v01) {
  const got = overlayValue01(result, segment);
  if (got !== want) bad++;
  console.log(`${got === want ? 'PASS' : 'FAIL'}  01: ${name} -> ${got}`);
}

// marksBefore is the player's marks on that number BEFORE the dart landed.
const vCkt = [
  ['a number nobody tracks is grey',    { valid: true, number: null, pointsScored: 0 },  0,    'none'  ],
  ['points scored is green',            { valid: true, number: 20,   pointsScored: 60 }, 3,    'scored'],
  ['a mark still needed is green',      { valid: true, number: 20,   pointsScored: 0 },  2,    'scored'],
  ['the very first mark is green',      { valid: true, number: 20,   pointsScored: 0 },  0,    'scored'],
  ['closed by everyone is grey',        { valid: true, number: 20,   pointsScored: 0 },  3,    'none'  ],
  ['overshot and still worthless',      { valid: true, number: 20,   pointsScored: 0 },  5,    'none'  ],
  ['unknown mark count is grey',        { valid: true, number: 20,   pointsScored: 0 },  null, 'none'  ],
  ['after the game is won is grey',     { valid: false, number: null, pointsScored: 0 }, 0,    'none'  ],
];
for (const [name, result, marksBefore, want] of vCkt) {
  const got = overlayValueCricket(result, marksBefore);
  if (got !== want) bad++;
  console.log(`${got === want ? 'PASS' : 'FAIL'}  cricket: ${name} -> ${got}`);
}

// ---------------------------------------------------------------------------
// The chip colour rule is DUPLICATED: dartVerdictClass() in index.html drives
// the scorer, verdictCls() in overlay.html drives the OBS column scoreboard.
// AGENTS.md Section 2 flags that duplication as a standing hazard, so assert
// the two agree on every case rather than trusting anyone to update both.
// ---------------------------------------------------------------------------
const overlayHtml = fs.readFileSync(path.join(root, 'overlay.html'), 'utf8');
const grabFrom = (src, re, what) => {
  const m = src.match(re);
  if (!m) { console.error(`FAIL  could not find ${what}`); process.exit(1); }
  return m[0];
};
eval(grabFrom(html, /function dartVerdictClass\([\s\S]*?\n\}/, 'dartVerdictClass() in index.html') +
     '\n' + grabFrom(overlayHtml, /function verdictCls\([\s\S]*?\n\}/, 'verdictCls() in overlay.html') +
     '\n;Object.assign(globalThis, {dartVerdictClass, verdictCls});');

const seg = score => ({ label: 'X', score });
const chipCases = [
  ['stashed scored wins',         { verdict: 'scored', segment: seg(0),  pointsScored: 0  }, false, 'scored-dart'],
  ['stashed none wins',           { verdict: 'none',   segment: seg(60), pointsScored: 60 }, false, 'dead-dart'  ],
  ['x01 fallback: scoring dart',  { segment: seg(60) },                                      false, 'scored-dart'],
  ['x01 fallback: a miss',        { segment: seg(0) },                                       false, 'dead-dart'  ],
  ['cricket fallback: points',    { segment: seg(60), pointsScored: 60 },                    true,  'scored-dart'],
  ['cricket fallback: no points', { segment: seg(7),  pointsScored: 0 },                     true,  'dead-dart'  ],
];
for (const [name, dart, cricket, want] of chipCases) {
  const a = dartVerdictClass(dart, cricket ? { cricket: true } : undefined);
  const b = verdictCls(dart, cricket);
  const okCase = a === want && b === want;
  if (!okCase) bad++;
  console.log(`${okCase ? 'PASS' : 'FAIL'}  chip colour, ${name}: scorer=${a} overlay=${b} want=${want}`);
}

console.log(bad === 0 ? '\nALL PASS' : `\n${bad} FAILURE(S)`);
process.exit(bad ? 1 : 0);
