# STATUS: dartslive-scorer
_Overwrite this file at the end of every session. Max 25 lines. History goes in HISTORY.md._

## Current State
- Runs as NSSM service `dartslive-scorer` (node server.js, dir = this project). `/clock.html` route is live on 3181.
- `Dartslive OBS Autolaunch` scheduled task runs `tools\obs-autolaunch.ps1`.
- OBS `Darts` scene has a `Clock` browser source (12-hour). Target: 300x110 at x=1610,y=960 (lower right). Scene JSON was edited while OBS was running, so OBS may overwrite it on exit; set it in OBS if it reverts. Backup: `Untitled.json.bak-20260923-preclock`.
- Home screen: full-width 3 columns (leaderboard | logo + stacked game types beside players + Start | Top 3 Lowest Rounds), fonts scale with vw for 8ft viewing. Cutthroat default.
- Record chance: scorer side panel + OBS column overlay pulse a yellow banner when the active player can win this turn inside the Top 3 rounds (`canWinThisTurn` in index.html, sent as `recordChance` on /api/live). scorer.js untouched.
- `--muted` raised to #7890ae and leaderboard/side labels to 11px for legibility.
- stash@{0} (Aug) is now fully ported; safe to drop once confirmed.

## In Progress
- (none)

## Next
- Watch a real game for the record-chance banner firing correctly.
- User to pick from proposed scoring-screen upgrades (high-contrast pass, hit callouts, live game intel).
- Boardside browser may still list "J Bone" in its localStorage custom-name dropdown; history merged into J-Bone (backup data/history.json.bak-20260924-jbone).

## Blockers
- (none)
