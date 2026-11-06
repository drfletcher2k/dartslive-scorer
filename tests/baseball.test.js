'use strict';
const assert = require('node:assert/strict');
const { GameBaseball } = require('../baseball');
const hit = (number, zone = 'single') => ({ number, zone, multiplier: { single: 1, double: 2, triple: 3 }[zone] || 0, label: zone + number });
const miss = hit(0, 'miss');

let g = new GameBaseball({ players: ['A', 'B'] });
assert.equal(g.throwDart(hit(1)).pointsScored, 1);
assert.equal(g.throwDart(hit(1, 'double')).pointsScored, 2);
assert.equal(g.throwDart(hit(1, 'triple')).pointsScored, 3);
assert.equal(g.state.players[0].score, 6);
assert.equal(g.state.players[0].innings[0], 6);
assert.equal(g.state.currentPlayerIndex, 1);
assert.equal(g.state.inning, 1);
g.throwDart(hit(2, 'triple'));
g.throwDart(hit(25, 'dbull'));
g.throwDart(miss);
assert.equal(g.state.players[1].score, 0);
assert.equal(g.state.inning, 2);
assert.equal(g.state.target, 2);
assert(g.undo());
assert.equal(g.state.inning, 1);
assert.equal(g.state.currentTurn.dartCount, 2);
g = GameBaseball.restore(JSON.parse(JSON.stringify(g.toJSON())));
assert(g.undo());
assert.equal(g.state.currentTurn.dartCount, 1);
g.skipTurn();
assert.equal(g.state.inning, 2);
while (g.state.phase !== 'won') g.skipTurn();
assert.equal(g.state.inning, 9);
assert.equal(g.state.winner, 0);
const final = JSON.stringify(g.state);
assert.equal(g.throwDart(hit(9)).valid, false);
assert.equal(g.skipTurn(), false);
assert.equal(JSON.stringify(g.state), final);
assert(g.undo());
assert.equal(g.state.phase, 'playing');
assert.equal(g.state.currentPlayerIndex, 1);

// Ties advance only after the full inning; trailing players leave contention.
g = new GameBaseball({ players: ['A', 'B', 'C'] });
g.throwDart(hit(1)); g.skipTurn();
g.throwDart(hit(1)); g.skipTurn();
g.skipTurn();
while (g.state.inning < 10) g.skipTurn();
assert.deepEqual(g.state.activePlayerIndexes, [0, 1]);
g.throwDart(hit(10, 'double')); g.skipTurn();
assert.equal(g.state.phase, 'playing');
g.throwDart(hit(10, 'triple')); g.skipTurn();
assert.equal(g.state.winner, 1);
assert.equal(g.state.inning, 10);
assert(g.undo());
assert.equal(g.state.currentTurn.dartCount, 1);
assert.equal(g.state.phase, 'playing');

// Long ties wrap numbered targets after 20; solo games finish at nine.
g = new GameBaseball({ players: ['A', 'B'] });
while (g.state.inning < 21) g.skipTurn();
assert.equal(g.state.target, 1);
g = new GameBaseball({ players: ['Solo'] });
for (let inning = 1; inning <= 9; inning++) {
  for (let dart = 0; dart < 3; dart++) g.throwDart(hit(inning, 'triple'));
}
assert.equal(g.state.players[0].score, 81);
assert.equal(g.state.winner, 0);
console.log('PASS Baseball scoring, turns, equal innings, ties, extras, solo, undo and restore');
