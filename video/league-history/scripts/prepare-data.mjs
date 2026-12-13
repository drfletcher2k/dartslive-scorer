// Reads ../../data/history.json (read-only), filters to the league era and writes src/data.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const SOURCE = path.resolve(here, '../../../data/history.json');
const OUT = path.resolve(here, '../src/data.json');

// League start: May 1, 2026 00:00 America/New_York (EDT, UTC-4).
const LEAGUE_START = Date.parse('2026-05-01T00:00:00-04:00');
// Display-only alias from docs/league-history-video-script.md. Raw source is untouched.
const ALIAS = { carl: 'Carl' };
const disp = (n) => ALIAS[n] ?? n;

const raw = readFileSync(SOURCE);
const sha256 = createHash('sha256').update(raw).digest('hex');
const all = JSON.parse(raw.toString('utf8'));

const valid = (g) => g && Number.isFinite(g.ts) && Array.isArray(g.players) && g.players.includes(g.winner);
const games = all
  .filter((g) => valid(g) && g.ts >= LEAGUE_START)
  .sort((a, b) => a.ts - b.ts)
  .map((g, i) => ({
    i,
    ts: g.ts,
    players: g.players.map(disp),
    winner: disp(g.winner),
    rounds: Number.isFinite(g.rounds) ? g.rounds : null,
    mpr: g.mpr ? Object.fromEntries(Object.entries(g.mpr).filter(([, v]) => Number.isFinite(v)).map(([k, v]) => [disp(k), v])) : null,
  }));

const fmt = (ts, opts) => new Date(ts).toLocaleDateString('en-US', { timeZone: 'America/New_York', ...opts });
const dateLong = (ts) => fmt(ts, { month: 'short', day: 'numeric', year: 'numeric' });
const dateShort = (ts) => fmt(ts, { month: 'short', day: 'numeric' });

// Players, first appearances, wins, appearances.
const players = {};
const cum = []; // cum[i] = { name: wins after game i }
const running = {};
for (const g of games) {
  for (const p of g.players) {
    if (!players[p]) players[p] = { name: p, first: g.i, firstTs: g.ts, apps: 0, wins: 0, firstWin: null };
    players[p].apps++;
    running[p] ??= 0;
  }
  players[g.winner].wins++;
  running[g.winner]++;
  if (players[g.winner].firstWin === null) players[g.winner].firstWin = g.i;
  cum.push({ ...running });
}

// Leader timeline (sole leader by cumulative wins; ties = shared, no change).
const leadChanges = [];
let leader = null;
cum.forEach((c, i) => {
  const max = Math.max(...Object.values(c));
  const top = Object.keys(c).filter((k) => c[k] === max);
  if (top.length === 1 && top[0] !== leader) {
    leadChanges.push({ i, ts: games[i].ts, date: dateLong(games[i].ts), leader: top[0], wins: max });
    leader = top[0];
  }
});

// Lowest rounds (credited to the winner of that game).
const withRounds = games.filter((g) => g.rounds !== null);
const minRounds = Math.min(...withRounds.map((g) => g.rounds));
const roundsRecord = withRounds
  .filter((g) => g.rounds === minRounds)
  .map((g) => ({ i: g.i, ts: g.ts, date: dateLong(g.ts), short: dateShort(g.ts), winner: g.winner, fieldSize: g.players.length }));

// MPR: all saved measurements, outright record progression, top single game.
const mprGames = games.filter((g) => g.mpr && Object.keys(g.mpr).length);
const mprPoints = [];
mprGames.forEach((g, k) => Object.entries(g.mpr).forEach(([name, v]) => mprPoints.push({ k, i: g.i, ts: g.ts, name, v })));
const mprRecords = [];
let best = -Infinity;
mprGames.forEach((g, k) => {
  const max = Math.max(...Object.values(g.mpr));
  if (max > best) {
    best = max;
    const holders = Object.keys(g.mpr).filter((n) => g.mpr[n] === max);
    mprRecords.push({ k, i: g.i, ts: g.ts, date: dateLong(g.ts), short: dateShort(g.ts), v: max, holders });
  }
});
const topMpr = mprRecords[mprRecords.length - 1];
const topGame = games[topMpr.i];
const sameGame = Object.entries(topGame.mpr)
  .filter(([n]) => !topMpr.holders.includes(n))
  .sort((a, b) => b[1] - a[1])
  .map(([name, v]) => ({ name, v }));

