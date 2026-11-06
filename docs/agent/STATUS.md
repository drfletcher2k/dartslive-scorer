# STATUS: dartslive-scorer

## Current State
- NSSM service serves HTTPS scorer on 3180 and LAN spectator scene on HTTP 3181.
- Baseball added to game selection: nine innings, three darts per player, matching target scores 1/2/3 runs.
- Tied leaders play extra innings at 10 onward, wrapping targets after 20; solo games finish after nine.
- Baseball supports BLE/manual input, Miss, End Turn, undo, save/resume, rematch, spectator runs and inning HUD.
- Baseball is isolated in baseball.js/baseball-ui.js; ble.js and scorer.js unchanged.
- Existing Cricket leaderboard remains Cricket-only; Baseball does not write leaderboard history.
- Existing overlay.html Cricket styling WIP preserved and excluded from this commit.
- Static files are served immediately; service not restarted. Reload scorer and spectator pages for Baseball.
- npm test passes, including Baseball rules and integration; browser manual scoring/undo verified on isolated 3192.
- Scene: http://192.168.1.199:3181/scene.html; HA darts-view requires HTTP HA access.
- OBS autolaunch remains disabled; user uses HA spectator view.

## In Progress
- (none)

## Next
- Play a real Baseball game to confirm physical BLE board behavior end to end.
- Confirm darts-view on TV and existing Cricket record-chance banner during a real game.

## Blockers
- (none)
