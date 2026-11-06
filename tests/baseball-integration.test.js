'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const html = read('index.html');
const elements = new Map();
const storage = new Map();
const element = id => {
  if (!elements.has(id)) elements.set(id, {
    textContent: '', innerHTML: '', disabled: false, style: {},
    classList: { add() {}, remove() {} },
    addEventListener(type, handler) { this[type] = handler; },
  });
  return elements.get(id);
};
let live, overlay, win, lockouts = 0;
const context = vm.createContext({
  console, EventTarget, setTimeout: () => 1, clearTimeout() {}, clearInterval() {},
  location: { protocol: 'file:' },
  window: { location: { protocol: 'file:' }, addEventListener() {} },
  document: {
    getElementById: element,
    querySelectorAll: selector => selector === '#player-list .player-row'
      ? ['A', 'B'].map(value => ({ querySelector: () => ({ value }) })) : [],
  },
  localStorage: { setItem: (k, v) => storage.set(k, v), getItem: k => storage.get(k), removeItem: k => storage.delete(k) },
});
for (const file of ['ble.js', 'scorer.js', 'baseball.js', 'baseball-ui.js']) vm.runInContext(read(file), context);
vm.runInContext(html.match(/<script>\s*([\s\S]*?)<\/script>/)[1], context);
Object.assign(context, {
  postLive: value => { live = value; },
  pushOverlayThrow: (segment, verdict) => { overlay = verdict; },
  pushOverlayClear() {},
  showWin: name => { win = name; },
  startBoardLockout: () => { lockouts++; },
});
const run = code => vm.runInContext(code, context);
run("initBaseballScreen(); app.gameType = 'Baseball'; startGame();");
assert.equal(live.type, 'GameBaseball');
assert.equal(live.recordChance, null);
assert.equal(live.lastHit, null);
assert.match(element('baseball-inning').textContent, /Inning 1 · Aim at 1/);
run("handleDart({ number: 1, zone: 'triple', label: 'T1' }, true);");
assert.equal(overlay, 'scored');
assert.equal(live.state.players[0].score, 3);
assert.match(element('baseball-darts').textContent, /T1 \(3 runs\)/);
element('btn-miss-baseball').click();
assert.equal(overlay, 'none');
element('btn-skip-baseball').click();
assert.equal(lockouts, 1);
assert.equal(live.state.currentPlayerIndex, 1);
element('btn-undo-baseball').click();
assert.equal(live.state.currentPlayerIndex, 0);
assert.equal(live.state.currentTurn.dartCount, 2);
run('resumeGame(loadSavedGame());');
assert.equal(live.state.currentTurn.dartCount, 2);
run("while (app.game.state.phase !== 'won') app.game.skipTurn(); renderBaseball(); finishBaseballTurn();");
assert.equal(win, 'A');
assert.equal(element('btn-miss-baseball').disabled, true);
run('startRematch();');
assert.equal(live.state.inning, 1);
assert.equal(live.state.players[0].score, 0);
assert.equal(element('btn-miss-baseball').disabled, false);
run('handleDart(DartsLiveBLE.parseDart(new Uint8Array([161, 3, 61, 0, 0])));');
assert.equal(live.state.players[0].score, 3);
// Rapid repeated frames and removal events during lockout must not score.
run('handleDart(DartsLiveBLE.parseDart(new Uint8Array([161, 3, 61, 0, 0])));');
assert.equal(live.state.currentTurn.dartCount, 1);
run('app._lastDartTime = 0; app._boardLocked = true; handleDart(DartsLiveBLE.parseDart(new Uint8Array([161, 3, 61, 0, 0])));');
assert.equal(live.state.currentTurn.dartCount, 1);

// Evaluate the real spectator renderer with Cricket rendering forbidden.
const spectator = vm.createContext({ console, EventSource: class {}, document: { getElementById: element } });
vm.runInContext(read('overlay.html').match(/<script>\s*([\s\S]*?)<\/script>/)[1], spectator);
spectator.data = live;
vm.runInContext('renderCricket = () => { throw Error("Baseball routed to Cricket"); }; render(data);', spectator);
assert.match(element('board').innerHTML, /Baseball/);
assert.match(element('board').innerHTML, /Aim at 1/);
console.log('PASS Baseball start, manual/BLE handler, miss, skip, undo, resume, win, rematch and spectator routing');
