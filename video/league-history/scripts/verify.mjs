// Verifies the rendered MP4 and the statistics, independently of prepare-data.mjs.
import { readFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const mp4 = path.join(root, 'output/league-history.mp4');
const SOURCE = path.resolve(root, '../../data/history.json');
const EXPECTED_SHA = '13334973ca4f2e528f52d09463aaf95269affc2efc2d06cd652c413ca3de8fcc';
let fail = 0;
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) fail++; };
const rem = (args) => execFileSync('npx', ['remotion', ...args], { cwd: root, encoding: 'utf8', shell: true, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });

// 1. Container / stream checks.
const probe = JSON.parse(rem(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', `"${mp4}"`]));
const v = probe.streams.find((s) => s.codec_type === 'video');
const a = probe.streams.find((s) => s.codec_type === 'audio');
check(v.width === 1920 && v.height === 1080, `resolution ${v.width}x${v.height}`);
check(v.r_frame_rate === '30/1', `frame rate ${v.r_frame_rate}`);
const EXPECT_S = 79;
check(+v.nb_frames === EXPECT_S * 30, `video frames ${v.nb_frames}`);
check(Math.abs(+probe.format.duration - EXPECT_S) < 0.05, `duration ${(+probe.format.duration).toFixed(3)} s`);
check(v.codec_name === 'h264', `codec ${v.codec_name} ${v.pix_fmt}`);
check(!!a, `audio stream ${a ? `${a.codec_name} ${a.sample_rate} Hz` : 'missing'}`);
// Full decode: Remotion's ffmpeg build has no null/rawvideo muxer, so decode every frame to
// small PNGs and the audio to WAV in a temp dir, then count the results.
let decodeErr = '';
const tmp = mkdtempSync(path.join(os.tmpdir(), 'lh-decode-'));
try {
  execFileSync('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-i', `"${mp4}"`, '-vf', 'scale=64:36', `"${path.join(tmp, 'f%04d.png')}"`, '-map', '0:a', `"${path.join(tmp, 'a.wav')}"`], { cwd: root, shell: true, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
} catch (e) { decodeErr = String(e.stderr || e.message); }
const decoded = readdirSync(tmp).filter((f) => f.endsWith('.png')).length;
const audioSec = (statSync(path.join(tmp, 'a.wav')).size - 44) / (a.sample_rate * a.channels * 2);
rmSync(tmp, { recursive: true, force: true });
check(!decodeErr && decoded === EXPECT_S * 30, `full decode: ${decoded} frames${decodeErr ? `; ${decodeErr.slice(0, 200)}` : ', no errors'}`);
check(Math.abs(audioSec - EXPECT_S) < 0.1, `audio decodes to ${audioSec.toFixed(2)} s`);

// 2. Source unchanged.
const raw = readFileSync(SOURCE);
check(createHash('sha256').update(raw).digest('hex') === EXPECTED_SHA, 'data/history.json SHA-256 unchanged');

// 3. Independent statistics recomputation.
const START = Date.parse('2026-05-01T04:00:00Z'); // May 1 2026 00:00 EDT
const name = (n) => (n === 'carl' ? 'Carl' : n);
const games = JSON.parse(raw).filter((g) => g.ts >= START).sort((x, y) => x.ts - y.ts);
const wins = {};
games.forEach((g) => { wins[name(g.winner)] = (wins[name(g.winner)] || 0) + 1; });
let best = 0, run = 0, prev = null;
games.forEach((g) => { run = g.winner === prev ? run + 1 : 1; prev = g.winner; if (run > best) best = run; });
const minR = Math.min(...games.filter((g) => g.rounds != null).map((g) => g.rounds));
const nine = games.filter((g) => g.rounds === minR).map((g) => g.winner);
let topMpr = 0, topWho = '';
games.forEach((g) => Object.entries(g.mpr || {}).forEach(([k, val]) => { if (val > topMpr) { topMpr = val; topWho = k; } }));
const people = new Set(games.flatMap((g) => g.players.map(name)));
const d = JSON.parse(readFileSync(path.join(root, 'src/data.json'), 'utf8'));
const day = (ts) => new Date(ts).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric' });

check(games.length === d.totals.games && games.length === 170, `games ${games.length}`);
check(day(games[0].ts) === 'May 22, 2026' && day(games.at(-1).ts) === 'Dec 12, 2026', `range ${day(games[0].ts)} – ${day(games.at(-1).ts)}`);
check(wins.Dan === 65 && wins.Tobby === 54 && wins.Albie === 28, `wins Dan ${wins.Dan}, Tobby ${wins.Tobby}, Albie ${wins.Albie}`);
check(d.players.every((p) => (wins[p.name] || 0) === p.wins), 'every player win total matches video data');
check(minR === 9 && nine.join(',') === 'Tobby,Tobby,Dan', `fewest rounds ${minR}: ${nine.join(', ')}`);
check(topMpr === 3.22 && topWho === 'Dan' && d.mpr.sameGame[0].name === 'BB' && d.mpr.sameGame[0].v === 3, `top MPR ${topWho} ${topMpr}; same game ${d.mpr.sameGame[0].name} ${d.mpr.sameGame[0].v}`);
check(best === 7 && d.streak.runs.every((r) => r.name === 'Dan'), `longest run ${best} (${d.streak.runs.length} runs, all Dan)`);
check(people.size === 18 && d.players.length === 18 && !people.has('Maddox'), `players ${people.size} (Maddox excluded)`);
check(games.filter((g) => g.mpr).length === 115, `MPR games ${games.filter((g) => g.mpr).length}; missing ${games.filter((g) => !g.mpr).length}`);

// 3b. OpenSkill ranking, using the app's own leaderboard code from index.html (read-only).
const html = readFileSync(path.resolve(root, '../../index.html'), 'utf8');
const src = (re) => html.match(re)[0];
const app = new Function([
  src(/\/\/ --- OpenSkill \(Plackett-Luce\)[\s\S]*?\/\/ --- end OpenSkill[^\n]*/),
  src(/const LB_MIN_STAT_TURNS = \d+;/),
  src(/function filterLeaderboardHistory\([\s\S]*?\r?\n\}/),
  src(/function computeLeaderboard\(history\) \{[\s\S]*?\r?\n\}/),
  'return { openSkillRatings, openSkillOrdinal, filterLeaderboardHistory, computeLeaderboard };',
].join('\n'))();
const appGames = games.map((g) => ({ ...g, players: g.players.map(name), winner: name(g.winner) }));
const nowTs = appGames.at(-1).ts;
const app60 = app.computeLeaderboard(app.filterLeaderboardHistory(appGames, 60, nowTs));
const appSeason = app.computeLeaderboard(appGames);
const same = (a, b) => a.length === b.length && a.every((r, k) => r.name === b[k].name && Math.abs(r.rating - b[k].rating) <= 0.05);
check(same(app60, d.rating.ranking60), `60-day ranking matches app: ${app60.slice(0, 3).map((r) => `${r.name} ${r.rating.toFixed(1)}`).join(', ')}`);
check(same(appSeason, d.rating.season), `season ranking matches app: ${appSeason.slice(0, 3).map((r) => `${r.name} ${r.rating.toFixed(1)}`).join(', ')}`);
let seriesOk = d.rating.series.length === appGames.length;
appGames.forEach((g, i) => {
  const r = app.openSkillRatings(appGames.slice(0, i + 1));
  const mine = d.rating.series[i] || {};
  if (r.size !== Object.keys(mine).length || [...r].some(([n, v]) => Math.abs(app.openSkillOrdinal(v) - mine[n]) > 1e-3)) seriesOk = false;
});
check(seriesOk, 'rating after every game matches app');
check(Math.abs(d.rating.series.at(-1)[d.rating.season[0].name] - d.rating.season[0].rating) <= 0.05, 'race ends on the full-season rating');

// 4. Representative frames for visual review.
const frames = { title: 3.3, people: 9, explain: 26.3, rating_mid: 33.7, rating_final: 43.5, rounds: 53, mpr: 65, milestones: 72.5, grid_start: 74.05, grid_end: 78.95 };
const outDir = path.join(root, 'output/frames');
mkdirSync(outDir, { recursive: true });
for (const [k, t] of Object.entries(frames)) {
  execFileSync('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-ss', String(t), '-i', `"${mp4}"`, '-frames:v', '1', `"${path.join(outDir, `${k}.png`)}"`], { cwd: root, shell: true, stdio: 'pipe', windowsHide: true });
}
console.log(`frames written to ${outDir}`);
console.log(fail ? `${fail} check(s) FAILED` : 'ALL CHECKS PASSED');
process.exit(fail ? 1 : 0);
