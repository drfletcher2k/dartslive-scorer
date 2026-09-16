// Verifies the leaderboard eligibility rule from the code that ships in index.html.
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const match = html.match(/function computeLeaderboard\(history\) \{[\s\S]*?\r?\n\}\r?\n\r?\nfunction renderLowestRounds/);
if (!match) {
  console.error('FAIL  could not find computeLeaderboard() in index.html');
  process.exit(1);
}

const source = match[0].replace(/\r?\n\r?\nfunction renderLowestRounds$/, '');
eval(source + ';globalThis.computeLeaderboard = computeLeaderboard;');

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
const checks = [
  ['a non-winning participant with 10 recent appearances qualifies', names.includes('Participant')],
  ['win percentage is calculated from wins and games played', participant.winPercentage === 0],
  ['a player with no appearance in 90 days is hidden', !names.includes('Inactive')],
  ['a player with fewer than 10 games is hidden', !names.includes('Too New')],
];

let failed = 0;
for (const [name, ok] of checks) {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
}

console.log(failed ? `\n${failed} FAILURE(S)` : '\nALL PASS');
process.exit(failed ? 1 : 0);
