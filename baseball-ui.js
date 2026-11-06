'use strict';

function initBaseballScreen() {
  wireBLEBar('baseball');
  document.getElementById('btn-undo-baseball').addEventListener('click', () => {
    if (!(app.game instanceof GameBaseball) || !app.game.undo()) return;
    clearLockout();
    pushOverlayClear();
    renderBaseball();
    saveGame();
  });
  document.getElementById('btn-skip-baseball').addEventListener('click', () => {
    if (!(app.game instanceof GameBaseball) || !app.game.skipTurn()) return;
    finishBaseballTurn();
    renderBaseball();
    saveGame();
  });
  document.getElementById('btn-manual-baseball').addEventListener('click', openManualEntry);
  document.getElementById('btn-miss-baseball').addEventListener('click', () => {
    handleDart({ number: 0, multiplier: 0, score: 0, zone: 'miss', label: 'MISS' }, true);
  });
  document.getElementById('btn-newgame-baseball').addEventListener('click', () => {
    clearLockout();
    showScreen('setup');
  });
}

function finishBaseballTurn() {
  if (app.game.state.phase === 'won') {
    showWin(app.game.state.players[app.game.state.winner].name);
  } else {
    // Use the existing removal guard, including for solo games and skipped turns.
    startBoardLockout();
  }
}

function handleBaseballDart(segment) {
  const g = app.game;
  const before = g.state.totalTurns;
  const result = g.throwDart(segment);
  if (!result.valid) return;
  pushOverlayThrow(segment, result.pointsScored > 0 ? 'scored' : 'none');
  if (g.state.totalTurns !== before) finishBaseballTurn();
  renderBaseball();
}

function renderBaseball() {
  const g = app.game;
  if (!(g instanceof GameBaseball)) return;
  const s = g.state;
  document.getElementById('baseball-inning').textContent = s.phase === 'won'
    ? 'Final · ' + s.inning + ' innings' : (s.inning > 9 ? 'Extra inning ' : 'Inning ') + s.inning + ' · Aim at ' + s.target;
  document.getElementById('baseball-thrower').textContent = s.phase === 'won'
    ? 'Winner: ' + s.players[s.winner].name : 'Now throwing: ' + s.players[s.currentPlayerIndex].name;
  const innings = Array.from({ length: Math.max(9, s.inning) }, (_, i) => i);
  document.getElementById('baseball-table').innerHTML = '<caption class="sr-only">Baseball runs by inning</caption><thead><tr><th scope="col">Player</th>'
    + innings.map(i => '<th scope="col"' + (i + 1 === s.inning ? ' class="baseball-current"' : '') + '>' + (i + 1) + '</th>').join('')
    + '<th scope="col">Runs</th></tr></thead><tbody>'
    + s.players.map((p, i) => '<tr' + (i === s.currentPlayerIndex && s.phase !== 'won' ? ' class="baseball-active"' : '') + '><th scope="row">' + escHtml(p.name) + '</th>'
      + innings.map(n => '<td>' + (p.innings[n] == null ? '—' : p.innings[n]) + '</td>').join('')
      + '<td class="baseball-total">' + p.score + '</td></tr>').join('') + '</tbody>';
  const stale = s.currentTurn.dartCount === 0 && s.history.length > 0;
  const turn = stale ? s.history[0] : s.currentTurn;
  document.getElementById('baseball-darts').textContent = (stale ? 'Last turn · ' + turn.playerName + ': ' : 'This turn: ')
    + Array.from({ length: 3 }, (_, i) => turn.darts[i] ? turn.darts[i].segment.label + ' (' + turn.darts[i].pointsScored + ' runs)' : '—').join(' / ');
  document.getElementById('btn-undo-baseball').disabled = !g.canUndo;
  ['skip', 'manual', 'miss'].forEach(action => {
    document.getElementById('btn-' + action + '-baseball').disabled = s.phase === 'won';
  });
  pushLive();
}