// Longest consecutive archive-game winning run.
const runs = [];
let cur = null;
for (const g of games) {
  if (cur && cur.name === g.winner) { cur.len++; cur.end = g.i; }
  else { cur = { name: g.winner, len: 1, start: g.i, end: g.i }; runs.push(cur); }
}
const maxRun = Math.max(...runs.map((r) => r.len));
const streaks = runs.filter((r) => r.len === maxRun).map((r) => ({ ...r, endDate: dateLong(games[r.end].ts), startDate: dateLong(games[r.start].ts) }));

const playerList = Object.values(players).sort((a, b) => b.wins - a.wins || b.apps - a.apps || a.name.localeCompare(b.name));
const rawNames = new Set(all.filter((g) => valid(g) && g.ts >= LEAGUE_START).flatMap((g) => g.players));

const data = {
  meta: {
    source: 'data/history.json',
    sourceSha256: sha256,
    rawEntries: all.length,
    excludedBeforeStart: all.filter((g) => valid(g) && g.ts < LEAGUE_START).length,
    leagueStart: '2026-05-01 America/New_York',
    generated: 'deterministic from source',
  },
  totals: {
    games: games.length,
    firstDate: dateLong(games[0].ts),
    lastDate: dateLong(games[games.length - 1].ts),
    rawNameStrings: rawNames.size,
    displayPlayers: playerList.length,
    mprGames: mprGames.length,
    mprMissingGames: games.length - mprGames.length,
    mprStart: dateLong(mprGames[0].ts),
  },
  games: games.map((g) => ({ i: g.i, ts: g.ts, date: dateLong(g.ts), short: dateShort(g.ts), players: g.players, winner: g.winner, rounds: g.rounds })),
  players: playerList.map(({ name, first, apps, wins, firstWin }) => ({ name, first, apps, wins, firstWin })),
  cum: cum.map((c) => c),
  leadChanges,
  roundsRecord: { rounds: minRounds, games: roundsRecord },
  mpr: { points: mprPoints, records: mprRecords, top: topMpr, sameGame, gameCount: mprGames.length },
  streak: { len: maxRun, runs: streaks },
};

writeFileSync(OUT, JSON.stringify(data));
const t = data.totals;
console.log(`games=${t.games} ${t.firstDate} -> ${t.lastDate}; excluded=${data.meta.excludedBeforeStart}; players=${t.displayPlayers} (raw ${t.rawNameStrings})`);
console.log('wins:', playerList.map((p) => `${p.name} ${p.wins}/${p.apps}`).join(', '));
console.log(`rounds record ${minRounds}:`, roundsRecord.map((r) => `${r.winner} ${r.date} (${r.fieldSize}p)`).join('; '));
console.log(`mpr games=${t.mprGames} missing=${t.mprMissingGames} start=${t.mprStart}; top ${topMpr.holders.join('+')} ${topMpr.v} ${topMpr.date}; same game:`, sameGame.slice(0, 2));
console.log('mpr record progression:', mprRecords.map((r) => `${r.holders.join('+')} ${r.v} ${r.short}`).join(' > '));
console.log('streak', maxRun, streaks.map((s) => `${s.name} ${s.startDate}..${s.endDate}`).join('; '));
console.log('lead changes:', leadChanges.map((l) => `${l.leader}@${l.date}`).join(', '));
console.log('sha256', sha256);
