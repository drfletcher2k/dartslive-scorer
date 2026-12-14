# League history video: "Every Game Leaves a Mark"

79 s, 1920×1080, 30 fps H.264/AAC MP4 built with Remotion from `data/history.json` (read-only).
Storyboard: `docs/league-history-video-script.md`.

## Render

```powershell
cd C:\AI-Hub\projects\dartslive-scorer\video\league-history
npm ci
npm run render    # prepare data -> synthesize narration -> render output/league-history.mp4
npm run verify    # probe, full decode, stats re-check, source hash, review frames in output/frames/
```

Remotion downloads its own headless Chrome on first render and ships its own ffmpeg/ffprobe
(`npx remotion ffmpeg`, `npx remotion ffprobe`); no system ffmpeg is needed.

## Pipeline

- `scripts/prepare-data.mjs` filters to games on/after 2026-05-01 America/New_York, applies the display-only
  `carl` → `Carl` alias, and writes `src/data.json` (totals, cumulative wins, records, MPR, streaks).
  Nothing is hardcoded; rerunning after new games updates every chart and caption.
- `scripts/narration.mjs` builds the narration text from `src/data.json`, synthesizes it with the local
  Windows SAPI voice "Microsoft Zira Desktop" (`scripts/tts.ps1`), trims silence, fits each line into its
  scene slot, and writes `public/narration/*.wav`, `src/narration.json`, `narration/narration.srt` and
  `narration/narration.txt`. It also synthesizes two short sound effects (`public/sfx/`). No music is used:
  no licensed local music asset exists.
- `src/` holds the Remotion composition `LeagueHistory` (scenes in `src/scenes.tsx`, timing in `src/theme.ts`).

## Data rules

- Entries before May 1, 2026 (two 2025 entries) are excluded everywhere.
- MPR is plotted only where saved; missing MPR is unknown, never zero.
- Rounds record credits the game winner; ties are shown as shared.
- Winning run = consecutive archive games won by the same player.
- Ranking = the app's OpenSkill rating (`computeLeaderboard` and the OpenSkill block in index.html, loaded at build time):
  μ − 3σ from finishing order; old games count the winner 1st and everyone else tied 2nd; ties to more wins. The race
  shows the rating after every game from all league games so far; the snapshot ranks games in the last 60 days.
  `npm run verify` checks every value against the app's own functions.
