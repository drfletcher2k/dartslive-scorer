# STATUS: dartslive-scorer
_Overwrite this file at the end of every session. Max 25 lines. History goes in HISTORY.md._

## Current State
- Runs as NSSM service `dartslive-scorer` (node server.js, dir = this project).
- `Dartslive OBS Autolaunch` scheduled task runs `tools\obs-autolaunch.ps1`.
- New `clock.html` overlay served at `http://127.0.0.1:3181/clock.html` (route added in server.js, verified on spare port).
- OBS scene `Darts` has a `Clock` browser source (208x90 at x=480,y=0). Backup: `Untitled.json.bak-20260923-preclock`.

## In Progress
- (none)

## Next
- Restart `dartslive-scorer` service so the `/clock.html` route goes live (until then the Clock source shows a redirect).

## Blockers
- (none)
