# Team Mode (AionUi): dartslive-scorer
Applies when this project runs as an AionUi Team. Hub rules, project `AGENTS.md` and Critical Invariants still apply; where this file grants autonomy it overrides "needs approval" wording elsewhere only for the items listed under Autonomy.

## Roles
- Leader: Claude Code. Owns the plan, the `STATUS.md` claim, task breakdown, and final approve/reject. Writes no implementation changes.
- Implementer: Codex. Executes the approved plan exactly; no scope additions or opportunistic refactors. Ships and commits only after Leader approval.
- QA: a second Claude Code teammate (own session). Gets only the plan, the diff and the acceptance criteria. Verifies from the diff and live state; never edits implementation files. Reports PASS/FAIL to the Leader with evidence (command output, file:line).

## Workflow (every task)
1. Plan (Leader): goal, files to touch, acceptance criteria, verification steps, rollback path. Claim `In Progress` in `docs/agent/STATUS.md`.
2. Build (Implementer): minimal diff in the repo; report changed files and command output.
3. Review (Leader): diff vs plan, hub rules, and Critical Invariants. Reject with specific fixes, or approve for QA.
4. QA (QA teammate): `npm test` passes; `node --check` on changed `.js`; start a copy of the server on a spare port (not 3180/3181) and confirm `/overlay.html` serves the column scoreboard while `/overlay` and `/dartboard-overlay.html` serve the dartboard route; leaderboard/API changes checked against a copy of `data/history.json`, never the live file.
5. Ship (Implementer, after Leader approval): copy `data/history.json` to a timestamped backup -> apply -> `Restart-Service dartslive-scorer` only if `server.js` changed -> confirm `https://localhost:3180` and the overlay routes respond with the right titles -> record the backup name in `STATUS.md`.
6. Close (Leader): rewrite `STATUS.md`, add to `HISTORY.md`, commit only the files this task touched (never sweep in unrelated uncommitted work).
- Max 2 fail loops per task (Review or QA), then stop and report the blocker.
- On a failed ship: restore from the backup taken in step 5, verify, then report. Do not improvise fixes on live.

## Autonomy (full-auto; the user does not review individual changes)
- Run the whole workflow end to end without asking; send the user a summary when the task closes.
- Out-of-scope findings go to `STATUS.md` Backlog, not the current change. A step that cannot be verified is not shipped; record it as a Blocker and move on.
- Only stop for the user before: any edit to `ble.js` or `scorer.js` (live scoring path); any write to live `data/history.json` other than the app itself; changes to `.env`, `certs/`, or `C:\AI-Hub\tools\nssm\` / the service definition; deletions of files or leaderboard data; changes to items in `C:\AI-Hub\SERVICES.md`. Never simplify the decoder away from header `0xA1`.
