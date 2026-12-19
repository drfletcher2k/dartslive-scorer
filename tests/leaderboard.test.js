// Verifies the OpenSkill leaderboard from the code that ships in index.html.
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const grab = re => {
  const m = html.match(re);
  if (!m) { console.error('FAIL  could not find ' + re); process.exit(1); }
  return m[0];
};
const source = [
  grab(/\/\/ --- OpenSkill \(Plackett-Luce\)[\s\S]*?\/\/ --- end OpenSkill[^\n]*/),
  grab(/const PREDEFINED_PLAYERS = [^\n]*/),
  grab(/const PLAYER_ROSTER = [\s\S]*?\]\);/),
  grab(/const REMOVED_PLAYERS = [\s\S]*?function combinePlayerSpellings\([\s\S]*?\r?\n\}/),
  grab(/const LB_MIN_STAT_TURNS = \d+;[\s\S]*?function leaderboardEligible\([\s\S]*?\r?\n\}/),
  grab(/function filterLeaderboardHistory\([\s\S]*?\r?\n\}/),
  grab(/function computeLeaderboard\(history\) \{[\s\S]*?\r?\n\}/),
  grab(/function buildRatingHistory\([\s\S]*?\r?\n\}/),
].join('\n');
eval(source + ';Object.assign(globalThis, { openSkillRatings, openSkillOrdinal, computeLeaderboard, buildRatingHistory, filterLeaderboardHistory, leaderboardEligible, gameRanks, combinePlayerSpellings, PLAYER_ROSTER });');

const now = Date.UTC(2026, 11, 1);
Date.now = () => now;
const day = 24 * 60 * 60 * 1000;
const START = 25 - 3 * (25 / 3); // ordinal of a new player

// 3-game sample with a tie (Albie and BB tie for 2nd in game 3).
const sample = [
  { ts: now - 3 * day, players: ['Dan', 'Albie', 'BB', 'Tobby'], winner: 'Dan', fieldSize: 4 },
  { ts: now - 2 * day, players: ['Dan', 'Albie', 'BB', 'Tobby'], winner: 'Dan', fieldSize: 4,
    placements: ['Dan', 'Albie', 'BB', 'Tobby'] },
  { ts: now - 1 * day, players: ['Dan', 'Albie', 'BB', 'Tobby'], winner: 'Dan', fieldSize: 4,
    placements: ['Dan', ['Albie', 'BB'], 'Tobby'] },
];
const ratings = openSkillRatings(sample);
const ord = name => openSkillOrdinal(ratings.get(name));
console.log('Sample ratings (mu, sigma, ordinal):');
for (const [name, r] of ratings) console.log(`  ${name.padEnd(6)} ${r.mu.toFixed(3)}  ${r.sigma.toFixed(3)}  ${openSkillOrdinal(r).toFixed(1)}`);

const firstGame = openSkillRatings(sample.slice(0, 1));
const rows = computeLeaderboard(sample);
const withStats = [
  ...sample,
  ...Array.from({ length: 10 }, (_, i) => ({ ts: now - (i + 4) * day, players: ['Dan', 'Albie'], winner: 'Dan', fieldSize: 2,
    stats: { Dan: { ttv: 120, turns: 10, marks: 25 }, Albie: { ttv: 50, turns: 9, marks: 10 } } })),
];
const statRows = computeLeaderboard(withStats);
const dan = statRows.find(r => r.name === 'Dan');
const albie = statRows.find(r => r.name === 'Albie');
const series = buildRatingHistory(sample);
const danSeries = series.find(s => s.name === 'Dan');

const typed = combinePlayerSpellings({ ts: now, players: ['andrew', 'ash', 'madd', 'New Guy'], winner: 'ash',
  placements: ['ash', ['madd', 'andrew'], 'New Guy'], mpr: { ash: 2 }, stats: { madd: { turns: 3 } },
  results: [{ name: 'ash', place: 1 }] });

