# Bug Report Template

- Bug ID: BUG-BGA-002
- Production Redmine Issue ID: #133923 (reported 2026-12-18, assigned Prashant Chaurasia; linked to production testcase #133928 / TC-BGA-172 in Run #757, suite "Budget Versions" #593; retested and closed 2026-12-21, production status Done, done_ratio 100%, testcase result updated to Passed)
- Title: Budget Versions page shows "—" (not "0") for a version whose budget was explicitly reduced to zero, identical to a version that was never budgeted
- Redmine version: Redmine 6.0-bookworm (Docker)
- Plugin name: Redmineflux Budget and Audit
- Plugin version: local checkout commit `5e714a5`
- Environment: `C:\budget-audit-redmine`, localhost:3020
- Browser: Chromium (Playwright)
- User role: Admin (manage_approved_hours)
- Date: 2026-12-18

## Steps to reproduce

1. Project → Budget → Versions. Pick any shared version with no budget yet.
2. Set its "New budget (h)" to 8 with a comment ("Initial budget"), Save. Confirm the Approved (h) column now
   shows "8".
3. Return to Budget → Versions. Set the same version's "New budget (h)" to 0 with a comment ("Sprint
   cancelled"), Save.

## Expected result

- The Approved (h) column shows "0" — a version that was explicitly and deliberately zeroed out should be
  visually distinguishable from one that has never had a budget set at all.

## Actual result

- The Approved (h) column shows "—", exactly the same placeholder used for a version with no budget history at
  all. The History table on the same page correctly shows the ledger entry "8 → 0 — Sprint cancelled",
  confirming the zero was genuinely saved (not a data-loss bug) — this is purely a display/rendering issue on
  the summary table, which appears to treat "current approved hours == 0" as equivalent to "no budget row
  exists yet" rather than distinguishing the two states.
- Impact: a project manager cannot tell from the Versions table alone whether a version was deliberately
  defunded (reduced to 0, as a real decision) or simply never budgeted in the first place — they would have to
  check the History table every time to be sure.

## Evidence

### Screenshot

![Bug evidence](../../screenshots/BUG-BGA-002/zero-budget-shows-dash.png)

### Retest screenshot

![Retest result](../../screenshots/BUG-BGA-002/retest-2026-12-21-pass.png)

### Console / log

- No console errors — purely a view-template rendering choice (`BudgetAndAudit::VersionSummary`'s "—" display
  condition does not distinguish `0.0` from "never set", both read as `current_hours` returning `0.0`).
- Caught by `automation/tests/BUDGET_AUDIT_VERSION_BUDGETS.spec.ts`, TC-BGA-172.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): —

## Retest

- **Date:** 2026-12-21
- **Status:** FIXED
- Production issue `#133923` was found in status **In QA** (dev updated it, not yet synced to Done).
- Dev fix pulled: plugin commit `ba72f8e` ("Budget & Audit: Versions page shows 0 for a version reduced to zero
  (Flux #133923)") — fast-forwarded cleanly from `5e714a5`, a single scoped commit (`version_summary.rb`,
  `budget_versions/index.html.erb`, plus a new functional test). Root cause confirmed from the diff: the row's
  `budgeted` flag now tracks whether an `ApprovedHour`/`VersionBudget` entry exists at all
  (`approved_by_version.key?(version.id)`), instead of `approved.positive?` — so an explicitly-zeroed version is
  now distinguished from a never-budgeted one.
- Redmine container restarted to load the pulled code.
- `TC-BGA-172`'s spec assertion updated from the (deliberately-red) buggy expectation `toBe('—')` to the correct
  `toBe('0')`, per CLAUDE.md §13's fix-loop convention.
- Full `BUDGET_AUDIT_VERSION_BUDGETS.spec.ts` suite (18 tests, TC-BGA-170–181) run three times: 18/18, 17/18
  (one transient load-contention timeout on TC-BGA-172, confirmed passing cleanly in isolation — not a
  regression, consistent with this shared environment's known flakiness pattern, see `BUDGET_AUDIT_MEMORY.md`),
  18/18 — two consecutive clean 18/18 runs achieved.
- Live UI retest via Playwright MCP: created a fresh version, set budget to 8h ("Initial budget") — Approved
  showed 8; set budget to 0h ("Sprint cancelled") — **Approved now shows "0"**, not "—", confirmed via
  screenshot (`screenshots/BUG-BGA-002/retest-2026-12-21-pass.png`).
- Production sync completed 2026-12-21: issue #133923 status In QA → Done, done_ratio → 100%; production testcase result #133928 (TC-BGA-172, Run #757) updated to Passed.
