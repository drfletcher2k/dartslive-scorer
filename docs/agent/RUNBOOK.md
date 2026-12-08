# Agent Runbook: dartslive-scorer

## Standard Commands
```powershell
npm install
npm start
npm test
docker compose up
```

## Cutthroat Announcer Clips
The committed `audio/` clips were made on 2026-12-08 through the ElevenLabs connector, not the script: voice `9rR45HW0vcBmpCbkc4m9` (Nathaniel - Live Football Commentator), model `eleven_v4`, text like `[shouting] [wildly excited] TRIPLE TWENTYYY!!!`, take 1. The script's `--force` would replace them with a calmer `eleven_multilingual_v2` style.

To generate with the script instead, set `ELEVENLABS_API_KEY` in `.env` (optional `ELEVENLABS_VOICE_ID`), then run; add `--force` to replace existing clips, e.g. after changing voice:
```powershell
node scripts/generate-dart-audio.js
```
Writes 20 callouts plus `fart.mp3` to `audio/`. No service restart needed; reload the scorer page after `--force`.

## Service And Route Checks
- Live service: `dartslive-scorer`, hosted by `C:\AI-Hub\tools\nssm\nssm.exe` with `Application=C:\Program Files\nodejs\node.exe`, `AppDirectory=C:\AI-Hub\projects\dartslive-scorer`, `AppParameters=server.js`.
- Before recommending `Restart-Service dartslive-scorer`, diff pending `server.js` changes and verify route titles on a spare port: `/overlay.html` must serve the column scoreboard; `/overlay` and `/dartboard-overlay.html` must serve the dartboard route.
- OBS route split is load-bearing: `/overlay.html` is the 480x1080 column scoreboard; `/overlay` is the dartboard overlay.

## Protected Recovery Notes
- `ble.js` and `scorer.js` are the scoring path. Only touch with explicit user approval and real-board validation when possible.
- The DARTSLIVE dlb0003 sends frame header `0xA1`; `parseDart()` must accept it.
- Preserve `.env`, `certs/`, `data/history.json`, and `C:\AI-Hub\tools\nssm\`.