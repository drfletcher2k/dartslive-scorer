# STATUS: dartslive-scorer
_Overwrite this file at the end of every session. Max 25 lines. History goes in HISTORY.md._

## Current State
- Runs as NSSM service `dartslive-scorer` (node server.js, dir = this project). `/clock.html` route is live on 3181.
- `Dartslive OBS Autolaunch` scheduled task runs `tools\obs-autolaunch.ps1`.
- OBS `Darts` scene (set live via obs-websocket 2026-09-24): Browser 2 (board) 1440x1080 at x=480 filling to right edge; Clock 400x150 at x=1510,y=925. Backup: `Untitled.json.bak-20260924-preclockmove`.
- Home screen: full-width 3 columns (leaderboard | logo + stacked game types beside players + Start | Top 3 Lowest Rounds), fonts scale with vw for 8ft viewing. Cutthroat default.
- Record chance: scorer side panel + OBS column overlay pulse a yellow banner when the active player can win this turn inside the Top 3 rounds (`canWinThisTurn` in index.html, sent as `recordChance` on /api/live). scorer.js untouched.
- Cricket/Cutthroat: dartboard overlay (/overlay) shows a big yellow ROUND N at the page's lower-left instead of the last-dart readout (reads /api/live/stream; x01 unchanged). Scorer side-panel round is larger and yellow, same spot.
- `--muted` raised to #7890ae and leaderboard/side labels to 11px for legibility.
- stash@{0} (Aug) is now fully ported; safe to drop once confirmed.
- Player-name dropdown (index.html, setup screen): manual-entry names now save to `localStorage` on blur only (not per keystroke); `getCustomPlayerNames()` self-prunes keystroke-fragment entries (only when every intermediate-length prefix is also present, so distinct short names like "Jo"/"Joanne" are never dropped); dropdown list is alphabetized (case-insensitive), "Manual Entry" stays last. No changes to ble.js/scorer.js/server.js/history.json.

## In Progress
- (none)

## Next
- Watch a real game for the record-chance banner firing correctly.
- Scoring screen (laptop only, not OBS): high-contrast grid + SVG marks, per-dart hit callout + close chime, live MPR row. Aim hint rejected by user.
- Games now record `mpr` per player; home shows Top 3 Marks Per Round once data exists (none before 2026-09-24).
- OBS column overlay also shows per-player MPR and the hit callout (scorer sends `lastHit` on /api/live). Laptop must reload index.html to send it.
- Boardside browser's stray "J Bone" localStorage entry should now self-prune next load via the new cleanup (it was a true keystroke chain); confirm on next boardside load.

## Blockers
- (none)
