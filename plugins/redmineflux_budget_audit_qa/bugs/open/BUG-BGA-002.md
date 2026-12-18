# Bug Report Template

- Bug ID: BUG-BGA-002
- Production Redmine Issue ID: #133923 (reported 2026-12-18, assigned Prashant Chaurasia; linked to production testcase #133928 / TC-BGA-172 in Run #757, suite "Budget Versions" #593, marked Failed)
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

### Retest screenshot (fill after fix is verified)

![Retest result](../../screenshots/BUG-BGA-002/retest-yyyy-mm-dd-pass.png)

### Console / log

- No console errors — purely a view-template rendering choice (`BudgetAndAudit::VersionSummary`'s "—" display
  condition does not distinguish `0.0` from "never set", both read as `current_hours` returning `0.0`).
- Caught by `automation/tests/BUDGET_AUDIT_VERSION_BUDGETS.spec.ts`, TC-BGA-172.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): —
