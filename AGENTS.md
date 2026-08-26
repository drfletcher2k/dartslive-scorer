# AGENTS.md: dartslive-scorer

## 0. STOP - READ BEFORE YOU CHANGE ANYTHING

**This project is live equipment in a house, not a sandbox. Two agent sessions in a row
broke it while doing unrelated cosmetic work. Do not repeat this.**

### 0.1 Live scoring is FROZEN

`ble.js` and `scorer.js` are the dart path. **Do not edit, reformat, "tidy", or revert
them.** A `pre-commit` hook refuses any commit touching them. If a change is genuinely
required AND you have tested it on the real board:
`ALLOW_SCORING_EDIT=1 git commit ...`

**HARDCODED HARDWARE FACT - the dlb0003 sends frame header `0xA1`, not `0xA2`:**

```
A1 03 10 00 00   ->  byte[2] 0x10 = 16  ->  S16 (16 pts)
A1 03 47 00 00   ->  byte[2] 0x47 = 71  ->  T11 (33 pts)
```

`parseDart()` must accept `0xA1`. It previously required `0xA2` only, so **every throw
was silently dropped** - the app still rendered, still pushed live state, still looked
completely healthy, and scored nothing. Do not "simplify" that check back.

Run `npm test` after ANY change. It replays real captured frames.

### 0.2 Never revert a file to "the committed version" to fix something

The committed `ble.js` was the broken one for a long time. An agent reverting it to
HEAD is exactly how live scoring died on 2026-08-26. Check `npm test` and the real
board, not git history, for what "correct" means.

### 0.3 Port 3181 serves TWO different overlays - do not merge the routes

| route | file | OBS source |
|---|---|---|
| `/overlay.html` | `overlay.html` - column scoreboard | "Browser", 480x1080 |
| `/overlay`, `/dartboard-overlay.html` | `dartboard-overlay.html` - dartboard | "Browser 2", 1080x1080 |

Folding `/overlay.html` in with the dartboard routes puts a dartboard in BOTH OBS
sources. That has already happened once.

### 0.4 Do not tell the user to restart the service casually

`Restart-Service dartslive-scorer` swaps in EVERY accumulated uncommitted `server.js`
change at once, and the running build is often older than the file on disk. Before
recommending a restart, diff what is about to go live and verify the overlay routes
still resolve (run the real `server.js` on a spare port and curl each route's
`<title>`; it self-generates a cert when `certs/` is absent).

### 0.6 `dartboard-overlay.html` is a deliberate shim - do NOT "restore" it

`dartboard-overlay.html` currently contains the **column scoreboard**, not the
dartboard. This is intentional and load-bearing.

The running service uses an older `server.js` whose route table sends that file for
`/overlay.html`, which is the URL OBS source "Browser" (480x1080) points at. Putting
the scoreboard in that file is what makes the scoreboard work **without restarting the
service**. The real dartboard page is `dartboard-overlay.real.html`; OBS source
"Browser 2" loads its own copy from `Downloads` over `file://`.

`git checkout -- dartboard-overlay.html` puts a dartboard back in BOTH OBS sources.
Do not do it while the current service process is running.

**Cleanup - only after `Restart-Service dartslive-scorer`:**

1. `cp dartboard-overlay.real.html dartboard-overlay.html`
2. Repoint OBS "Browser 2" to `http://127.0.0.1:3181/overlay?ws=ws://127.0.0.1:3181/overlay/ws`
3. Delete the `Downloads` copy of `overlay.html`
4. Delete `dartboard-overlay.real.html` and this section

After the restart the committed route split takes over and each overlay has its own
URL again (see 0.3). Nothing is broken until then - this is tidy-up, not a fault.

### 0.5 Scope discipline

If asked for a CSS tweak, change CSS. Do not restart services, repoint OBS sources,
or touch the scoring path as a side quest. Verify the thing you were asked to fix
actually works before reporting anything else.

> **CRITICAL INSTRUCTION FOR ALL AI AGENTS**: Read this file completely before inspecting or modifying code in this directory. Before completing your session, you MUST run existing tests and record your changes in the Session Log at the bottom.

**Location**: `C:\ai\dartslive-scorer` — machine-owned, belongs to `DESKTOP-1O08HKV` (KITCHEN PC) only. See `.machine`; a pre-push hook blocks pushes from any other machine.

## 1. Project Identity & Purpose
- **Core Stack**: Node.js, Express 4.18.2 (backend), vanilla HTML/CSS/JS + Web Bluetooth API (frontend)
- **Primary Objective**: Web-based darts scoring app for a DARTSLIVE Home dlb0003 dartboard, connecting via Web Bluetooth. Includes a small Express server for a shared, disk-persisted leaderboard across devices on the LAN, plus optional Home Assistant/WLED LED-ring integration tied to game state.
- **Entry Points**: `server.js` (`npm start` — Express app + static file serving), `blescanner.html` (standalone Phase 1 BLE discovery tool), `index.html` (main scoring app)

