# Agent History: dartslive-scorer

This file is the project memory tier for historical session logs, deep dives, post-mortems, and edge-case fixes. It was extracted from the prior root AGENTS.md on 2026-09-19 so the root instruction file stays compact and immutable.

## Extracted Prior AGENTS.md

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

**Location**: `C:\AI-Hub\projects\dartslive-scorer` â€” machine-owned, belongs to `DESKTOP-1O08HKV`
(KITCHEN PC) only. See `.machine`; a pre-push hook blocks pushes from any other machine.
This is the directory the live Windows service actually runs from (verified 2026-09-16 against the
service's registered `AppDirectory`). Older notes in this file said `C:\AI-Hub\projects\dartslive-scorer`; that
path does not exist and never appears below any more.

## 1. Project Identity & Purpose
- **Core Stack**: Node.js, Express 4.18.2 (backend), vanilla HTML/CSS/JS + Web Bluetooth API (frontend)
- **Primary Objective**: Web-based darts scoring app for a DARTSLIVE Home dlb0003 dartboard, connecting via Web Bluetooth. Includes a small Express server for a shared, disk-persisted leaderboard across devices on the LAN, plus optional Home Assistant/WLED LED-ring integration tied to game state.
- **Entry Points**: `server.js` (`npm start` â€” Express app + static file serving), `blescanner.html` (standalone Phase 1 BLE discovery tool), `index.html` (main scoring app)

## 2. Architecture & Dependencies
- **Internal Modules**:
  - `server.js` â€” Express server, `/api/*` routes, serves leaderboard history and triggers HA scripts. Also relays live game state (`/api/live`, SSE at `/api/live/stream`, memory only) and serves `overlay.html` over plain HTTP on 3181, because OBS's embedded browser can't accept the self-signed cert on 3180
  - `overlay.html` â€” full-height column scoreboard for OBS (sized for ~1/4 of a 1920-wide screen, beside a camera feed); subscribes to the live SSE feed. Self-contained (no `style.css` dependency) but deliberately duplicates that file's palette, fonts and dart-box/cricket-chip styling, so **dart styling changes in `style.css` need mirroring here**
  - `scorer.js` â€” client-side game logic (01 and Cricket)
  - `ble.js` â€” Web Bluetooth driver + dart segment byte decoder (Nordic UART service `6e400001-...`, char `6e40fff6-...`)
  - `add-game.js` / `remove-player.js` â€” utility scripts
  - `data/` â€” `history.json`, persisted leaderboard state (gitignored)
  - `certs/` â€” `cert.pem` / `key.pem` (do not read/print contents â€” TLS material)
- **Key External APIs / Services**: Home Assistant REST API (optional â€” activates WLED presets on a dartboard LED ring via HA scripts); Web Bluetooth (browser-native, no server-side dependency)
- **Environment Variables Required**: `HA_BASE_URL`, `HA_TOKEN`, `HA_SCRIPT_GAME_ON`, `HA_SCRIPT_GAME_OFF`, `HA_SCRIPT_WINNER` (all optional â€” app runs fine with none set; see `.env.example`)

## 3. Build, Test, & Execution Commands

```bash
# Install dependencies
npm install

# Run local dev/test server
npm start
# Open http://localhost:3180 (or http://<lan-ip>:3180) in Chrome/Chromium

# Execute test suite â€” run this after ANY change (see Section 0.1)
npm test

# Alternate: run via Docker (builds image, mounts data/ and certs/)
docker compose up
```

## 4. Current State & Known Technical Debt
 * **Status**: Functional â€” runs as a persistent Windows service.
 * **Known Technical Debt / Bugs**:
   * [ ] Test coverage is thin but no longer absent â€” `npm test` runs `tests/ble-frame.test.js`,
     `tests/overlay-mapping.test.js` and `tests/leaderboard.test.js`. The frame decoder, the
     overlay ring mapping and leaderboard eligibility are covered; the overlay pages, the Express
     routes and the SSE/WebSocket relay are not.
   * [ ] The legacy static-file serving path (`python3 -m http.server`) silently drops the shared leaderboard and LED integration (no `/api/*` routes) â€” falls back to browser `localStorage` with no warning; can look like a data-loss bug if someone serves it this way by habit.
 * **Key Constraints**:
   * The production Windows Service is hosted by **`C:\AI-Hub\tools\nssm\nssm.exe`**, a path *outside this repo*. Service config: `AppDirectory=C:\AI-Hub\projects\dartslive-scorer`, `Application=C:\Program Files\nodejs\node.exe`, `AppParameters=server.js`. That `tools\nssm` folder must be preserved (or the service migrated to a new NSSM install) or the service loses its host process. **Verified 2026-09-16** from `Win32_Service.PathName` and the service's `Parameters` registry key. `C:\AI-Hub`, named as the NSSM host in older notes below, no longer exists â€” the whole install moved under `C:\AI-Hub`.
   * `.env` holds a Home Assistant long-lived access token â€” never commit it; it's already gitignored.
 * **Do Not Touch**: `certs/` (TLS material, gitignored), `.env` (HA token, gitignored), `data/history.json` (live leaderboard state), `C:\AI-Hub\tools\nssm\` (external â€” hosts the live Windows service, outside this repo).

## 6. Security & Runtime Audit (2026-08-02)

> **PATHS IN THIS SECTION ARE HISTORICAL â€” do not act on them.** The findings were accurate on
> 2026-08-02, but the install has since moved. `C:\AI-Hub\projects\dartslive-scorer` and `C:\AI-Hub`
> no longer exist. The live service now runs from `C:\AI-Hub\projects\dartslive-scorer`, hosted by
> `C:\AI-Hub\tools\nssm\nssm.exe` (re-verified 2026-09-16). The *conclusions* below â€” `.env` and
> `certs/` never tracked, no credentials in history â€” still stand; only the paths are stale.

- **Credential sweep (working tree)**: no credential-name literal hits found. `certs/cert.pem` and `certs/key.pem` (TLS material) confirmed gitignored â€” tracked: no, pushed: no, in-history-only: no.
- **Git history check**: `git log --all --oneline -- .env`, `-- certs/cert.pem`, `-- certs/key.pem` each returned no commits â€” none were ever tracked. Repo-wide sweep for added files matching `.env|secret|password|credential|\.pem` across all history found only `.env.example` (placeholder template, expected/safe).
- **Runtime status**: A `node` process (PID 15184) listens on ports 3180/3181, matching this project's documented port. Identified as Windows Service **`dartslive-scorer`** (DisplayName "Dartslive Scorer"), state RUNNING, hosted via NSSM (`C:\AI-Hub\tools\nssm\nssm.exe`) with `Application=C:\Program Files\nodejs\node.exe`, `AppParameters=server.js`, `AppDirectory=C:\AI-Hub\projects\dartslive-scorer` â€” consistent with the NSSM config already documented in Section 4. Healthy, correctly correlated.
- **Gitignored-but-present directories**: `.env` (378 bytes, not tracked), `certs/` (2.9K, not tracked), `data/` (3.4K, leaderboard history), `node_modules/` (2.3M). No size or content concerns.
- **`C:\AI-Hub` cleanup confirmation (2026-08-02, follow-up)**: verified `C:\AI-Hub\` currently contains exactly two things â€” `dartslive-scorer\` (a full 4.4 MB old copy of this project, own `.git`, own `.env`, `node_modules/` â€” **superseded**, the live NSSM service's `AppDirectory` is confirmed `C:\AI-Hub\projects\dartslive-scorer`, not this old copy) and `tools\` (`migrate-stage1.ps1`, `verify-persistence.ps1`, and `tools\nssm\` â€” **must be kept**, `nssm.exe` here is confirmed to be actively hosting the running `dartslive-scorer` Windows service right now, `nssm.exe status dartslive-scorer` returned `SERVICE_RUNNING`). Net: `C:\AI-Hub\projects\dartslive-scorer\` is safe to remove once someone's satisfied nothing else references it (its own `.env` should be checked/rotated-if-needed before deletion, same as any other credential file, rather than assumed harmless because it's "just a duplicate"); `C:\AI-Hub\tools\nssm\` must NOT be removed â€” the live service depends on it.

## 7. Session Log (Mandatory Agent Updates)
*Format: [YYYY-MM-DD] [Agent Name/Model] - Summary of changes made*
 * [2026-08-02] [Setup-Agent] - Migrated legacy benchmark/context docs to consolidated AGENTS.md format.
 * [2026-08-20] [Claude Opus 5] - Added a live-state relay so the scoreboard can be mirrored off the BLE-connected device: `pushLive()` in `index.html` posts the current game (minus the undo snapshots) to `POST /api/live` at the end of `renderGame01()`/`renderCricket()`, and `showScreen('setup')` pushes `{active:false}`; `server.js` fans it out over SSE and now serves `overlay.html` on HTTP 3181. Verified by running a copy on ports 4180/4181 and driving x01, cutthroat cricket, won and idle states through the stream into a live browser. No test suite to run (still none).
 * [2026-08-20] [Claude Opus 5] - Reworked `overlay.html` from a lower-third into a full-height column that sits beside the camera rather than over it: thrown darts now use the real board's `.dart-box` / `.cricket-dart-chip` styling copied from `style.css` (TRIPLE/20/60 boxes, diamond dart chips, next-slot pulse, landing animation), the finished turn is held on screen labelled LAST TURN until the next dart lands, and a NOW THROWING banner pinned to the bottom flashes on turn change (gold WINNER banner on checkout). Verified at 480x1080 with 3-player x01 and 4-player Cricket. Also set `SaveProjectors=true` in `%APPDATA%\obs-studio\user.ini` (backup `user.ini.bak-preclaude`) so OBS restores the fullscreen projector on launch â€” there is no projector CLI flag, verified against the installed `obs64.exe`.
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
 * [2026-08-28] [Claude Opus 5] - New `tools/` folder ONLY - zero webapp files touched. Auto-opens
   the OBS darts broadcast screen when a game starts. `tools/obs-autolaunch.ps1` polls
   `http://127.0.0.1:3181/api/live` (read-only) every 2s and fires on the active false->true edge;
   `tools/install-obs-autolaunch-task.ps1` registers it as the logon Scheduled Task
   "Dartslive OBS Autolaunch". The task MUST run with an interactive token as the logged-in user -
   the dartslive-scorer service is in session 0 and physically cannot show a GUI, so do not try to
   bolt this onto server.js. Log: `%LOCALAPPDATA%\dartslive-scorer\obs-autolaunch.log`.
   The actual finding: OBS has no projector CLI flag, but it DOES already restore the saved
   fullscreen Preview projector on launch (`SaveProjectors=true` + the `saved_projectors` entry in
   `basic\scenes\Untitled.json`) - it just restores it BEHIND the main OBS window, which reads as
   "the projector never opened". So the fix is z-order, not launching: minimise the main window and
   raise the projector. obs-websocket is a fallback for the one case that cannot be fixed that way
   (OBS left running with the projector closed by hand); it is a no-op unless "Enable WebSocket
   server" is ticked in OBS.
   Three traps worth keeping. (1) `SaveProjectors=true` saves whatever is open AT EXIT - close OBS
   with no projector open and the `saved_projectors` entry is wiped, silently disabling the whole
   launch path. Backups: `user.ini.bak-20260828-134614`, `Untitled.json.bak-20260828-134614`.
   (2) In PowerShell a logger that uses `Write-Output` becomes its caller's RETURN VALUE, so
   `if (Open-ProjectorViaWebSocket)` was always true and the message never surfaced - use
   `Write-Host`. (3) `SW_SHOW` does not un-minimise a window; check `IsIconic` and use `SW_RESTORE`.
   Also note the Claude desktop app's Bash tool runs in a UWP container, so files under
   `%LOCALAPPDATA%` read back as stale copy-on-write shadows - verify anything a Scheduled Task
   wrote by copying it out from a task, not by reading it directly.
   Verified: cold launch produces a 1920x1080 `Projector - Preview` window; raise flips z-order
   (main window minimised, projector front); a stub live feed flipping to `active:true` drove the
   whole path end to end; `npm test` still ALL PASS.
 * [2026-09-01] [Codex GPT-5] - Added Cricket leaderboard eligibility: players now require 10 recorded appearances and at least one game in the prior 90 days; appearances count whether or not the player won. Added persistent custom player names so manually entered names are available in the setup dropdown later, including names recovered from shared history. Added `npm test` coverage for eligibility, including a non-winning qualifier.
 * [2026-09-01] [Codex GPT-5] - Added concise leaderboard helper text explaining the eligibility rule and that the rating compares wins to expected wins, with 1.0x representing average performance.
 * [2026-09-01] [Codex GPT-5] - Reworded the leaderboard rating helper text in plain language and changed the setup screen's default game type from 501 to Cutthroat.
 * [2026-09-01] [Codex GPT-5] - Added the date beneath Lowest Rounds To Victory. All games tied at the lowest round count are included; shared records by different players identify each player with the date.
 * [2026-09-01] [Codex GPT-5] - Added a Win % column to the Cricket leaderboard, calculated as wins divided by games played. Ranking remains based on the field-size-adjusted rating.
 * [2026-09-06] [Claude Opus 5] - Config only, ZERO repo code touched: "OBS isn't showing the
   live feed" was the documented `saved_projectors` wipe (2026-08-28 trap 1), not a code fault.
   `%APPDATA%\obs-studio\basic\scenes\Untitled.json` had `"saved_projectors": []` while
   `SaveProjectors=true` - so OBS launched, loaded scene `Darts` and both browser sources fine,
   but no fullscreen projector window ever opened. Two launches tonight (20:03:58, 20:05:14) both
   exited clean with nothing on screen. Restored the single projector entry (monitor 0, type 2,
   1920x1080 geometry) from `Untitled.json.bak-20260828-134614` as a one-line splice; backup of
   the broken state is `Untitled.json.bak-20260906-projectorfix`. Note the scene JSON is LF-only,
   unlike `server.js`. Verified end to end via the production path
   `tools\obs-autolaunch.ps1 -ShowNow`: new OBS pid started 20:09:55, restored the projector,
   raised it, `MainWindowTitle` = "Projector - Preview". Server side was already healthy and was
   NOT changed - service running, 3181 loopback, `/overlay.html` -> `overlay.html` (column
   scoreboard) and `/overlay` -> `dartboard-overlay.html` (the 0.6 shim) both 200 and byte-identical
   to disk, `Browser 2` still on the `Downloads` file:// copy. The overlays render transparent while
   `/api/live` is `{"active":false}`, so a black projector before a game starts is correct, not a
   fault. `npm test` ALL PASS.
 * [2026-09-06] [Claude Opus 5] - Follow-up to the entry above; that one called the job done too
   early. The `saved_projectors` wipe recurred TWICE more in the same 15 minutes (OBS closed
   20:13:47 and 20:23:47, each time rewriting the entry to `[]`), so restoring it by hand is not a
   fix. Root cause is sharper than the 2026-08-28 note: it is not "closed with no projector open",
   it is that OBS serialises whatever is open AT EXIT, and dismissing the fullscreen projector to
   get back to the desktop before quitting - the natural gesture - is enough to kill it.
   Fix: `tools/obs-autolaunch.ps1` now self-heals. New `Restore-SavedProjector` splices the known
   fullscreen-Preview entry back in, called from `Show-Broadcast` ONLY on the "OBS not running"
   branch (a running OBS holds the collection in memory and would discard the write at exit). It
   acts only on an explicitly empty `"saved_projectors": []`, never on a populated or absent key,
   and validates the patched text parses as JSON before writing. Tested with a harness over the
   real function and real scene fixtures: entry-present is a byte-identical no-op, wiped restores
   with correct geometry/type/monitor and all sources+URLs intact, missing file warns instead of
   throwing. Scene JSON is LF-only.
   The user's actual question was the FEED, not the window. Chain verified end to end on this box:
   `POST /api/live` -> SSE `/api/live/stream` -> OBS "Browser" `http://127.0.0.1:3181/overlay.html`.
   Pushed a synthetic 501 state and the column rendered fully (scores, TRIPLE 20 / SINGLE 20,
   turn total, NOW THROWING), then reset to `{"active":false}`. So nothing is broken - it was idle:
   `service-out.log` has no throw since 2026-09-03 21:22:53. The column is transparent by design
   when `active:false`, which with the dartboard at x=691 leaves "nothing but a dartboard" on
   screen. Scene layout is fine (Browser 480x1080 @ x=0, Browser 2 1080x1080 @ x=691, no overlap).
   Trap worth keeping: the overlay's SSE handler is `try { render(...) } catch { /* ignore */ }`,
   so a malformed frame renders a SILENT blank board with no console error - my first test payload
   used `dart.label`/`dart.points` when the real shape is `dart.segment.label`/`dart.segment.score`,
   and it looked exactly like a broken overlay. Call `render()` by hand in the console to see the
   throw. Also: the `Darts` scene has NEVER contained a camera source - all three scene backups,
   including the pre-agent one, hold only the two browser sources, and no capture device is
   enumerated on this PC. And the scratchpad under `%LOCALAPPDATA%` really is unreliable from this
   shell (files written there vanish on read back); `$TEMP` works. `npm test` ALL PASS.
 * [2026-09-14] [Claude Opus 5] - Config only, ZERO repo files changed. "No feed in OBS" again.
   Root cause is the `saved_projectors` wipe AGAIN, but in the one shape the 2026-09-06 self-heal
   cannot cover: `Restore-SavedProjector` runs only on the "OBS not running" branch, and this time
   OBS was ALREADY RUNNING with `saved_projectors: []` and only its main window open. So nothing
   restored a projector at launch, and the watcher had no game-start edge to act on
   (`/api/live` was `{"active":false}`) - blank screen, everything else healthy.
   Fixed in 2s with the existing production path `tools\obs-autolaunch.ps1 -ShowNow`, which took
   the obs-websocket fallback (server_enabled=true, auth, port 4455) -> "Opened projector over
   obs-websocket" -> raised. Server side was untouched and was already fine: service Running,
   3180/3181 listening, `/overlay.html` byte-identical to `overlay.html` on disk, SSE serving.
   CORRECTION to what I first concluded this session: I read
   `%LOCALAPPDATA%\dartslive-scorer\obs-autolaunch.log`, saw no entry for 2026-09-12 (the night
   games were actually played - `service-out.log` has real throws at 23:52 with ~700ms relay
   deltas), and said the watcher was dead. That was WRONG. The 2026-08-28 note is exact: that path
   reads back as a stale UWP copy-on-write shadow from this shell, and `Copy-Item` from this shell
   does NOT escape it - it only ever showed entries THIS shell had written. Verified the watcher by
   OBSERVABLE BEHAVIOUR instead: closed the projector with WM_CLOSE, reset `/api/live` to false,
   fired a false->true edge, and the projector reopened and came to front in under 3 seconds. The
   watcher is alive and correct. Do not trust that log file from a Claude shell - test the effect.
   Two things left for next time. (1) The real remaining gap: nothing opens the projector when OBS
   is started WITHOUT a game running - the watcher only acts on the game-start edge, and a fresh
   launch cannot restore a projector while `saved_projectors` is `[]`. Since obs-websocket is
   enabled and proven reliable here, the obvious fix is to have the watcher ensure a projector once
   at startup when OBS is already running; not done, as it was not asked for. (2) Watcher processes
   ACCUMULATE - `Stop-ScheduledTask` left one powershell alive and `Start-ScheduledTask` added
   another, so 2-3 can poll at once. Harmless but check
   `Get-CimInstance Win32_Process` filtered on `*obs-autolaunch*` before concluding anything about
   watcher state. `npm test` ALL PASS.
 * [2026-09-16] [Claude Opus 5] - Two changes, both asked for. (1) The board DOES distinguish
   inner from outer singles (byte 1-20 vs 21-40) and we were throwing that away: `decodeSegmentByte`
   collapsed both to `zone:'single'`, so `pushOverlayThrow` sent ring `S` and the dartboard overlay
   drew EVERY single in the outer band - the inner single area is ~40% of all single area, so a
   large share of throws rendered on the wrong side of the treble ring, up to ~3/4 of the board
   radius from the truth. `ble.js` now returns an ADDITIVE `band: 'inner'|'outer'` on singles only;
   `zone`/`score`/`multiplier`/`label` are untouched, and `scorer.js` only ever tests `zone` for
   double/bull/dbull, so scoring cannot be affected by construction. `index.html` maps
   `band==='inner'` to ring `SI`, which the overlay already understood (BANDS.SI existed and was
   dead code - nothing had ever sent it). **NOT tested on the real board** - user explicitly chose
   to skip that; the outer-single byte range is documented (README/blescanner) but this repo has no
   captured frame in 0x15-0x28, so that half is documented-not-proven. Committing `ble.js` needs
   `ALLOW_SCORING_EDIT=1`.
   (2) `dartboard-overlay.real.html`: the simulated dart sprites are GONE. A hit now pulses the bed
   it landed in with a white overlay, and repeat hits on the same bed speed the pulse up
   (1150ms -> 700ms -> 420ms, clamped). Deleted ~140 lines: `dartSvg`/`dartGeometry`/`placement`/
   `rnd`/`shock`/`smoke`, the `#darts` layer and the dart/puff/shock CSS, plus the now-dead
   `jitter` and `smoke` URL params. Score pop kept (now centred on the bed); smoke and shockwave
   dropped by user choice.
   The one real design trap: a white FILL alone is nearly invisible on this board, because half the
   single beds are already near-white (`--bed-white` #c6ccd6). First render proved it. Fix is that
   the bed outline is held STEADY at `stroke-opacity .92` and only the fill breathes - the edge says
   which bed, the fill does the pulse - and the lit beds are also the record of where the turn's
   darts went, so they must never blink out. Also: the one-shot landing flash is tagged `.flash` and
   removed by `clearBoard`, because it outlives its own dart by 420ms and the app pushes a clear on
   turn change, which left a bright bed glowing on an otherwise cleared board.
   Verified without a browser toolchain (no Playwright here, and installing it on this box was not
   worth it): headless Chrome via `--dump-dom` with an assertion harness appended to a temp copy of
   the real file - 15 assertions, no runtime errors - plus `--screenshot` at the true 1080x1080
   source size with pulses frozen at both peak AND trough. Top tip: top-level `const`/`let` in a
   classic `<script>` land in the shared global lexical scope, so an appended second `<script>` can
   read `pulses`/`bedPath`/`bedCentre` directly and assert on internals. `npm test` ALL PASS.
   DEPLOYED: OBS "Browser 2" still loads `file:///C:/Users/danfl/Downloads/overlay.html` (the
   2026-08-26 repoint to the server route did NOT stick), so that copy was updated too - it was
   byte-identical to `dartboard-overlay.real.html` first, backup `overlay.html.bak-20260916-preclaude`.
   Refresh the OBS source to pick it up; no service restart needed. The 0.6 shim is untouched.
   DOC FIX (same session, after the user asked for it): this file described an install location
   that no longer exists. The whole thing has moved under `C:\AI-Hub` and nobody updated the docs.
   Corrected from live system state, not from guesswork - `Win32_Service.PathName` and the
   `HKLM:\SYSTEM\CurrentControlSet\Services\dartslive-scorer\Parameters` registry key:
     - Location line: `C:\AI-Hub\projects\dartslive-scorer` -> `C:\AI-Hub\projects\dartslive-scorer`
     - Section 4 NSSM host: `C:\AI-Hub\tools\nssm\nssm.exe` -> `C:\AI-Hub\tools\nssm\nssm.exe`
       (`C:\AI-Hub` does not exist any more - the 2026-08-02 "must NOT be removed" warning
       about it is now moot, and the nssm.exe that matters lives at the new path)
     - Section 3: "No automated test suite exists" -> `npm test` (untrue since 2026-08-26)
     - Section 4 tech debt: same, rewritten to say what IS and IS NOT covered
     - Section 6: left intact as a dated audit but banner-flagged, since its conclusions still hold
       and only its paths are stale
   Historical session-log entries were deliberately NOT rewritten - they were true when written.
 * [2026-09-16] [Claude Opus 5] - Follow-up to the entry above: the white pulse was hard to see on
   the board's near-white single beds. The bed fill now carries the scorer's VERDICT - green when
   the throw was worth something, grey when it was not. A colour that differs from the bed in HUE
   survives there; brightness alone does not, which is what the first version got wrong.
   Verdict rules, both derived from the scorer's OWN return value rather than re-deriving the rules
   in index.html (that would drift the moment scorer.js changed, and scorer.js is frozen):
     x01     - `overlayValue01`: green if the dart counted and scored; bust, miss and a dart
               thrown before double-in are all grey.
     cricket - `overlayValueCricket`: green if points were scored, OR if the player still needed
               that mark (marks < 3 before the dart). Grey for a non-cricket number, and grey for
               a number already closed by everyone. Cutthroat returns the same shape, so it is
               covered by the same function.
   `cricketMarksBefore()` must run BEFORE `throwDart()` - it mutates `player.marks`.
   STRUCTURAL CHANGE worth knowing: `pushOverlayThrow` moved from before the scoring branch to
   immediately after `throwDart()` in each branch. It has to be after, because only the scorer can
   say whether the throw was worth anything. This does NOT cost latency - `throwDart()` is
   synchronous and cheap, the push still happens before any rendering, and the wire relay (tens to
   hundreds of ms) dwarfs it. The 2026-08-26 "before the scoring branch so the visual lands
   immediately" comment was replaced, not ignored.
   TRAP, and it cost a rename: the overlay's `normalise()` has used `o.value` as an alias for the
   segment NUMBER since long before this. Calling the new flag `value` would have let a throw with
   no explicit segment parse its own verdict string as a segment number. It is `verdict` on the
   wire for that reason. There is now a test asserting a stray `o.value` cannot hijack the segment.
   Two tuning decisions, both forced by looking at real renders rather than reasoning about them:
   the pulse trough went from 0.25 to 0.45 of peak, because the fill now carries INFORMATION and
   information must not blink in and out; and the outline stays WHITE whatever the verdict, because
   half this board's beds are near-white and half near-black, so no single fill colour is
   guaranteed an edge against both. Grey is #767f8f, picked to sit roughly midway in contrast
   between the two bed colours rather than to look good on one of them.
   Verified: 14 headless-Chrome assertions on the real file (verdict colouring, sticky green,
   bogus-verdict rejection, the o.value collision, wire-shaped events, no-regression on the
   accelerating pulse) plus screenshots at 1080x1080 at BOTH pulse phases with green and grey each
   shown on a white bed AND a black bed. `npm test` ALL PASS - now 39 assertions, including the
   verdict truth tables for x01 and cricket. Demo mode (`?demo=1`) now emits random verdicts so the
   colours can be eyeballed without a board. Downloads copy updated for OBS "Browser 2"; refresh
   the source, no service restart.
 * [2026-09-16] [Claude Opus 5] - "Still white after refreshing." Cause: the verdict never left the
   server. `normaliseOverlayDart()` in `server.js` is a WHITELIST - it rebuilds each dart as
   `{segment, ring}` and drops everything else - so `verdict` was thrown away in the relay even
   though index.html sent it and the overlay understood it. **When adding a field to the overlay
   protocol you must touch THREE files, not two: index.html (send), server.js (relay), and the
   overlay (render).** I verified the first and third and assumed the middle one was a passthrough.
   Fixed by carrying a validated verdict through `normaliseOverlayDart`; a value that is not
   'scored'/'none' is dropped, so a malformed field leaves the bed neutral instead of propagating.
   SECOND BUG found while fixing the first, and it would have been much worse: `overlayWsFrame()`
   threw outright above 125 bytes. That was survivable only while a dart was two fields. A 3-dart
   `state` sync carrying verdicts measures 164 bytes, so the state broadcast - the message every
   overlay gets ON CONNECT - would have started throwing the moment the relay fix landed, taking
   the dartboard overlay down on every reconnect. The frame writer now does the standard
   126/16-bit-big-endian extended length and only throws past 65535. Worth knowing: the old limit
   left about 16 bytes of headroom, so this was already close to the edge before today.
   REQUIRES `Restart-Service dartslive-scorer` - this is server-side. Section 0.4 diligence done
   before saying so: the only uncommitted change going live is this one (server.js was otherwise
   clean at HEAD), and the real file was run on 4180/4181 where both overlay routes still resolve -
   `/overlay.html` -> column scoreboard, `/overlay` -> still the 0.6 shim, unchanged.
   TRAP that cost a failed patch, and it contradicts what this file says: `server.js` really does
   have MIXED line endings, but **`grep -c $'\r$'` in Git Bash reports every line as CRLF anyway**,
   because the tools do text-mode translation. So does `sed`, and `cat -A` shows no `^M`. The only
   thing here that tells the truth about line endings is Python with `newline=''`, or `od -c`. The
   overlay-relay block is LF; the rest of the file is CRLF. Splice with Python and the diff stays
   at 27 insertions / 5 deletions instead of rewriting all 306 lines.
   Verified: 9 assertions against the REAL server.js on a spare port - verdict survives the relay,
   a bogus verdict is dropped, the 164-byte state frame is delivered intact and parses, both
   overlay routes unchanged. Scratch server stopped afterwards; live service never touched.
   `npm test` ALL PASS.
 * [2026-09-16] [Claude Opus 5] - Carried the green/grey verdict through to the CHIP TEXT on both
   the scorer (`style.css` + `index.html`) and the OBS column scoreboard (`overlay.html`), so the
   dartboard, the scoreboard and the app all say the same thing about the same dart. Two new
   classes, `.scored-dart` (var(--green)) and `.dead-dart` (var(--muted)), applied on top of the
   existing `.filled`. Used each surface's OWN palette rather than the dartboard's hex values -
   both already define --green and --muted. Bust stays red and win stays gold: they are louder,
   rarer signals and would have been lost. Cricket's existing `.scored` class (points scored, green
   border + glow) is untouched, which gives a nice gradation - points get the full treatment, a
   mark you merely needed gets green text only.
   The interesting part is where the verdict comes from. x01 can be derived at render time
   (`counted && segment.score > 0`), but cricket CANNOT: "a mark the player still needed" depends on
   marks BEFORE the dart, and by render time the marks have already moved. So `tagDartVerdict()`
   stashes the verdict onto the dart record right after `throwDart()`. It has to look in two places
   - the scorer pushes the dart into `currentTurn` and then may immediately roll that turn into
   `history` if it was the third - so it tags `currentTurn.darts` if non-empty, else `history[0]`.
   This rides to the column overlay for free, because `pushLive()` ships `g.state` wholesale.
   `dartVerdictClass()` prefers the stashed verdict and falls back to what the dart record alone can
   prove, so games restored from localStorage that predate this still colour sensibly.
   The rule is DUPLICATED by necessity (`dartVerdictClass` in index.html, `verdictCls` in
   overlay.html - Section 2's standing hazard), so `npm test` now extracts BOTH and asserts they
   agree on a six-case matrix. That is the only real defence against the two drifting.
   TRAP, and it burned two failed patches: the Bash tool's heredocs HALVE BACKSLASHES even with a
   quoted delimiter (`<<'PY'`), so a Python patch script containing regex escapes or `\n` literals
   arrives corrupted - `'\nALL PASS'` became a real newline and the anchor silently stopped
   matching. Write such fragments with the Write tool and have Python read them from disk instead.
   Related: `index.html` is now MIXED CRLF/LF like server.js, because Edit-tool insertions land as
   LF among original CRLF lines. Match with a regex joined on `\r?\n` and re-emit using whichever
   ending the match actually used, or the replace silently finds nothing.
   NO RESTART NEEDED for this one - index.html, style.css and overlay.html are all static files
   served from disk, so an OBS source refresh plus Ctrl+Shift+R on the scorer is enough. (The
   server.js verdict-relay fix from the entry above DOES still need one.)
   Verified: `npm test` 45 assertions ALL PASS; the real `overlay.html` render()ed headlessly with
   an /api/live-shaped payload for BOTH cricket and x01, screenshotted at the true 480x1080, and
   diffed against the same payload rendered by HEAD's overlay.html to prove zero layout change;
   and the REAL index.html driven end to end in headless Chrome - construct GameCricket, throw S7
   then T20, screenshot - showing SINGLE 7 muted and TRIPLE 20 green with no console errors.
   Two harness notes for next time: the overlay dispatches on `data.type === 'Game01'` (the value
   `toJSON()` emits), not 'x01' - get that wrong and you get the documented SILENT BLANK render;
   and `startGame()` reads player names out of the setup-screen DOM, so a harness must build
   `new GameCricket({players})` directly and run after `load`, or the app's own init re-shows setup.
 * [2026-09-19] [Codex GPT-5] - Prepended the shared hub instruction imports and AGENTS.md link to `CLAUDE.md`. No application code, scoring path, overlay, runtime state, or service configuration changed. `npm test` passed all frame, overlay-mapping, and leaderboard tests.
 * [2026-09-22] [Claude Sonnet 5] - "OBS overlay isn't working" again. Two separate faults, not one:
   (1) the `Dartslive OBS Autolaunch` scheduled task was registered ("Ready") but had 0 watcher
   processes actually running, so nothing was polling `/api/live` for the game-start edge at all -
   restarted it (`Start-ScheduledTask`), confirmed a live watcher process afterward. (2) Closed the
   standing gap flagged but left undone on 2026-09-14: the watcher only ever fixed a missing
   projector on the game-start edge or mid-game re-assert, never when the watcher itself (re)starts
   while OBS is already running and idle with `saved_projectors` wiped - exactly the state found this
   session (OBS running, `saved_projectors` count 0). `tools/obs-autolaunch.ps1` now runs one
   `Show-Broadcast` check immediately after the watch loop starts if OBS is already running with no
   projector window, reusing the same `Get-ObsProcess`/`Get-ObsWindows`/`Show-Broadcast` path the
   mid-game re-assert already relies on - no new mechanism, no risk to the "never resurrect an OBS
   closed on purpose" invariant (it still only acts when OBS is *already* running).
   Verified end to end: `-ShowNow` on the patched script cold-launched OBS, restored the wiped
   `saved_projectors` entry, and a direct Win32 `EnumWindows` title check (not the log file - see the
   2026-09-14 entry on why that file lies from this shell) confirmed "Projector - Preview" actually
   on screen. Zero application code touched - `tools/` only, no `npm test` run (nothing JS changed).
   Scope note: OBS was running with pid 7236 at the start of this session and gone by the time of the
   restart-and-verify step a few minutes later, with no action here that should have closed it
   (`Stop-Process` only ever targeted stray `obs-autolaunch.ps1` watcher processes by command line,
   never `obs64.exe`). Flagging in case the user closed it themselves and does not remember, since
   nothing else on this box should have.


## 2026-09-24 Claude: home screen widened, J Bone merged
- Setup screen moved to a 3-column grid (max 1840px); lowest rounds moved out of #cricket-leaderboard into .setup-records-panel; game types stack vertically. Verified at 1920x1080, no overflow; npm test pass.
- data/history.json: the one "J Bone" game renamed to "J-Bone" (backup .bak-20260924-jbone).

## 2026-09-24 Claude: scoring screen contrast, callouts, MPR; OBS layout
- index.html/style.css: inactive columns 0.38->0.72 opacity, active column tint + rails, SVG marks with pop, closed rows struck through; hit callout per dart (replaces cricket point toasts); MPR row; state.mprStats lives on game state so undo rolls it back. scorer.js untouched.
- dartboard-overlay.html #env stretches to page width; OBS board source widened to 1440 at x=480, clock 400x150 lower right via websocket.

## 2026-10-10 AionUi Team (Claude lead, Codex build, Claude QA): player-name dropdown cleanup
- Root cause: the manual-name text input in index.html's setup screen called `rememberCustomPlayerName()` on every `input` keystroke, so every partial fragment typed (e.g. "J", "J B", "J Bo") got permanently saved to `localStorage['dartslive-custom-players']` alongside the finished name - this is what produced the stray "J Bone" fragment noted in STATUS.md.
- Fix (index.html only, no ble.js/scorer.js/server.js/history.json touched): persistence moved from `input` to `blur`; `getCustomPlayerNames()` now self-prunes on load via `cleanCustomPlayerNames()`, which drops a short entry only when every intermediate-length prefix up to a longer stored entry is also present (true keystroke-chain evidence) - first pass used any-prefix-match and QA (correctly) caught that it would silently delete distinct real short names (e.g. "Al"/"Albie2", "Jo"/"Joanne") on every load; tightened to the chain check before shipping. Dropdown options (`renderPlayerInputs`) are now alphabetized case-insensitively via `localeCompare(..., {sensitivity:'base'})`, with "Manual Entry" always appended last.
- Verified: `npm test` pass; spare-port copy served correct overlay titles (`/overlay.html`->Dartslive Overlay, `/overlay` and `/dartboard-overlay.html`->Dartboard Live Overlay); inline `<script>` block syntax-checked via extracted `node --check`; live service re-checked post-change on 3180/3181 without a restart (server.js unchanged, static file only).
- overlay.html: MPR under each name (from state.mprStats) and #hit callout driven by live `lastHit` id; first frame after load never animates.

## 2026-10-22 Claude: scene.html (whole OBS scene in a browser / HA dashboard)
- New `scene.html`: the OBS `Darts` scene as one page - iframes of overlay.html (480x1080 @0,0), dartboard-overlay.html (1440x1080 @480,0) and clock.html (400x150 @1510,925) on a 1920x1080 stage scaled to fit the window. All URLs relative.
- server.js: `GET /api/overlay/stream` (SSE twin of the /overlay/ws WebSocket, mounted on both ports; overlayBroadcast now writes to both) because the HTTPS port has no WS upgrade handler. `/scene.html` route added on 3181 (3180 serves it via express.static).
- Verified on spare-port copy (3190/3191): route titles correct, test darts landed on the board via SSE, x01 column rendered; `npm test` pass; service restarted (no game live) and live routes re-checked.
- HA (config, not code): new storage dashboard `darts-view` - kiosk_mode hide_header/sidebar, panel view `darts`, custom:button-card wrapping an iframe card (https://192.168.1.199:3180/scene.html, aspect_ratio 56.25%) with a floating home button navigating to /lovelace-tvs/tv. `lovelace-tvs` views[0].sections[4].cards[0].cards[3] ("Darts View") tap_action changed from perform-action button.press `button.kitchen_kitchen_beelink_obsbroadcast` to navigate `/darts-view/darts` (restore that to revert). Built-in test browser blocks the cross-site iframe (ERR_BLOCKED_BY_CLIENT), so the iframe content was verified standalone only; dashboard layout + 1280x720 iframe sizing verified.
- Same day: user dropped OBS. server.js HTTP 3181 bind 127.0.0.1 -> 0.0.0.0 (comment + startup log updated), Windows firewall inbound rule "Port 3181 LAN" (TCP 3181, Private) added, darts-view iframe repointed to http://192.168.1.199:3181/scene.html. Spare-port copy verified over the LAN IP (titles, SSE stream, test dart, /index.html still 301 -> https); service restarted (no game live), live 3181 listening on 0.0.0.0 with correct titles.

## 2026-11-06 Codex: Baseball game
- Added separate baseball.js scoring engine and baseball-ui.js controller; index.html selects, starts, restores and rematches Baseball without modifying ble.js/scorer.js. Nine innings, three darts, matching singles/doubles/triples score 1/2/3 runs, other hits score zero; all contenders finish an inning before a winner is selected. Tied leaders alone continue at targets 10..20 then repeat 1..20; solo completes after inning nine. Rules reference: https://www.darting.com/Darts-Rules/Baseball/ (numbered extra-inning wrap is an explicit app house rule).
- Inning-by-inning scoreboard, total runs, current target/thrower, manual/Miss, End Turn, undo and localStorage save/resume. Existing BLE debounce and removal lockout apply. Baseball broadcasts live runs and dart verdicts; overlay.html renders Baseball and dartboard-overlay.html labels its inning. Spectator renderer stays inline so HTTP 3181 does not redirect a new script asset to the self-signed HTTPS port. No Cricket leaderboard writes, server changes or service restart.
- Validation: npm test (existing BLE/mapping/leaderboard plus Baseball rules/integration), JS syntax and diff whitespace checks pass; isolated port 3192 browser verified selection, manual triple = 3 runs, undo and compact layout without page overflow. Physical BLE play remains unverified. Existing overlay.html Cricket CSS changes were preserved and excluded from commit.

## 2026-11-06 Codex: landing leaderboard periods
- index.html/style.css: accessible 30/60/90-day and All time tabs, default 60 on every page load. Rolling timestamp filter feeds all leaderboard aggregates and Last 5; 10-game minimum applies within selected period. All time preserves the existing active-within-90-days eligibility rule. Separate lowest-round/MPR records and app.lowestRounds remain all time so record-chance behavior is unchanged.
- tests/leaderboard.test.js covers periods, boundary inclusion/future exclusion, period eligibility, aggregate math and default selection. npm test, inline script syntax and whitespace checks pass. Live browser at https://localhost:3180 verified all four periods with differing totals, End-key selection, default after reload, and layouts at 1280x720 and 390x844. Design detector flags incumbent global styles; no unrelated restyling. No service restart, server/scoring engine/history changes; existing overlay.html modifications excluded.

## 2026-11-06 Codex: first-tab rating history graph
- index.html/style.css: History is first and default tab; inline SVG plots daily rolling 60-day rating snapshots over the last 60 days, using existing wins/expected-wins formula, roster colors, 1.0x reference, date/rating axes, hover titles and latest-value legend. Existing period table tabs and all-time record panels remain. Historical eligibility uses snapshot time; lines have gaps below ten games and resume when eligible. Pre-chart games contribute to the initial rolling windows. No new dependencies or external chart assets.
- tests/leaderboard.test.js verifies daily range, earlier history, historical eligibility, gaps, empty/under-ten/future data, graph-table equality and new default. npm test, inline syntax and whitespace checks pass. Live browser verifies graph, 60-day table, Home-key switch and History on reload; desktop 1280x720/mobile 390x844 screenshots inspected. Design detector reports incumbent style findings; scope preserves visual system. No service restart, protected scoring files or live data changes; existing overlay.html work excluded.

## 2026-11-13 — Darts win clip loudness

The live Home Assistant winner script sends clip ID bestaround to the Kitchen PC BarCelly mpv sidecar; playback logs confirm that path. Replaced the allowlisted local bestaround.ogg in place after measuring the original (-14.11 LUFS integrated, -3.41 dBTP). The replacement measures -10.02 LUFS and -1.58 dBTP, and retains the 16.99-second duration, stereo layout, and 44.1 kHz sample rate. Verified the installed file and original backup by hash. Rollback: restore C:\ProgramData\BarCelly\backups\bestaround-before-loudness-20261113.ogg to C:\ProgramData\BarCelly\clips\bestaround.ogg. No restart needed; the sidecar loads the file each play. Room playback was not triggered.

## 2026-12-13 Codex: league-history video script

- Added docs/league-history-video-script.md: seven scenes totaling 60 seconds, 110-word voiceover, chart direction, full recorded-player closing grid, verified record dates, and optional supported stories. Source: read-only 172-game archive through December 12, 2026; display-only Carl/carl identity assumption disclosed.
- Verified timeline continuity, win totals, nine-round ties, 3.22 MPR maximum, measurement coverage and roster inclusion against the saved history. History hash unchanged; no scoring/runtime changes or restart.

## 2026-12-13 Codex: correct video start date

- Owner confirmed league play started May 2026. Updated the video script to exclude the two 2025 results: 170 included games, Tobby 54 wins, 18 display identities; first included game is Jack vs Boo Piece on May 22, 2026. Removed the false year-long gap and Maddox, whose only saved appearances are excluded.
- Protected data/history.json remains unchanged pending owner decision to remove or redate the two entries. Rechecked timing, counts, records, roster and raw snapshot hash.

## 2026-12-15 - Chalk Cricket layout (Claude)
- Boardside: updateCricketGrid() renders one row per player; type scales by container units, --rows (player count) and --fit (name length). Side panel cut from 40% to 21%, control buttons enlarged.
- Scene: scene.html loads overlay.html?scene=1. For Cricket the overlay adds html.wide and posts {type:'layout', wide} to the scene, which resizes the column, board and clock frames. Without scene=1 the 480x1080 column is unchanged.
- cricketLeader() and the chalk strokes are duplicated in index.html and overlay.html; keep them in step.
- Verified in headless Chrome against an isolated mock server: 4 and 8 players, 1920x1080 and 1366x768, undo, hit callout, record banner, win, and revert to the old layout for 01.
