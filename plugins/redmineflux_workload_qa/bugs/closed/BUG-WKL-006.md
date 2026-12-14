# Bug Report Template

- Bug ID: BUG-WKL-006
- Production Redmine Issue ID: #131702
- Title: `PATCH /api/workload/workloads/:id` (and therefore the MCP `workload_update` tool) changed a workload's
  dates/hours-per-day but never recalculated member capacity — stale figures persisted until someone manually
  ran recalculate, even though the HTML Edit form's equivalent path always recalculated correctly
- Redmine version: 6
- Plugin name: redmineflux_workload
- Plugin version: current (commit `2783aad`, branch `feature/plt-shared-entities`, `BUG-PW-309`)
- Environment: Disposable Docker stack `redmine-platform-fresh-test` (`http://localhost:3018`)
- Browser: Chromium (Playwright MCP)
- User role: Admin
- Date: 2026-12-14

## Steps to reproduce

1. Filed directly to production as #131702 with no local QA trail — no bug file or test-case reference existed
   in this repo before this retest. Backfilled per CLAUDE.md §5 after confirming the fix live.
2. Per the production issue's own description/root cause and "Please retest" checklist: change a workload's
   date range (or hours-per-day) via the MCP `workload_update` tool / the equivalent API call, then check
   member capacity immediately — without a manual recalculate step.

## Expected result

Available/Remaining hours and each member's capacity update immediately to reflect the new date range, exactly
as the HTML Edit form's save already did.

## Actual result (per production root cause)

- `RfWorkloadsController#update` (the HTML form's controller) always recalculated capacity after a schedule
  change.
- `Apis::WorkloadWorkloadsController#update` (used by the REST API and, through it, the MCP `workload_update`
  tool) updated the workload's own `start_date`/`end_date`/`working_hours_per_day` columns but never ran the
  recalculation — stale capacity numbers persisted until a separate manual `workload_recalculate` call.

## Fix (commit `2783aad`, `BUG-PW-309`)

- The recalculation logic was extracted into a shared `RfWorkload` model method —
  `schedule_changed?` / `recalculate_after_schedule_change!` — called by **both** controllers now:
  `Apis::WorkloadWorkloadsController#update` (confirmed at lines 74/78 of
  `apis/workload_workloads_controller.rb`: `recalculated = workload.schedule_changed?` then
  `workload.recalculate_after_schedule_change! if recalculated`, with the response also reporting
  `capacity_recalculated: recalculated`) and the HTML `RfWorkloadsController#update`.

## Evidence

### Retest screenshot

![Retest — capacity recalculated immediately after date-range change](../../screenshots/BUG-WKL-006/retest-2026-12-14-pass-capacity-recalculated.png)

## Duplicate check

- Duplicate found: No — no local bug file existed for this production issue prior to this retest.

## Retest (2026-12-14) — CONFIRMED FIXED

Confirmed commit `2783aad` is already in the running container's HEAD, and read the shared
`recalculate_after_schedule_change!`/`schedule_changed?` methods in `rf_workload.rb` plus their call sites in
both `rf_workloads_controller.rb` (HTML) and `apis/workload_workloads_controller.rb` (API/MCP path) directly
from the bind-mounted plugin source, confirming one shared code path serves both.

Per the user's explicit instruction to verify via the UI (not a raw API/fetch call), retested through the
actual Edit form on the workload's detail page (`/rf_teams/1/rf_workloads/1`):

1. Before: workload dated 12/14/2026 - 12/28/2026 — 160h Available, 32h Planned, 128h Remaining; each of the
   2 members showed 80h capacity (Bob: 32h planned / 48h free, Alice: 0h planned / 80h free).
2. Clicked **Edit** → changed **End Date** from `2026-12-28` to `2027-01-04` (one extra week) → **Update
   Workload**.
3. Immediately, with no manual recalculate click: "Workload was successfully updated" banner appeared, and the
   stat tiles updated in the same render — **224h Available** (was 160h), **192h Remaining** (was 128h), each
   member's capacity now **112h** (was 80h) — Bob: 32h planned / 80h free (was 48h free), Alice: 0h planned /
   112h free (was 80h free). Confirmed in DB: `rf_workloads.end_date` persisted as `2027-01-04`.

Since the API controller path shares the exact same `recalculate_after_schedule_change!` model method as the
HTML path just exercised (confirmed by source read, not just by UI behavior), this closes the specific gap
#131702 reported — the API/MCP `workload_update` path previously skipped this call entirely, regardless of
what the HTML form did; it is now wired into the same shared mechanism.

**Status: CONFIRMED FIXED.** Saving directly to `bugs/closed/` — this bug had no prior local open file,
retested and closed in the same session per explicit user approval.
