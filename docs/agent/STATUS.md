# STATUS: dartslive-scorer
_Overwrite this file at the end of every session. Max 25 lines. History goes in HISTORY.md._

## Current State
- NSSM service `dartslive-scorer` (node server.js, this dir). `Dartslive OBS Autolaunch` task runs `tools\obs-autolaunch.ps1`.
- OBS `Darts` scene: column 480x1080 @0; board 1440x1080 @x=480; Clock 400x150 @1510,925. Backup: `Untitled.json.bak-20260924-preclockmove`.
- `scene.html` = that whole scene in one page: https://192.168.1.199:3180/scene.html (LAN, self-signed) or http://127.0.0.1:3181/scene.html. Board darts via SSE `/api/overlay/stream`.
- Home screen: 3 columns (leaderboard | logo + game types + players + Start | Top 3 Lowest Rounds), vw-scaled fonts. Cutthroat default.
- Record chance banner (`canWinThisTurn` in index.html -> `recordChance` on /api/live) on scorer + OBS column. scorer.js untouched.
- Cricket/Cutthroat: dartboard overlay shows big yellow ROUND N lower-left (x01 keeps last-dart readout).
- Player-name dropdown: saves on blur only, self-prunes keystroke fragments, alphabetized, "Manual Entry" last.
- stash@{0} (Aug) fully ported; safe to drop once confirmed.
- Uncommitted `overlay.html` edits on branch overlay-one-line-chips are someone's WIP - not mine, left as is.

## In Progress
- (none)

## Next
- HA dashboard `darts-view` (panel view /darts-view/darts, kiosk-mode, iframe of scene.html + home button -> /lovelace-tvs/tv). TVs dashboard "Darts View" button now navigates there (was button.press on button.kitchen_kitchen_beelink_obsbroadcast). Confirm on the TV; its browser must trust certs/cert.pem. Then decide if the bar drops OBS.
- Watch a real game for the record-chance banner firing correctly.
- Scoring screen ideas (laptop only): high-contrast grid + SVG marks, hit callout + close chime, live MPR row. Aim hint rejected.
- MPR recorded per game since 2026-09-24; OBS column shows MPR + hit callout (laptop must reload index.html).
- Confirm boardside "J Bone" localStorage entry self-pruned.

## Blockers
- (none)
