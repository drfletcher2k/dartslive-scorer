# STATUS: dartslive-scorer

## Current State
- NSSM serves HTTPS scorer on 3180 and LAN spectator scene on HTTP 3181.
- Leaderboard opens to the History tab (60-day rating lines). League history video: video/league-history (Remotion, isolated). `npm run render` then `npm run verify` -> output/league-history.mp4 (79 s 1080p30; explains and animates the 60-day weighted rating; SAPI narration + captions; mp4 gitignored).
- Baseball supports nine innings, equal turns, extra innings, BLE/manual input, undo, save/resume and spectator view.
- Cricket dart chips show the mark after each hit and Cutthroat point recipients on the scorer, turn summary, and OBS column overlay. Win: 10 s rainbow screen with "<name> IS THE BEST AROUND" on scorer (tap skips) and bar scene, then the usual win screens.
- Cricket/Cutthroat layout is player rows x number columns in white chalk (Caveat Brush) with coloured names and a Leader tag (most closed, then best points; hidden on ties), on the boardside and in scene.html. 01, Baseball and the standalone OBS routes keep the old layout.
- Between-turn Cricket chips use dart | chalk mark | points columns; new mark strokes draw on like chalk. Cricket hits pulse the full screen in the thrower's colour on the scorer and the bar scene: 1/2/3 blinks = single/double/triple, long blinks = bull, dark dim = dead dart.
- Cutthroat announcer: 21 clips in audio/ (see RUNBOOK) are served live; announcer.js matches levels at playback. All screens have a persisted Sound/Mute button.
- Announcer keeps the output awake (25 Hz tone) and starts clips 0.2 s late after 1.5 s idle; fixed first-dart cut-off on the boardside 3.5mm speaker.
- Scene: http://192.168.1.199:3181/scene.html; HA darts-view requires HTTP HA access; OBS autolaunch stays disabled. Scene/OBS NOW THROWING banner flash stops when the first dart lands.
- Darts win clip on Kitchen PC boosted 4.1 LUFS; in-room level pending next win. The player dropdown uses the approved 17-name roster, capitalized and ordered by all-time Cricket appearances. Manual Entry remains available and does not add roster choices. The leaderboard combines typed spellings (`PLAYER_SPELLINGS`) and hides `REMOVED_PLAYERS` (index.html); history.json is unchanged and hidden players games still rate the others.

## In Progress
- (none)

## Next
- Check the chalk layout on the boardside laptop and darts-view TV in a real game (reload both pages).
- Listen to the announcer on the boardside laptop during a real Cutthroat game (reload the page, tap once).
- Play a real Baseball game to confirm physical BLE board behavior end to end.
- Confirm darts-view on TV, Cricket record-chance banner and hit-flash readability from the board during a real game.

## Blockers
- (none)
