# Portrait floor projection: Phase 1 (audit and visual proof)

Status: waiting for visual approval. Nothing in production was changed.

## Files
- `prototype.html`: standalone and interactive. It uses a simulated game and a seeded, made-up history, and never reads or writes real data. Open it in Chrome. Press `D` (or click the gear at bottom left) for the dev panel. `?demo=1` runs the full loop, `?dev` opens the panel.
- `contact-sheet.png`: 12 key frames at 1080x1906. The calibration frame was taken before calibration got its black backdrop.

## Audit findings
| Question | Finding |
|---|---|
| Live game source | The boardside scorer (`index.html` + `scorer.js`) POSTs `/api/live`. Displays subscribe to `/api/live/stream` (SSE) and get `{active, type, state, lastHit}`. `lastHit.segment` already has number, multiplier, zone, label and inner/outer `band`. |
| History source | `data/history.json` through `/api/history`. A resend replaces the record with the same `gameId`. `{voided:true}` marks a game undone. |
| Ratings | Not stored. `index.html` replays OpenSkill over the whole history every time (`openSkillRatings`, `computeLeaderboard`). |
| Before/after comparison | Exact without new storage. Standings before = replay without that `gameId`. Standings after = replay with it. The same applies to previous personal bests, streaks and records. The prototype does this (`gameSnapshot`) with code copied from `index.html`. |
| Persistence still needed | Only "last celebrated gameId", to avoid a second celebration after a refresh. The prototype keeps it in localStorage. Server-side storage would hold across devices. |
| Caveat | If an older game is backfilled or voided later, a replayed "before" changes with it. If you want the postgame view frozen as it was at the time, save one snapshot record per finished game. |
| Projector | RCA RPJ181: native 1280x720, 120 ANSI lumens, used in portrait. A 16:9 frame turned on its side is 9:16, which matches the 51x90 in image (17:30). The page renders 1080x1906 and turns it a quarter turn to fill the 1280x720 output at 0.67 scale. Use the dev panel's Rotate 90° button (or `?rot=1` / `?rot=3`) so the board end points at the board. At this brightness only the bright whites, cyans and golds will show on the floor. The dark board fills and grey numbers will mostly disappear, so check them in the room. |
| Existing floor | `floor.html` is the approved landscape 1600x900 "Target Compass" for the Kodak Luma 150 (854x480). This portrait design targets 1080x1906. |

## Proposed Phase 2 (after approval)
1. Move the OpenSkill and leaderboard functions out of `index.html` into a shared `leaderboard.js`, so the floor and the scorer use one copy.
2. Add the new page at its own route, keeping `floor.html` as it is. It feeds from the live SSE stream plus `/api/history`, adds the end-of-turn hold from the floor brief, and celebrates once per `gameId`.
3. Persist calibration in localStorage, as the prototype does. Optionally also save it on the server.
4. Tests: event classification, before/after deltas, callout selection, missing-data handling and duplicate suppression.
