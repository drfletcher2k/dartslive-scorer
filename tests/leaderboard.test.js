// Verifies the leaderboard eligibility rule from the code that ships in index.html.
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const match = html.match(/function computeLeaderboard\(history, now = Date.now\(\)\) \{[\s\S]*?\r?\n\}/);
if (!match) {
  console.error('FAIL  could not find computeLeaderboard() in index.html');
  process.exit(1);
}

const source = match[0];
eval(source + ';globalThis.computeLeaderboard = computeLeaderboard;');
const filterSource = html.match(/function filterLeaderboardHistory\([\s\S]*?\r?\n\}/)[0];
eval(filterSource + ';globalThis.filterLeaderboardHistory = filterLeaderboardHistory;');
const graphSource = html.match(/function buildRatingHistory\([\s\S]*?\r?\n\}/)[0];
eval(graphSource + ';globalThis.buildRatingHistory = buildRatingHistory;');

const now = Date.UTC(2026, 8, 1);
Date.now = () => now;
const day = 24 * 60 * 60 * 1000;
const games = (name, count, ageDays, winner) => Array.from({ length: count }, () => ({
  ts: now - (ageDays * day), players: [name, 'Opponent'], winner, fieldSize: 2,
}));

const rows = computeLeaderboard([
  ...games('Participant', 10, 1, 'Opponent'),
  ...games('Inactive', 10, 91, 'Inactive'),
  ...games('Too New', 9, 1, 'Too New'),
]);

const names = rows.map(row => row.name);
const participant = rows.find(row => row.name === 'Participant');
const periodGames = [
  ...games('Regular', 10, 10, 'Regular'),
  ...games('Regular', 10, 45, 'Opponent'),
  ...games('Regular', 10, 75, 'Opponent'),
  ...games('Regular', 10, 100, 'Opponent'),
];
const periodRows = days => computeLeaderboard(filterLeaderboardHistory(periodGames, days))
  .find(row => row.name === 'Regular');
const boundaryGames = [30 * day, 30 * day + 1, -1].map(age => ({ ts: now - age }));
const ratingHistory = buildRatingHistory(periodGames);
const regularHistory = ratingHistory.find(player => player.name === 'Regular');
const gapHistory = buildRatingHistory([
  ...games('Returning', 10, 90, 'Returning'),
  ...games('Returning', 10, 1, 'Opponent'),
]).find(player => player.name === 'Returning');
const checks = [
  ['a non-winning participant with 10 recent appearances qualifies', names.includes('Participant')],
  ['win percentage is calculated from wins and games played', participant.winPercentage === 0],
  ['a player with no appearance in 90 days is hidden', !names.includes('Inactive')],
  ['a player with fewer than 10 games is hidden', !names.includes('Too New')],
  ['30 days counts only recent games and wins', periodRows(30).games === 10 && periodRows(30).wins === 10],
  ['60 days computes period win percentage and rating', periodRows(60).games === 20 && periodRows(60).winPercentage === 50 && periodRows(60).ratio === 1],
  ['90 days includes games between 60 and 90 days', periodRows(90).games === 30],
  ['all time includes older games', periodRows(null).games === 40],
  ['last five results come from the selected period', periodRows(30).last5.every(Boolean)],
  ['ten-game minimum applies within the selected period', !computeLeaderboard(filterLeaderboardHistory([
    ...games('Occasional', 9, 1, 'Occasional'), ...games('Occasional', 10, 45, 'Occasional'),
  ], 30)).some(row => row.name === 'Occasional')],
  ['cutoff is inclusive and excludes older and future games', filterLeaderboardHistory(boundaryGames, 30).length === 1],
  ['filtering preserves the original history', periodGames.length === 40],
  ['history is the first and default tab, retaining the 60-day table', html.includes("let leaderboardView = 'history';") && /role="tablist"[^>]*>\s*<button[^>]*data-days="history"[^>]*aria-selected="true"/.test(html) && html.includes('let leaderboardDays = 60;')],
  ['graph has daily snapshots covering the last 60 days', regularHistory.points.length === 61 && regularHistory.points[0].ts === now - 60 * day && regularHistory.points[60].ts === now],
  ['historical rating uses games before the visible chart range', regularHistory.points[0].rating === 0],
  ['latest graph rating equals the 60-day leaderboard rating', regularHistory.points[60].rating === periodRows(60).ratio],
  ['historical eligibility is evaluated at the snapshot date', gapHistory.points[0].rating === 2],
  ['graph leaves gaps when a player falls below ten games', gapHistory.points[45].rating === null && gapHistory.points[60].rating === 0],
  ['players below ten games have no plotted rating', buildRatingHistory(games('Newcomer', 9, 1, 'Newcomer')).length === 0],
  ['future results do not affect rating history', buildRatingHistory(games('Future', 10, -1, 'Future')).length === 0],
  ['empty history produces no graph series', buildRatingHistory([]).length === 0],
];

let failed = 0;
for (const [name, ok] of checks) {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
}

console.log(failed ? `\n${failed} FAILURE(S)` : '\nALL PASS');
process.exit(failed ? 1 : 0);
