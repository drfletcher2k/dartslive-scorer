# STATUS: dartslive-scorer

## Current State
- NSSM serves HTTPS scorer on 3180 and LAN spectator scene on HTTP 3181.
- Leaderboard opens to the History tab (60-day player rating lines).
- npm test, inline JS syntax and whitespace checks pass; graph/table and Home-key navigation verified at desktop/mobile widths.
- Baseball supports nine innings, equal turns, extra innings, BLE/manual input, undo, save/resume and spectator view.
- Cricket dart chips show the mark after each hit and Cutthroat point recipients on the scorer, turn summary, and OBS column overlay.
- Win: 10 s rainbow screen with "<name> IS THE BEST AROUND" on scorer (tap skips) and bar scene, then the usual win screens.
- Between-turn Cricket chips use dart | chalk mark | points columns; new mark strokes draw on like chalk.
- Cricket hits pulse the full screen in the thrower's colour on the scorer and the bar scene: 1/2/3 blinks = single/double/triple, long blinks = bull, dark dim = dead dart.
- Existing overlay marks-table changes remain in the working tree.
- Cutthroat announcer (`announcer.js`) wired; clips not generated yet, so tones plus a synthesized fart play meanwhile. All screens have a persisted Sound/Mute button.
- Scene: http://192.168.1.199:3181/scene.html; HA darts-view requires HTTP HA access; OBS autolaunch stays disabled.
- Darts win clip on Kitchen PC boosted 4.1 LUFS; in-room level pending next win.
- The player dropdown uses the approved 17-name roster, capitalized and ordered by all-time Cricket appearances. Manual Entry remains available and does not add roster choices.

## In Progress
- (none)

## Next
- Generate announcer clips (RUNBOOK; needs ELEVENLABS_API_KEY), commit `audio/`, listen on the boardside laptop.
- Play a real Baseball game to confirm physical BLE board behavior end to end.
- Confirm darts-view on TV, Cricket record-chance banner and hit-flash readability from the board during a real game.

## Blockers
- (none)
