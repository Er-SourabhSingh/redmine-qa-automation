# Bug Report Template

- Bug ID: BUG-WKL-005
- Production Redmine Issue ID: #131704
- Title: Reassigning a Gantt-planned issue keeps its planned hours on the old assignee's row, and the Gantt
  client refused every cross-row drag unconditionally, instead of letting the server decide
- Redmine version: 6
- Plugin name: redmineflux_workload
- Plugin version: current (commit `2783aad`, branch `feature/plt-shared-entities`)
- Environment: Disposable Docker stack `redmine-platform-fresh-test` (`http://localhost:3018`)
- Browser: Chromium (Playwright MCP)
- User role: Admin (fixture setup); issues assigned to `alice.qa` / `bob.qa`
- Date: 2026-12-14

## Steps to reproduce

1. Filed directly to production as #131704 with no local QA trail — no bug file or test-case reference existed
   in this repo before this retest. Backfilled per CLAUDE.md §5 after confirming the fix live.
2. Per the production issue's own description/root cause and "Please retest" checklist:
   a. Create a workload with two team members, each with an issue planned on their own Gantt row.
   b. In Redmine, reassign one issue to the other member (who already has planned work).
   c. On the Gantt, move that issue's bar onto the new assignee's row.
   d. Separately, attempt to place an issue on a member who is **not** its actual Redmine assignee.

## Expected result

- (b)/(c): The hours move with the issue — the new assignee's row shows the reassigned issue with its planned
  hours, and the old assignee's row no longer shows it. A row that already had other work must not block the
  move.
- (d): The server refuses the placement with a clear message naming the issue's real assignee.

## Actual result (per production root cause)

- `RfWorkloadsController#reorder_allocation` updated an allocation's `workload_user_id` and `position` in two
  separate saves. Moving a bar onto any member who already had work failed with `"Position must be unique per
  user"`, because the row-change save landed on a position the target row already used.
- `gantt_optimized.js` additionally blocked every cross-row drag unconditionally on the client, before the
  request ever reached the server — so even once the server-side bug was fixed, nothing could reach it through
  the UI.

## Fix (commit `2783aad`, `BUG-PW-501`)

- `reorder_allocation` now combines the row and position change into one `update!` call:
  `allocation.update!(workload_user_id: target_workload_user.id, position: max_target_position + 1)` — the two
  values are written atomically, so the uniqueness constraint is never transiently violated.
- A guard was added: an issue may only be placed in its actual Redmine assignee's workload row; otherwise the
  server returns `"This issue is assigned to #{name}. It can only be placed in the assignee's workload."`
- `gantt_optimized.js` no longer blocks cross-row drops client-side — every drop is forwarded to the server,
  which now correctly accepts or rejects it, with the server's message surfaced to the user.

## Evidence

### Retest screenshot

![Retest — cross-row allocation move succeeded](../../screenshots/BUG-WKL-005/retest-2026-12-14-pass-cross-row-move.png)

## Duplicate check

- Duplicate found: No — no local bug file existed for this production issue prior to this retest.

## Retest (2026-12-14) — CONFIRMED FIXED

Confirmed commit `2783aad` is already in the running container's HEAD (`git merge-base --is-ancestor 2783aad
HEAD` → "2783aad IS in HEAD") before retesting, and read the fixed `reorder_allocation` code and
`gantt_optimized.js` comment directly from the bind-mounted plugin source.

**Fixture built live** (no existing Workload fixture on this environment):
- Workload "QA Retest Workload 131702-131704", Team "QA Platform CRUD Team", dates 2026-12-14 to 2026-12-28.
- Issue #1 ("...Issue A (Alice)", 16h estimate) assigned to Alice QA, Issue #2 ("...Issue B (Bob)", 16h estimate)
  assigned to Bob QA — both added to the workload (Alice: 16h planned / Bob: 16h planned, each on their own row).

**Retested** (drag-and-drop on the canvas-based Gantt is fragile in Playwright, so the server endpoint
`PATCH /rf_teams/1/rf_workloads/1/reorder_allocation/:allocation_id` was called directly via the admin browser
session — this validates exactly what the client-side fix now allows through):

1. Reassigned issue #1 in Redmine from Alice QA to Bob QA (who already had allocation #2, position 1).
2. Called `reorder_allocation` to move allocation #1 onto Bob's row (`target_user_id: 6`) — **succeeded**
   (`200 OK`, `"Allocation reordered successfully"`). DB confirmed both allocations now have
   `workload_user_id=2` (Bob) with unique positions 1 and 2 — no `"Position must be unique per user"` error.
3. Attempted to move allocation #1 back onto Alice's row (`target_user_id: 5`), who is no longer issue #1's
   assignee — **correctly refused** (`422`, `{"error":"This issue is assigned to Bob QA. It can only be placed
   in the assignee's workload."}`).

**Status: CONFIRMED FIXED.** Saving directly to `bugs/closed/` — this bug had no prior local open file,
retested and closed in the same session per explicit user approval.
