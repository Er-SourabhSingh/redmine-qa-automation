# Test Cases — Redmineflux Budget and Audit — Repeat-Month Budgets

> Source: arrived with commit `5e714a5` (pulled 2026-12-18). A per-project opt-in (`Rules#repeat_monthly`,
> default off) that auto-copies a category's last positive monthly budget forward into a new month
> (`BudgetAndAudit::Repeater`), via `rake redmineflux_budget_and_audit:repeat_budgets` and/or a lazy trigger on
> first use. The copied row is system-authored (`updated_by: nil`) with comment "Repeated from YYYY-MM", through
> the normal ledger/audit trail.
> **Status: executed 2026-12-18 — 8/8 Pass.** Automated as `automation/tests/BUDGET_AUDIT_REPEAT_MONTHLY.spec.ts`.
> TC-BGA-198's lazy-trigger question is answered: confirmed via source (`grep`), not assumed — both
> `budget_dashboard_controller#index` and `budget_hours_controller` call `Repeater.run(@project.id)` on every
> page load.

## Evidence Map

| TC ID | Result | Evidence |
|-------|--------|----------|
| TC-BGA-194 | Pass | Prior month 20h; `Repeater.run` creates 1 row, current month = 20, `updated_by` nil, comment "Repeated from YYYY-MM". |
| TC-BGA-195 | Pass | Prior month zeroed (20 then -20 → 0); `Repeater.run` creates nothing for the current month. |
| TC-BGA-196 | Pass | Current month already has a manual 5h row; `Repeater.run` creates 0 rows, value stays 5. |
| TC-BGA-197 | Pass | No budget last month, 15h two months ago; `Repeater.run` copies forward from two months ago, not 0. |
| TC-BGA-198 | Pass | Plain `gotoApprovedHours()` page visit (no rake run) created the current month's repeated row — lazy trigger confirmed live. |
| TC-BGA-199 | Pass | Repeated row created, then "Repeat monthly" toggled off; the already-created row's hours unchanged. |
| TC-BGA-200 | Pass | `Repeater.run(-1)` returns 0 without raising; a real project still repeats via `Repeater.run_all`. |
| TC-BGA-201 | Pass | Deleted category excluded from the run; the project's other eligible category still repeated, task did not raise. |

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: local checkout commit `5e714a5`
- Redmine version: Redmine 6.0-bookworm (Docker)
- Path: plugins/redmineflux_budget_audit_qa
- Environment: `C:\budget-audit-redmine`, localhost:3020

## Navigation methodology

Opt-in toggle: Project → Budget → Budget rules ("Repeat monthly" checkbox). Trigger: `rake
redmineflux_budget_and_audit:repeat_budgets` (cron) and/or opening a budget-by-period screen for the new month
(lazy trigger — exact call site to confirm per TC-BGA-198).

---

## Functional Cases

---

### TC-BGA-194: A category's last positive budget repeats forward into a new month

**User Role:** Member with Manage approved hours (setup) + Admin/system (trigger)
**Priority:** High
**Steps:**
1. Opt the project into "Repeat monthly" on the Budget rules page.
2. Approve 20h on a category for the current month (budget-by-period, TC-BGA-011 suite).
3. Advance to the next month (or simulate via `rake redmineflux_budget_and_audit:repeat_budgets DATE=<next
   month's 1st>` if the task accepts a date) and run the repeat task.

**Expected Result:**
- A new approved-hours row for that category appears for the new month, with hours = 20 (copied from the
  prior month's budget), comment "Repeated from <prior YYYY-MM>", and `updated_by` blank/system — not
  attributed to any user — but still visible in the normal History ledger.

---

### TC-BGA-195: A category reduced to 0 in its last budgeted month stops repeating

**User Role:** Member with Manage approved hours (setup) + Admin/system (trigger)
**Priority:** High
**Steps:**
1. With "Repeat monthly" on, set a category's current-month budget explicitly to 0 (with a comment).
2. Run the repeat task for the following month.

**Expected Result:**
- No new budget row is created for that category in the following month — a 0 budget does not repeat (the
  `hours.to_f.positive?` gate fails).

---

### TC-BGA-196: A category already budgeted for the target month is not duplicated

**User Role:** Member with Manage approved hours (setup) + Admin/system (trigger)
**Priority:** Medium
**Steps:**
1. Manually set a budget for a category in next month (before running the repeat task for that month).
2. Run the repeat task for next month.

**Expected Result:**
- No duplicate row is created — the task only creates a row for categories that don't already have one for the
  target period; the manually-set budget is left exactly as entered.

---

### TC-BGA-197: Repeat copies forward from the most recent prior month with a budget, not necessarily last month

**User Role:** Member with Manage approved hours (setup) + Admin/system (trigger)
**Priority:** Medium
**Steps:**
1. Approve 15h on a category two months ago; leave last month with no budget at all for that category.
2. Run the repeat task for the current month.

**Expected Result:**
- The current month's new row copies 15h (the newest prior month that actually had a positive budget), not 0
  or a skip, even though the immediately-preceding month had nothing set.

---

### TC-BGA-198: Confirm the lazy on-first-use trigger (if one exists) behaves the same as the rake task

**User Role:** Member with Manage approved hours
**Priority:** Medium
**Steps:**
1. With "Repeat monthly" on and a category's prior-month budget positive, do NOT run the rake task. Instead,
   navigate the UI to a screen that would show the new month's budget-by-period view for the first time (e.g.
   Dashboard with Period filter set to the new month).

**Expected Result:**
- Either: (a) the new month's budget is already repeated by the time this page loads (confirming a lazy
  trigger exists at this call site), or (b) it is not, and only the rake/cron path creates it — record which is
  actually true; do not assume (a) without observing it, since the earlier exploration pass could not confirm
  the exact lazy-trigger call site.

---

### TC-BGA-199: Toggling "Repeat monthly" off after rows were already repeated does not retroactively remove them

**User Role:** Member with Manage approved hours (setup) + Admin (toggle)
**Priority:** Low
**Steps:**
1. With repeat on, let a category's budget repeat into the current month.
2. Turn "Repeat monthly" off.
3. Check the current month's already-repeated budget row.

**Expected Result:**
- The already-created repeated row is untouched (not deleted/reverted) — turning the setting off only stops
  future months from repeating, going forward.

---

## Workflow Cases

---

### TC-BGA-200: Multi-project cron run isolation — one project's failure doesn't block another's repeat

**User Role:** Admin/system (trigger)
**Priority:** Medium
**Steps:**
1. With two projects both opted into "Repeat monthly" and both eligible to repeat a budget, force one
   project's repeat to error (e.g. a category deleted mid-run, or malformed data) if feasible to simulate.
2. Run `rake redmineflux_budget_and_audit:repeat_budgets` (the `run_all` path) for all projects.

**Expected Result:**
- The second (healthy) project's category still repeats successfully; the first project's failure is logged
  (rescued, not raised) and does not abort the whole task run for every project.

---

## Negative Cases

---

### TC-BGA-201: A deleted category is excluded from repeating, with no error on the task run

**User Role:** Member with Manage approved hours (setup) + Admin/system (trigger)
**Priority:** Low
**Steps:**
1. Approve hours on a category, then delete that category from the project.
2. Run the repeat task for the next month.

**Expected Result:**
- No new row is created for the deleted category (it's excluded via the live `IssueCategory` subquery filter);
  the task completes without raising, and any other eligible category in the same project still repeats
  normally.