const checks = [
  ['typed spellings are combined in every field', JSON.stringify(typed) === JSON.stringify({ ts: now,
    players: ['Andrew', 'Ash', 'Maddox', 'New Guy'], winner: 'Ash', placements: ['Ash', ['Maddox', 'Andrew'], 'New Guy'],
    mpr: { Ash: 2 }, stats: { Maddox: { turns: 3 } }, results: [{ name: 'Ash', place: 1 }] })],
  ['dropdown has Ash, Cashe and Maddox, not Dapp, Tim or Whitey', ['Ash', 'Cashe', 'Maddox'].every(n => PLAYER_ROSTER.includes(n))
    && !['Dapp', 'Tim', 'Whitey'].some(n => PLAYER_ROSTER.includes(n))],
  ['winner rating goes up', ord('Dan') > START],
  ['last place rating goes down', ord('Tobby') < START],
  ['tied players in a placements record receive equal updates in that game',
    Math.abs(openSkillRatings(sample.slice(2)).get('Albie').mu - openSkillRatings(sample.slice(2)).get('BB').mu) < 1e-12],
  ['legacy record: all non-winners tied for 2nd', gameRanks(sample[0]).join() === '1,2,2,2'
    && firstGame.get('Albie').mu === firstGame.get('Tobby').mu],
  ['placements give ranks with ties', gameRanks(sample[2]).join() === '1,2,2,3'],
  ['rating is deterministic', openSkillOrdinal(openSkillRatings(sample.slice().reverse()).get('Dan')) === ord('Dan')],
  ['every player with 1+ game is listed', rows.length === 4],
  ['table sorted by rating, highest first', rows[0].name === 'Dan' && rows[3].name === 'Tobby'
    && rows.every((r, i) => i === 0 || rows[i - 1].rating >= r.rating)],
  ['TTV/MPR hidden under 100 turns', rows.every(r => r.ttvPerTurn === null && r.mpr === null) && albie.mpr === null],
  ['TTV/turn and MPR from stats records at 100+ turns', dan.turns === 100 && dan.ttvPerTurn === 12 && dan.mpr === 2.5],
  ['last five results oldest to newest', dan.last5.length === 5 && dan.last5.every(Boolean)],
  ['history is the first and default tab', html.includes("let leaderboardView = 'history';") && /role="tablist"[^>]*>\s*<button[^>]*data-days="history"[^>]*aria-selected="true"/.test(html)],
  ['graph has 61 daily points ending now', danSeries.points.length === 61 && danSeries.points[60].ts === now],
  ['graph is null before a player\'s first game', danSeries.points[0].rating === null && danSeries.points[56].rating === null],
  ['graph latest point equals all-history rating', Math.abs(danSeries.points[60].rating - ord('Dan')) < 1e-12],
  ['graph day uses games up to that day only', Math.abs(danSeries.points[57].rating - openSkillOrdinal(firstGame.get('Dan'))) < 1e-12],
  ['future games do not affect the graph', buildRatingHistory([{ ...sample[0], ts: now + day }]).length === 0],
  ['empty history produces no graph series', buildRatingHistory([]).length === 0],
  ['eligibility needs 7 games in the last 60 days', (() => {
    const g = (a, players) => ({ ts: now - a * day, players, winner: players[0] });
    const h = [
      ...[1, 2, 3, 4, 5, 6].map(a => g(a, ['Regular', 'Six'])), g(7, ['Regular']),
      g(61, ['Six']), g(70, ['Six']), g(2, ['Once']),
    ];
    const e = leaderboardEligible(h);
    return e.has('Regular') && !e.has('Six') && !e.has('Once') && e.size === 1;
  })()],
  ['period filter inclusive, excludes older and future', filterLeaderboardHistory([30 * day, 30 * day + 1, -1].map(a => ({ ts: now - a })), 30).length === 1],
];

let failed = 0;
for (const [name, ok] of checks) {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
}
console.log(failed ? `\n${failed} FAILURE(S)` : '\nALL PASS');
process.exit(failed ? 1 : 0);
