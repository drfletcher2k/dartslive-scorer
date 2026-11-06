'use strict';

// Baseball: three darts at the inning number, with extra innings for tied leaders.
class GameBaseball {
  constructor({ players }) {
    this._options = { players: players.slice() };
    this._snapshots = [];
    this._state = {
      players: players.map(name => ({ name, score: 0, innings: [] })),
      inning: 1,
      target: 1,
      activePlayerIndexes: players.map((_, i) => i),
      currentPlayerIndex: 0,
      currentTurn: { darts: [], dartCount: 0 },
      history: [],
      totalTurns: 0,
      winner: null,
      phase: 'playing',
    };
  }

  get state() { return this._state; }
  get canUndo() { return this._snapshots.length > 0; }

  throwDart(segment) {
    const s = this._state;
    if (s.phase === 'won') return { valid: false, pointsScored: 0, win: false };
    this._snapshots.push(JSON.stringify(s));
    const runs = segment.number === s.target && ['single', 'double', 'triple'].includes(segment.zone)
      ? { single: 1, double: 2, triple: 3 }[segment.zone] : 0;
    const p = s.players[s.currentPlayerIndex];
    p.score += runs;
    p.innings[s.inning - 1] = (p.innings[s.inning - 1] || 0) + runs;
    s.currentTurn.darts.push({ segment, pointsScored: runs, counted: runs > 0, verdict: runs > 0 ? 'scored' : 'none' });
    s.currentTurn.dartCount++;
    if (s.currentTurn.dartCount === 3) this._advanceTurn();
    return { valid: true, pointsScored: runs, win: s.phase === 'won' };
  }

  skipTurn() {
    if (this._state.phase === 'won') return false;
    this._snapshots.push(JSON.stringify(this._state));
    this._advanceTurn();
    return true;
  }

  _advanceTurn() {
    const s = this._state;
    const p = s.players[s.currentPlayerIndex];
    p.innings[s.inning - 1] = p.innings[s.inning - 1] || 0;
    s.history.unshift({ playerIndex: s.currentPlayerIndex, playerName: p.name, inning: s.inning, darts: s.currentTurn.darts.slice() });
    s.history.length = Math.min(s.history.length, 9);
    s.currentTurn = { darts: [], dartCount: 0 };
    s.totalTurns++;
    const next = s.activePlayerIndexes.indexOf(s.currentPlayerIndex) + 1;
    if (next < s.activePlayerIndexes.length) {
      s.currentPlayerIndex = s.activePlayerIndexes[next];
      return;
    }
    // Everyone still in contention gets the same number of turns before a winner is chosen.
    if (s.inning >= 9) {
      const best = Math.max(...s.activePlayerIndexes.map(i => s.players[i].score));
      s.activePlayerIndexes = s.activePlayerIndexes.filter(i => s.players[i].score === best);
      if (s.activePlayerIndexes.length === 1) {
        s.winner = s.activePlayerIndexes[0];
        s.phase = 'won';
        return;
      }
    }
    s.inning++;
    s.target = (s.inning - 1) % 20 + 1;
    s.currentPlayerIndex = s.activePlayerIndexes[0];
  }

  undo() {
    if (!this.canUndo) return false;
    this._state = JSON.parse(this._snapshots.pop());
    return true;
  }

  toJSON() {
    return { type: 'GameBaseball', options: this._options, state: this._state, snapshots: this._snapshots };
  }

  static restore(saved) {
    const g = new GameBaseball(saved.options);
    g._state = saved.state;
    g._snapshots = saved.snapshots || [];
    return g;
  }
}

if (typeof module !== 'undefined') module.exports = { GameBaseball };
