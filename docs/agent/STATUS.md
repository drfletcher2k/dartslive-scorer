# STATUS: dartslive-scorer
_Overwrite this file at the end of every session. Max 25 lines. History goes in HISTORY.md._

## Current State
- NSSM service `dartslive-scorer` (node server.js, this dir). HTTP 3181 now listens on 0.0.0.0 (firewall rule "Port 3181 LAN", Private) for overlays/scene; scorer stays HTTPS 3180 (Web Bluetooth).
- User is NOT using OBS anymore (2026-10-22). `Dartslive OBS Autolaunch` task (`tools\obs-autolaunch.ps1`) still registered - candidate to disable. Old OBS layout: column 480x1080 @0; board 1440x1080 @x=480; clock 400x150 @1510,925.
- Spectator view = `scene.html` (that layout in one page): http://192.168.1.199:3181/scene.html. Board darts via SSE `/api/overlay/stream`.
- HA dashboard `darts-view` (/darts-view/darts): kiosk-mode panel, iframe of the http scene URL + home button -> /lovelace-tvs/tv. TVs "Darts View" button navigates there (was button.press button.kitchen_kitchen_beelink_obsbroadcast). HTTP iframe only loads when HA is opened over http (not Nabu Casa).
- Home screen: 3 columns (leaderboard | logo + game types + players + Start | Top 3 Lowest Rounds), vw-scaled fonts. Cutthroat default.
- Record chance banner (`canWinThisTurn` in index.html -> `recordChance` on /api/live) on scorer + OBS column. scorer.js untouched.
- Cricket/Cutthroat: dartboard overlay shows big yellow ROUND N lower-left (x01 keeps last-dart readout).
- Player-name dropdown: saves on blur only, self-prunes keystroke fragments, alphabetized, "Manual Entry" last.
- stash@{0} (Aug) fully ported; safe to drop once confirmed.
- Uncommitted `overlay.html` edits on branch overlay-one-line-chips are someone's WIP - not mine, left as is.

## In Progress
- (none)

## Next
- Confirm darts-view on the TV. Decide whether to disable the OBS autolaunch task.
- Watch a real game for the record-chance banner firing correctly.
- Scoring screen ideas (laptop only): high-contrast grid + SVG marks, hit callout + close chime, live MPR row. Aim hint rejected.
- MPR recorded per game since 2026-09-24; OBS column shows MPR + hit callout (laptop must reload index.html).
- Confirm boardside "J Bone" localStorage entry self-pruned.

## Blockers
- (none)