## 2. Architecture & Dependencies
- **Internal Modules**:
  - `server.js` — Express server, `/api/*` routes, serves leaderboard history and triggers HA scripts. Also relays live game state (`/api/live`, SSE at `/api/live/stream`, memory only) and serves `overlay.html` over plain HTTP on 3181, because OBS's embedded browser can't accept the self-signed cert on 3180
  - `overlay.html` — full-height column scoreboard for OBS (sized for ~1/4 of a 1920-wide screen, beside a camera feed); subscribes to the live SSE feed. Self-contained (no `style.css` dependency) but deliberately duplicates that file's palette, fonts and dart-box/cricket-chip styling, so **dart styling changes in `style.css` need mirroring here**
  - `scorer.js` — client-side game logic (01 and Cricket)
  - `ble.js` — Web Bluetooth driver + dart segment byte decoder (Nordic UART service `6e400001-...`, char `6e40fff6-...`)
  - `add-game.js` / `remove-player.js` — utility scripts
  - `data/` — `history.json`, persisted leaderboard state (gitignored)
  - `certs/` — `cert.pem` / `key.pem` (do not read/print contents — TLS material)
- **Key External APIs / Services**: Home Assistant REST API (optional — activates WLED presets on a dartboard LED ring via HA scripts); Web Bluetooth (browser-native, no server-side dependency)
- **Environment Variables Required**: `HA_BASE_URL`, `HA_TOKEN`, `HA_SCRIPT_GAME_ON`, `HA_SCRIPT_GAME_OFF`, `HA_SCRIPT_WINNER` (all optional — app runs fine with none set; see `.env.example`)

## 3. Build, Test, & Execution Commands

```bash
# Install dependencies
npm install

# Run local dev/test server
npm start
# Open http://localhost:3180 (or http://<lan-ip>:3180) in Chrome/Chromium

# Execute test suite
# No automated test suite exists in this project.

# Alternate: run via Docker (builds image, mounts data/ and certs/)
docker compose up
```

