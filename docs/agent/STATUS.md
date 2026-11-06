# STATUS: dartslive-scorer

## Current State
- NSSM serves HTTPS scorer on 3180 and LAN spectator scene on HTTP 3181.
- Landing Cricket leaderboard has 30/60/90-day and All time tabs; reload defaults to 60 days.
- Wins, GP, win percentage, rating and Last 5 use the selected rolling period; eligibility needs 10 games in that period.
- All time keeps existing 10-game minimum and activity within 90 days; separate records panels stay all time.
- Tabs support click, arrow keys, Home/End and visible focus; desktop/mobile browser checks passed.
- npm test, inline JS syntax and diff whitespace checks pass; static change is live without service restart.
- Baseball supports nine innings, equal turns, extra innings, BLE/manual input, undo, save/resume and spectator view.
- ble.js/scorer.js, server and live history unchanged; existing overlay.html work preserved outside commit.
- Scene: http://192.168.1.199:3181/scene.html; HA darts-view requires HTTP HA access.
- OBS autolaunch remains disabled; user uses HA spectator view.

## In Progress
- (none)

## Next
- Play a real Baseball game to confirm physical BLE board behavior end to end.
- Confirm darts-view on TV and existing Cricket record-chance banner during a real game.

## Blockers
- (none)
