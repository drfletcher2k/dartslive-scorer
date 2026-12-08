'use strict';
const assert = require('assert');
const fs     = require('fs');
const path   = require('path');
const vm     = require('vm');
const { clipForDart, CLIP_NAMES } = require('../announcer.js');
const { CLIPS, scoreVoice } = require('../scripts/generate-dart-audio.js');

const source = fs.readFileSync(path.join(__dirname, '..', 'scorer.js'), 'utf8');
const Game = vm.runInNewContext(source + '\nGameCutthroatCricket;', {});

const seg = (number, multiplier) => ({
  number,
  multiplier,
  zone: number === 25 ? (multiplier === 2 ? 'dbull' : 'bull') : (number ? 'single' : 'miss'),
});

// Throw as player 0 against opponents holding the given marks.
function clip(number, multiplier, mine = 0, opponents = [0]) {
  const game = new Game({ players: ['A', ...opponents.map((_, i) => 'B' + i)] });
  const players = game.state.players;
  if (players[0].marks[number] != null) {
    players[0].marks[number] = mine;
    opponents.forEach((m, i) => { players[i + 1].marks[number] = m; });
  }
  const segment = seg(number, multiplier);
  const before = players[0].marks[number] != null ? players[0].marks[number] : null;
  return clipForDart(segment, game.throwDart(segment), before);
}

assert.strictEqual(clip(20, 3), 'triple-20');
assert.strictEqual(clip(15, 1, 2, [3]), 'single-15', 'closing counts even if opponents closed');
assert.strictEqual(clip(16, 3, 2, [0]), 'triple-16', 'split mark plays one callout');
assert.strictEqual(clip(18, 2, 3, [3, 1]), 'double-18', 'points on one open opponent');
assert.strictEqual(clip(25, 1), 'single-bull');
assert.strictEqual(clip(25, 2), 'double-bull');
assert.strictEqual(clip(19, 3, 3, [3, 3]), 'fart', 'closed by everyone');
assert.strictEqual(clip(14, 3), 'fart');
assert.strictEqual(clip(1, 1), 'fart');
assert.strictEqual(clip(0, 0), 'fart', 'miss');
assert.strictEqual(clipForDart(seg(20, 1), { valid: false }, 0), null, 'game already won');

assert.strictEqual(CLIPS.length, 21);
assert.deepStrictEqual(CLIPS.map(c => c.name).sort(), CLIP_NAMES.slice().sort());

assert.strictEqual(scoreVoice({ labels: { accent: 'american' } }), -1);
assert.ok(scoreVoice({ labels: { accent: 'Irish', use_case: 'announcer' } })
  > scoreVoice({ labels: { accent: 'british' } }));

console.log('announcer tests passed');