## 4. Current State & Known Technical Debt
 * **Status**: Functional — runs as a persistent Windows service.
 * **Known Technical Debt / Bugs**:
   * [ ] No automated test suite.
   * [ ] The legacy static-file serving path (`python3 -m http.server`) silently drops the shared leaderboard and LED integration (no `/api/*` routes) — falls back to browser `localStorage` with no warning; can look like a data-loss bug if someone serves it this way by habit.
 * **Key Constraints**:
   * The production Windows Service is hosted by **`C:\ClaudeCentral\tools\nssm\nssm.exe`**, a path *outside this repo*. Service config: `AppDirectory=C:\ai\dartslive-scorer`, `Application=C:\Program Files\nodejs\node.exe`, `AppParameters=server.js`. If `C:\ClaudeCentral` is ever cleaned up, that `tools\nssm` subfolder must be preserved (or the service migrated to a new NSSM install) or the service loses its host process.
   * `.env` holds a Home Assistant long-lived access token — never commit it; it's already gitignored.
 * **Do Not Touch**: `certs/` (TLS material, gitignored), `.env` (HA token, gitignored), `data/history.json` (live leaderboard state), `C:\ClaudeCentral\tools\nssm\` (external — hosts the live Windows service, outside this repo).

## 6. Security & Runtime Audit (2026-08-02)
- **Credential sweep (working tree)**: no credential-name literal hits found. `certs/cert.pem` and `certs/key.pem` (TLS material) confirmed gitignored — tracked: no, pushed: no, in-history-only: no.
- **Git history check**: `git log --all --oneline -- .env`, `-- certs/cert.pem`, `-- certs/key.pem` each returned no commits — none were ever tracked. Repo-wide sweep for added files matching `.env|secret|password|credential|\.pem` across all history found only `.env.example` (placeholder template, expected/safe).
- **Runtime status**: A `node` process (PID 15184) listens on ports 3180/3181, matching this project's documented port. Identified as Windows Service **`dartslive-scorer`** (DisplayName "Dartslive Scorer"), state RUNNING, hosted via NSSM (`C:\ClaudeCentral\tools\nssm\nssm.exe`) with `Application=C:\Program Files\nodejs\node.exe`, `AppParameters=server.js`, `AppDirectory=C:\ai\dartslive-scorer` — consistent with the NSSM config already documented in Section 4. Healthy, correctly correlated.
- **Gitignored-but-present directories**: `.env` (378 bytes, not tracked), `certs/` (2.9K, not tracked), `data/` (3.4K, leaderboard history), `node_modules/` (2.3M). No size or content concerns.
- **`C:\ClaudeCentral` cleanup confirmation (2026-08-02, follow-up)**: verified `C:\ClaudeCentral\` currently contains exactly two things — `dartslive-scorer\` (a full 4.4 MB old copy of this project, own `.git`, own `.env`, `node_modules/` — **superseded**, the live NSSM service's `AppDirectory` is confirmed `C:\ai\dartslive-scorer`, not this old copy) and `tools\` (`migrate-stage1.ps1`, `verify-persistence.ps1`, and `tools\nssm\` — **must be kept**, `nssm.exe` here is confirmed to be actively hosting the running `dartslive-scorer` Windows service right now, `nssm.exe status dartslive-scorer` returned `SERVICE_RUNNING`). Net: `C:\ClaudeCentral\dartslive-scorer\` is safe to remove once someone's satisfied nothing else references it (its own `.env` should be checked/rotated-if-needed before deletion, same as any other credential file, rather than assumed harmless because it's "just a duplicate"); `C:\ClaudeCentral\tools\nssm\` must NOT be removed — the live service depends on it.

## 7. Session Log (Mandatory Agent Updates)
*Format: [YYYY-MM-DD] [Agent Name/Model] - Summary of changes made*
 * [2026-08-02] [Setup-Agent] - Migrated legacy benchmark/context docs to consolidated AGENTS.md format.
 * [2026-08-20] [Claude Opus 5] - Added a live-state relay so the scoreboard can be mirrored off the BLE-connected device: `pushLive()` in `index.html` posts the current game (minus the undo snapshots) to `POST /api/live` at the end of `renderGame01()`/`renderCricket()`, and `showScreen('setup')` pushes `{active:false}`; `server.js` fans it out over SSE and now serves `overlay.html` on HTTP 3181. Verified by running a copy on ports 4180/4181 and driving x01, cutthroat cricket, won and idle states through the stream into a live browser. No test suite to run (still none).
 * [2026-08-20] [Claude Opus 5] - Reworked `overlay.html` from a lower-third into a full-height column that sits beside the camera rather than over it: thrown darts now use the real board's `.dart-box` / `.cricket-dart-chip` styling copied from `style.css` (TRIPLE/20/60 boxes, diamond dart chips, next-slot pulse, landing animation), the finished turn is held on screen labelled LAST TURN until the next dart lands, and a NOW THROWING banner pinned to the bottom flashes on turn change (gold WINNER banner on checkout). Verified at 480x1080 with 3-player x01 and 4-player Cricket. Also set `SaveProjectors=true` in `%APPDATA%\obs-studio\user.ini` (backup `user.ini.bak-preclaude`) so OBS restores the fullscreen projector on launch — there is no projector CLI flag, verified against the installed `obs64.exe`.
 * [2026-08-26] [Codex GPT-5] - Added a dedicated dartboard overlay relay: `server.js` now serves `dartboard-overlay.html` at `/overlay` on loopback-only HTTP `127.0.0.1:3181`, exposes `/overlay/ws` plus `/api/overlay/event|state`, and logs throw-to-WebSocket relay deltas. `index.html` now posts canonical throw events before scoring logic, keeps the overlay state through the remove-darts lockout, and emits clear/state syncs on turn/setup transitions. Verified on an isolated side-port copy (`4180/4181`) because this non-elevated shell could not restart the live `dartslive-scorer` Windows service; confirmed `state` on connect, canonical `throw`/`clear` messages, and a 22 ms relay delta via local Node client. No automated test suite exists.
 * [2026-08-02] [Audit-Agent] - Ran security/runtime audit: confirmed `.env`/certs never committed (working tree + full git history), correlated the NSSM-hosted `dartslive-scorer` service with the process on ports 3180/3181, reviewed gitignored dirs. No issues found; see Section 6.
 * [2026-08-26] [Claude Opus 5] - `overlay.html` (the 480x1080 OBS column): cricket/cutthroat
   throw chips now read on ONE line (`SINGLE 11`) instead of stacking word over number, at
   roughly double the old size (number 2.4rem -> 4.56rem, word 2.2rem -> 3.56rem at 480px wide).
   `.chip-text` became a baseline-aligned row and `.ckt-chip` is now a `container-type: size`
   query container, so the two font sizes are `min(<n>cqh, <n>cqw)` and track the chip instead of
   being fixed. The cqw term is the binding one and is set from measured Barlow Condensed metrics
   so the widest possible throw, DOUBLE BULL, still fits the line. Column grew 13rem -> 17rem and
   the dart diamond shrank 4.2rem -> 3.1rem (it was overflowing its chip and being clipped) to buy
   that width back. Added `min-height: 0` to `.ov-turn` so a tall marks table now squeezes the
   chips (whose text follows, being cqh-based) instead of the board spilling over the NOW THROWING
   banner - that spill was pre-existing at 8 players and is now gone. Also fixed a separate
   pre-existing bug in the x01 `.dart-box`: `BULL` rendered 9.28rem wide in a 7.66rem box and was
   clipped, so `renderDartBoxes()` now tags long numbers `.long-num` and drops them to 3.4rem.
   Verified by serving the real file with a fake SSE feed on port 4185 and measuring layout in a
   headless Chromium at the true 480x1080 source size - 2/4/8-player cricket, cutthroat, x01,
   worst-case DOUBLE BULL: one line, no clipping, no overflow, no console errors. Note that
   measuring `getBoundingClientRect()` on a chip lies while `.dart-landed` is on it - the
   `dart-pop` keyframe holds `scale(0.35)` when the page is not compositing; use `offsetWidth`.
   The pre-change state of `overlay.html` is commit `7c8dab5`, which finally put both overlays
   under version control (they had never been committed). Still no automated test suite.
 * [2026-08-26] [Claude Opus 5] - Config, not code: repointed both OBS browser sources in
   `%APPDATA%\obs-studio\basic\scenes\Untitled.json` to loopback (backup
   `Untitled.json.bak-preclaude`). "Browser" 480x1080 `http://192.168.1.199:3181/overlay.html` ->
   `http://127.0.0.1:3181/overlay.html`; "Browser 2" 1080x1080
   `file:///C:/Users/danfl/Downloads/overlay.html?ws=...` -> `http://127.0.0.1:3181/overlay?ws=...`.
   Reason: the running service is an OLDER `server.js` than the on-disk one - probing 3181 from
   another LAN machine returned 200 for `/overlay.html` but 301 to https:3180 for `/overlay` and
   `/dartboard-overlay.html`, and the on-disk build binds 3181 to `127.0.0.1` only. So the LAN URL
   would have died at the next restart, and `/overlay` does not exist until one happens. Loopback
   works against both builds (OBS runs on the same box). **Browser 2 stays blank until
   `Restart-Service dartslive-scorer` is run elevated on the kitchen PC** - that restart is also
   when the Codex session's untested server.js work goes live, so verify rather than assume.
   `Downloads\overlay.html` deliberately NOT deleted yet; it is the fallback until Browser 2 is
   confirmed. OBS must be closed when editing the scene JSON or it rewrites the file on exit -
   check the newest `%APPDATA%\obs-studio\logs\` file ends with `Number of memory leaks:`.
 * [2026-08-26] [Claude Opus 5] - FIX after a bad restart: once the service was restarted onto the
   current `server.js`, BOTH OBS browser sources rendered the dartboard. Cause: the dartboard work
   had folded the column scoreboard's long-standing URL into its own route list -
   `httpApp.get(['/overlay', '/overlay.html', '/dartboard-overlay.html'])` all sent
   `dartboard-overlay.html` - so `overlay.html` had NO url on 3181. Split into
   `/overlay.html` -> column scoreboard and `/overlay` + `/dartboard-overlay.html` -> dartboard;
   boot log prints both. **Requires a service restart to take effect.** Verified by running the real
   `server.js` on a spare port and checking each route's `<title>`.
   Two things worth knowing next time: `server.js` has MIXED line endings (original lines CRLF,
   agent-added lines LF), so whole-file text rewrites corrupt the diff - splice by line index. And
   `server.js` auto-generates a self-signed cert when `certs/` is missing, so it runs fine from a
   scratch copy for testing.
 * [2026-08-26] [Claude Opus 5] - Session close-out. Fixed live scoring (board header is 0xA1,
   not 0xA2 - every throw was being dropped silently); froze ble.js/scorer.js behind a pre-commit
   hook; added the first tests this repo has had (`npm test`: frame decode + overlay mapping, both
   driven by real captured frames). Wired index.html to drive the dartboard overlay via
   POST /api/overlay/event - the relay existed server-side but nothing ever called it, so
   OBS \"Browser 2\" sat connected and idle. Verified end to end on a spare port: throws render at
   distinct board positions, clear wipes them. Made the dartboard-overlay.html shim explicit
   (see 0.6). Both OBS sources and live scoring confirmed working by the user.
   Lesson worth keeping: static files are browser-cached, so land front-end changes TOGETHER -
   fixing ble.js, telling the user to reload, then adding index.html changes cost a second reload
   and a lot of the user's patience.
