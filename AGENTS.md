# AGENTS.md: dartslive-scorer

> Hub rules first: read `C:\AI-Hub\AGENTS.md`, then this file, then `docs/agent/STATUS.md`. (Codex and Gemini do not load the hub file automatically.)

## Project Context & Ownership
- Canonical path: `C:\AI-Hub\projects\dartslive-scorer` on `DESKTOP-1O08HKV`.
- Purpose: live DARTSLIVE Home scoring app, leaderboard API, OBS overlays, and optional Home Assistant/WLED winner hooks.
- Runtime: Node.js/Express service `dartslive-scorer`, hosted by `C:\AI-Hub\tools\nssm\nssm.exe`; `server.js` serves HTTPS 3180 and HTTP overlay routes on 3181.
- Entry points: `index.html`, `ble.js`, `scorer.js`, `server.js`, `overlay.html`, `dartboard-overlay.html`, `dartboard-overlay.real.html`.

## Critical Invariants
- `ble.js` and `scorer.js` are the live scoring path; do not edit, reformat, revert, or commit them without explicit user approval and appropriate testing.
- DARTSLIVE dlb0003 frames use header `0xA1`; never simplify decoder logic back to `0xA2` only.
- Keep OBS routes split: `/overlay.html` is the 480x1080 column scoreboard; `/overlay` and `/dartboard-overlay.html` are dartboard routes.
- Do not casually restart the Windows service; first diff pending server changes and verify overlay route titles on a spare port.
- Protect `.env`, `certs/`, `data/history.json`, and `C:\AI-Hub\tools\nssm\`.

## Standard Build, Test, Lint, And Run Commands
```powershell
npm install
npm start
npm test
docker compose up
```

## Architecture Summary
- `server.js` hosts Express API, leaderboard persistence, live state/SSE, overlay relays, and Home Assistant script triggers.
- `index.html`, `ble.js`, and `scorer.js` implement browser BLE connection and 01/Cricket scoring.
- `overlay.html` mirrors the column scoreboard for OBS; dartboard overlay files render board-hit visualization.
- `data/history.json` is live leaderboard state and must not be overwritten.

## Secondary Docs
- Historical logs, audits, and post-mortems: `docs/agent/HISTORY.md`.
- Operational procedures and recovery commands: `docs/agent/RUNBOOK.md`.

## Team Mode (AionUi)
- When running as an AionUi Team (Leader Claude Code, Implementer Codex, QA second Claude Code), follow `docs/agent/TEAM.md` exactly. It defines roles, the Plan/Build/Review/QA/Ship/Close loop, and what runs without the user.
