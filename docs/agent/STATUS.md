# STATUS: dartslive-scorer

## Current State
- NSSM serves HTTPS scorer on 3180 and LAN spectator scene on HTTP 3181.
- Landing Cricket leaderboard opens to History, now the first tab, showing player rating lines over the last 60 days.
- Daily historical snapshots use rolling 60-day wins/expected wins, 10-game eligibility, gaps below eligibility and historical timestamps.
- Graph uses roster colors, date/rating axes, 1.0x reference, hover values and legend with latest plotted ratings.
- Existing 30/60/90-day and All time table tabs remain; all-time activity rule and separate record panels unchanged.
- npm test, inline JS syntax and whitespace checks pass; graph/table and Home-key navigation verified at desktop/mobile widths.
- Static change is live without service restart; no server/scoring engine/history changes.
- Baseball supports nine innings, equal turns, extra innings, BLE/manual input, undo, save/resume and spectator view.
- Cricket dart chips show the mark after each hit and Cutthroat point recipients on the scorer, turn summary, and OBS column overlay.
- Cricket hits pulse the full screen in the thrower's colour on the scorer and the bar scene: 1/2/3 blinks = single/double/triple, long blinks = bull, dark dim = dead dart.
- Existing overlay marks-table changes remain in the working tree.
- Scene: http://192.168.1.199:3181/scene.html; HA darts-view requires HTTP HA access.
- OBS autolaunch remains disabled; user uses HA spectator view.
- Darts win clip on Kitchen PC boosted 4.1 LUFS; in-room level pending next win.
- The player dropdown uses the approved 17-name roster, capitalized and ordered by all-time Cricket appearances. Manual Entry remains available and does not add roster choices.

## In Progress
- (none)

## Next
- Play a real Baseball game to confirm physical BLE board behavior end to end.
- Confirm darts-view on TV, Cricket record-chance banner and hit-flash readability from the board during a real game.

## Blockers
- (none)
