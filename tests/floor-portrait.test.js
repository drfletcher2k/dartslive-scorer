// floor-portrait.html: dart reading, before/after standings, callouts and the once-per-game rule,
// through the real scorer.js and the rating code in index.html (the page loads that same code).
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const grab = (text, re) => { const m = text.match(re); if (!m) { console.error('FAIL  could not find ' + re); process.exit(1); } return m[0]; };

const index = read('index.html'), floor = read('floor-portrait.html');
const ratingCode = [
  grab(index, /\/\/ --- OpenSkill \(Plackett-Luce\)[\s\S]*?\/\/ --- end OpenSkill[^\n]*/),
  grab(index, /const LB_MIN_STAT_TURNS = \d+;[\s\S]*?function leaderboardEligible\([\s\S]*?\r?\n\}/),
  grab(index, /function filterLeaderboardHistory\([\s\S]*?\r?\n\}/),
  grab(index, /function computeLeaderboard\(history\) \{[\s\S]*?\r?\n\}/),
].join('\n').replace(/const LB_MIN_ACTIVE_GAMES = \d+;/, 'let LB_MIN_ACTIVE_GAMES = 1;');   // tiny test histories; the 7-game rule has its own test
const pure = grab(floor, /\/\/ ---- pure:start[\s\S]*?\/\/ ---- pure:end/);
const F = vm.runInThisContext(`(() => { ${ratingCode}\n${pure}\n
  return { computeLeaderboard, gameSnapshot, buildCallouts, victoryStats, endFor, classifyDart, dartOnly, recFromLive, celebrationDue, winStreak, ord,
    setScope: d => { scopeDays = d; }, setMinGames: n => { LB_MIN_ACTIVE_GAMES = n; } }; })()`);
const { Game } = vm.runInThisContext(`(() => { ${read('scorer.js')}\nreturn { Game: GameCutthroatCricket }; })()`);

const seg = label => {
  if (label === 'MISS') return { number: 0, multiplier: 0, score: 0, zone: 'miss', label };
  if (label === 'BULL') return { number: 25, multiplier: 1, score: 25, zone: 'bull', label };
  if (label === 'DBULL') return { number: 25, multiplier: 2, score: 50, zone: 'dbull', label };
  const m = +{ S: 1, D: 2, T: 3 }[label[0]], n = +label.slice(1);
  return { number: n, multiplier: m, score: n * m, zone: ['', 'single', 'double', 'triple'][m], label };
};
const clone = o => JSON.parse(JSON.stringify(o));
// Throws like the scorer and returns what the floor would read: [prevState, state, lastHit]
function throwAt(game, label, hitId) {
  const prev = clone(game.state), idx = game.state.currentPlayerIndex;
  game.throwDart(seg(label));
  return [prev, clone(game.state), { id: hitId, idx }];
}
const day = 864e5, now = Date.UTC(2026, 11, 18, 22);
Date.now = () => now;

const tests = {
  'single that closes a number'() {
    const g = new Game({ players: ['A', 'B'] });
    g.state.players[0].marks[20] = 2;
    const ev = F.classifyDart(...throwAt(g, 'S20', 1), true);
    assert.equal(ev.marks, 1); assert.equal(ev.closed, 20); assert.equal(ev.counted, 1);
    assert.equal(ev.kind, 'single'); assert.equal(ev.dead, false); assert.equal(ev.turnEnded, false);
  },
  'triple on a closed number scores against open opponents'() {
    const g = new Game({ players: ['A', 'B', 'C'] });
    g.state.players[0].marks[19] = 3; g.state.players[2].marks[19] = 3;
    const ev = F.classifyDart(...throwAt(g, 'T19', 1), true);
    assert.equal(ev.marks, 0); assert.equal(ev.points, 57); assert.equal(ev.counted, 3);
    assert.deepEqual(ev.victims, ['B']);
  },
  'number closed by everyone is a dead dart, miss stays a miss'() {
    const g = new Game({ players: ['A', 'B'] });
    g.state.players.forEach(p => { p.marks[18] = 3; });
    assert.equal(F.classifyDart(...throwAt(g, 'T18', 1), true).kind, 'dead');
    assert.equal(F.classifyDart(...throwAt(g, 'S5', 2), true).kind, 'dead');
    const miss = F.classifyDart(...throwAt(g, 'MISS', 3), true);
    assert.equal(miss.kind, 'miss'); assert.equal(miss.turnEnded, true, 'dart 3 ends the turn');
  },
  'dart 3 is read from history[0] after the scorer moves on'() {
    const g = new Game({ players: ['A', 'B'] });
    throwAt(g, 'S20', 1); throwAt(g, 'S20', 2);
    const [prev, s, hit] = throwAt(g, 'S20', 3);
    assert.equal(s.currentPlayerIndex, 1);
    const ev = F.classifyDart(prev, s, hit, true);
    assert.equal(ev.index, 2); assert.equal(ev.closed, 20); assert.equal(ev.thrower, 0);
    assert.equal(ev.turnKey, '0:0');
  },
  'nine-mark turn counts 9'() {
    const g = new Game({ players: ['A', 'B'] });
    const evs = ['T20', 'T19', 'T18'].map((l, i) => F.classifyDart(...throwAt(g, l, i + 1), true));
    assert.equal(evs.reduce((t, e) => t + e.counted, 0), 9);
  },
  'without a before-state the dart shows but claims no marks'() {
    const g = new Game({ players: ['A', 'B'] });
    const [, s, hit] = throwAt(g, 'T20', 1);
    const ev = F.classifyDart(null, s, hit, true);
    assert.equal(ev.marks, null); assert.equal(ev.closed, null); assert.equal(ev.dead, false);
  },
  'winning dart and the record built from the live state'() {
    const g = new Game({ players: ['A', 'B', 'C'] });
    g.state.gameId = 'g1';
    g.state.players[0].marks = { 20: 3, 19: 3, 18: 3, 17: 3, 16: 3, 15: 3, 25: 2 };
    g.state.players[1].score = 40; g.state.players[2].score = 80;
    g.state.totalTurns = 11;
    g.state.mprStats = [{ marks: 30, turns: 4 }, { marks: 10, turns: 4 }, { marks: 0, turns: 0 }];
    const [prev, s, hit] = throwAt(g, 'BULL', 9);
    assert.equal(s.phase, 'won');
    const ev = F.classifyDart(prev, s, hit, true);
    assert.equal(ev.won, true); assert.equal(ev.closed, 25);
    const placement = g.placement();
    const rec = F.recFromLive(s, placement, 'GameCutthroatCricket', now);
    assert.equal(rec.winner, 'A'); assert.equal(rec.mode, 'cutthroat'); assert.equal(rec.rounds, 4);
    assert.deepEqual(rec.results.map(r => [r.name, r.place]), [['A', 1], ['B', 2], ['C', 3]]);
    assert.deepEqual(rec.mpr, { A: 7.5, B: 2.5 }, 'no MPR for a player with no turns, never a zero');
    assert.equal(rec.gameId, 'g1');
  },
  'before/after standings are exact and only players get a rating change'() {
    const hist = [
      { ts: now - 3 * day, players: ['A', 'B'], winner: 'A', fieldSize: 2 },
      { ts: now - 2 * day, players: ['B', 'C'], winner: 'C', fieldSize: 2 },
      { ts: now - 1 * day, players: ['A', 'C'], winner: 'A', fieldSize: 2 },
    ];
    const rec = { ts: now, players: ['B', 'C'], winner: 'B', fieldSize: 2, gameId: 'x' };
    const snap = F.gameSnapshot(rec, hist);
    const before = F.computeLeaderboard(hist), after = F.computeLeaderboard(hist.concat(rec));
    const r = (lb, n) => lb.find(p => p.name === n).rating;
    assert.equal(snap.deltas.B.rating, r(after, 'B') - r(before, 'B'));
    assert.equal(snap.deltas.A.rating, null, 'A did not play');
    assert.equal(snap.deltas.A.rankTo, after.findIndex(p => p.name === 'A') + 1);
  },
  'replaying the saved history gives the same change as the live record'() {
    const hist = [{ ts: now - day, players: ['A', 'B'], winner: 'B', fieldSize: 2, gameId: 'old' }];
    const rec = { ts: now, players: ['A', 'B'], winner: 'A', fieldSize: 2, gameId: 'new' };
    const a = F.endFor(hist.concat(rec), rec), b = F.gameSnapshot(rec, hist);
    assert.deepEqual(a.snap.deltas, b.deltas);
    assert.equal(a.hBefore.length, 1, 'the game itself is left out of "before"');
  },
  'new number one leads the callouts, Last game always closes them'() {
    const hist = [{ ts: now - 2 * day, players: ['A', 'B'], winner: 'A', fieldSize: 2 }];   // A leads
    const rec = { ts: now, players: ['A', 'B'], winner: 'B', fieldSize: 2, gameId: 'y', rounds: 9 };
    const end = F.endFor(hist.concat(rec), rec);
    assert.equal(end.callouts[0].k, 'New number one');
    assert.equal(end.callouts[0].n, 'B');
    const last = end.callouts[end.callouts.length - 1];
    assert.equal(last.k, 'Last game'); assert.match(last.d, /9 rounds/); assert.doesNotMatch(last.d, /MPR/);
  },
  'personal best needs three earlier MPR games; missing MPR is not a zero'() {
    const hist = [1, 2, 3].map(i => ({ ts: now - i * day, players: ['A', 'B'], winner: 'B', fieldSize: 2, mpr: { A: 2 + i / 10, B: 1 } }));
    hist.push({ ts: now - 5 * day, players: ['A', 'B'], winner: 'A', fieldSize: 2 });   // no MPR recorded
    hist.push({ ts: now - 6 * day, players: ['C', 'B'], winner: 'C', fieldSize: 2, mpr: { C: 4.5, B: 1 } });   // so 3.1 is not an all-time record
    const rec = { ts: now, players: ['A', 'B'], winner: 'A', fieldSize: 2, gameId: 'pb', mpr: { A: 3.1, B: 1.2 } };
    const end = F.endFor(hist.concat(rec), rec);
    const pb = end.callouts.find(c => c.k === 'Personal best');
    assert.ok(pb && pb.n === 'A'); assert.match(pb.d, /previous best 2\.30/);
    const two = hist.slice(1).concat(rec);   // drops one of A's three earlier MPR games
    assert.ok(!F.endFor(two, rec).callouts.some(c => c.k === 'Personal best' && c.n === 'A'), 'A has only two earlier MPR games');
    const stats = F.victoryStats(rec, end.snap, end.hBefore);
    assert.ok(stats.length <= 3); assert.equal(stats.find(s => /MPR/.test(s.i)).b, '3.10');
  },
  'victory stats skip MPR when it was not recorded'() {
    const hist = [{ ts: now - day, players: ['A', 'B'], winner: 'A', fieldSize: 2 }];
    const rec = { ts: now, players: ['A', 'B'], winner: 'A', fieldSize: 2, gameId: 'm' };
    const end = F.endFor(hist.concat(rec), rec);
    const stats = F.victoryStats(rec, end.snap, end.hBefore);
    assert.ok(!stats.some(s => /MPR/.test(s.i)));
    assert.ok(stats.some(s => s.i === 'Game win streak' && s.b === 2));
  },
  'celebrates once per game id'() {
    assert.equal(F.celebrationDue([], 'g1', 'won'), true);
    assert.equal(F.celebrationDue(['g1'], 'g1', 'won'), false);
    assert.equal(F.celebrationDue([], 'g1', 'playing'), false);
    assert.equal(F.celebrationDue([], undefined, 'won'), false);
  },
  'rating period filter matches the leaderboard'() {
    const hist = [
      { ts: now - 100 * day, players: ['A', 'B'], winner: 'A', fieldSize: 2 },
      { ts: now - 2 * day, players: ['A', 'B'], winner: 'B', fieldSize: 2 },
    ];
    const rec = { ts: now, players: ['A', 'B'], winner: 'B', fieldSize: 2, gameId: 'z' };
    F.setScope(60);
    const snap = F.gameSnapshot(rec, hist);
    assert.equal(snap.after[0].games, 2, 'the 100-day-old game is outside 60 days');
    F.setScope(null);
  },
  'only players with 7 games in the last 60 days are on the standings'() {
    F.setMinGames(7);
    const hist = [1, 2, 3, 4, 5, 6].map(i => ({ ts: now - i * day, players: ['A', 'B'], winner: 'A', fieldSize: 2 }))
      .concat({ ts: now - 7 * day, players: ['A', 'Once'], winner: 'Once', fieldSize: 2 });
    const rec = { ts: now, players: ['A', 'B'], winner: 'B', fieldSize: 2, gameId: 'e' };
    const snap = F.gameSnapshot(rec, hist);
    F.setMinGames(1);
    assert.deepEqual(snap.before.map(p => p.name), ['A']);
    assert.deepEqual(snap.after.map(p => p.name).sort(), ['A', 'B'], 'B reaches 7 games with this one');
    assert.equal(snap.deltas.B.isNew, true);
    assert.equal(snap.deltas.Once, undefined, 'one game is not enough');
  },
  'ordinals'() { assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111].map(F.ord), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '101st', '111th']); },
};

let bad = 0;
for (const [name, test] of Object.entries(tests)) {
  try { test(); console.log('PASS  ' + name); }
  catch (err) { bad++; console.log('FAIL  ' + name + '\n' + err.message); }
}
process.exit(bad ? 1 : 0);
