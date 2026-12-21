# Test Cases — Redmineflux Budget and Audit — Trend / Forecast and Warnings While Logging Time

> Source: production ticket **RBA-025** (`#133131`) — "Budget alerts by e-mail, version (sprint) budget, repeat
> month budgets, issue estimate rule, **trend / forecast and warnings while logging time**." The first four
> items of that bundle were covered by `BUDGET_AUDIT_VERSION_BUDGETS.md`, `BUDGET_AUDIT_EMAIL_ALERTS_DIGEST.md`,
> `BUDGET_AUDIT_REPEAT_MONTHLY.md` and `BUDGET_AUDIT_ISSUE_ESTIMATE_RULE.md` (written 2026-12-18, against dev
> commit `5e714a5`, before RBA-025's own ticket number was known). This file closes the two remaining items,
> found to have **zero prior test coverage** via a 2026-12-21 source read (`budget_dashboard/show.html.erb`,
> `BudgetAndAudit::BudgetSummary`, `BudgetAndAudit::Calculator`, `BudgetAndAudit::VersionSummary`,
> `budget_dashboard/_time_entry_hint.html.erb`, `lib/budget_and_audit/hooks/time_entry_hint_hook.rb`):
> - **Trend / forecast** — the Dashboard's "At current pace, lasts" card (weeks-until-exhausted + a "runs out on"
>   date), a per-category forecast note next to Remaining, a 12-week Approved-vs-Spent trend chart, and the
>   Dashboard's own "Budget by version" section's Forecast column.
> - **Warnings while logging time** — the time-entry form's own live hint (`TimeEntryHintHook`, rendered via
>   Redmine's core `view_timelog_edit_form_bottom`), specifically its version-budget portion: a full hint for a
>   user who may view the dashboard, and a restricted, figure-free short notice (shown only once usage crosses
>   90%) for one who may not. The form's category-budget and issue-estimate hints are already covered elsewhere
>   (`BUDGET_AUDIT_USER_GUIDE.md`'s live walkthrough; the issue-estimate rule's own block/warn behavior in
>   `BUDGET_AUDIT_ISSUE_ESTIMATE_RULE.md`) and are out of scope for this file.
> **Status: executed 2026-12-21 — all 12 automated (`BUDGET_AUDIT_FORECAST_TREND_WARNINGS.spec.ts`), all PASS.**

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: local checkout commit `ba72f8e`
- Redmine version: Redmine 6.0-bookworm (Docker)
- Path: plugins/redmineflux_budget_audit_qa
- Environment: `C:\budget-audit-redmine`, localhost:3020

## Navigation methodology

Trend/Forecast: Project → Budget (dashboard, the default landing page) — requires `view_budget_dashboard`, no
separate permission. Warnings while logging time: any issue's own "Log time" link, or the standalone
`/time_entries/new`/`/issues/:id/time_entries/new` page — requires core Redmine `log_time`; the hint itself needs
the Budget and Audit module enabled on the project, same as every other hint on this form.

---

## Functional Cases — Trend / Forecast

---

### TC-BGA-222: The Pace card shows "no recent time logged" when a budgeted category has no activity in the last 4 weeks

**User Role:** Member with **View budget dashboard**
**Priority:** Medium
**Steps:**
1. On a fresh category with an approved budget but zero time logged in the last 28 days, open the Dashboard.
2. Read the "At current pace, lasts" card.

**Expected Result:**
- The card's value shows "—" and its sub-label reads "no recent time logged" — not a stale/zero forecast date.

---

### TC-BGA-223: The Pace card shows a weeks-left value and a forecast date once there is recent pace and remaining budget

**User Role:** Member with **View budget dashboard**
**Priority:** High
**Steps:**
1. Approve a generous budget for a category, log a real time entry against it within the last 28 days (recent
   pace > 0), leaving a meaningful remaining balance.
2. Open the Dashboard and read the Pace card.

**Expected Result:**
- The value shows a positive weeks figure (the number and the unit "weeks" are rendered back-to-back with no
  space, e.g. "36weeks"); the sub-label reads "until about `<date>` (last 4 weeks pace)" — a real forecast, not
  the generic "based on the last 4 weeks" note.

---

### TC-BGA-224: The Pace card falls back to the generic sub-label once the recent pace has already used the budget up

**User Role:** Member with **View budget dashboard**
**Priority:** Low
**Steps:**
1. From TC-BGA-223's category, log enough additional recent time to exactly exhaust (or exceed) the approved
   budget.
2. Reload the Dashboard and read the Pace card.

**Expected Result:**
- The card no longer shows a "runs out on" date (remaining ≤ 0 means no forecast) — its sub-label instead reads
  the generic "based on the last 4 weeks" note, confirming the two sub-label variants are genuinely distinct, not
  just always showing whichever one happened to pass in TC-BGA-223.

---

### TC-BGA-225: A category's own Remaining cell shows a "runs out" forecast note only within a 180-day horizon

**User Role:** Member with **View budget dashboard**
**Priority:** Medium
**Steps:**
1. Using a category with a near-term forecast (TC-BGA-223's fixture — projected exhaustion well within 180
   days), open the Dashboard and inspect that category's row.
2. Separately, build a category with a very slow recent pace against a very large remaining budget, so its own
   projected exhaustion date is more than 180 days out.

**Expected Result:**
- TC-223's category shows a "runs out ~ `<date>`" note next to its Remaining figure, with a tooltip explaining
  the last-4-weeks-pace basis.
- The slow-pace category's row shows no such note at all, even though it does have *some* pace and *some*
  forecast — confirming the 180-day cutoff is enforced, not just "any forecast exists."

---

### TC-BGA-226: The Dashboard's "Budget by version" Forecast column mirrors the same pace-based logic as categories

**User Role:** Member with **View budget dashboard**
**Priority:** Medium
**Steps:**
1. Set an approved budget on a version, assign an issue to it, and log recent time against that issue so the
   version has its own pace and remaining budget.
2. Build a second version with an approved budget but zero recent activity.
3. Open the Dashboard and read both versions' rows in the "Budget by version" section.

**Expected Result:**
- The active version's Forecast cell shows a real "runs out ~ `<date>`" text.
- The inactive version's Forecast cell shows "—" (no pace at all) — confirming the Forecast column is
  version-specific, not a copy of the category-level Pace card's single number.

---

### TC-BGA-227: The 12-week Trend chart is present with active budget data and absent under a Period filter

**User Role:** Member with **View budget dashboard**
**Priority:** Medium
**Steps:**
1. Open the Dashboard for a project with at least one normal-budget category that has both an approved total and
   logged hours (the project's ambient data already satisfies this).
2. Confirm the "Spent vs approved, last 12 weeks" section renders, with its Approved/Spent legend.
3. Switch the dashboard's own Period filter to a specific month and re-check for that same section.

**Expected Result:**
- Step 2: the trend section (`#budget_rf_trend`) is present, with both legend entries visible.
- Step 3: the trend section is not rendered at all while a Period filter is active — `BudgetSummary#trend`
  deliberately returns no data under a period view, since period budgets are a separate, non-normal ledger.

---

## Functional Cases — Warnings While Logging Time (version-budget hint)

---

### TC-BGA-228: A dashboard-permitted user sees the full version-budget hint while logging time

**User Role:** Member with **View budget dashboard** (and **Log time**)
**Priority:** High
**Steps:**
1. Set an approved budget on a version (e.g. 10h), create an issue assigned to that version, and open its "Log
   time" form (without submitting).

**Expected Result:**
- The form shows a live hint naming the version and the exact remaining/approved figures (e.g. "`<version>`:
  version budget: 10h left of 10h approved"), distinct from the category-budget hint shown alongside it.

---

### TC-BGA-229: The version hint's remaining figure excludes the entry's own hours when editing an existing one

**User Role:** Member with **View budget dashboard** (and **Log time**)
**Priority:** Medium
**Steps:**
1. From TC-BGA-228's version, log a decoy 3h entry against a different issue on the same version, then a real 2h
   time entry against the first issue (total version spend now 5h, remaining 5h).
2. Open the 2h entry's own Edit form and read the version hint again.

**Expected Result:**
- The hint shows "7h left of 10h approved" — total spend is 5h, but the entry's own 2h is excluded from "spent"
  while editing it (5h − 2h = 3h counted), so editing the entry doesn't make its own hours double-count against
  the remaining figure. (A single-entry version, with no decoy, would show its unchanged baseline "10h left of
  10h" while editing its only entry — own-exclusion then has nothing else to reveal.)

---

### TC-BGA-230: A user without "View budget dashboard" sees no version hint at all below the 90% threshold

**User Role:** Member with **Log time** only (no budget permission)
**Priority:** Medium
**Steps:**
1. As the restricted user, open the Log time form for TC-BGA-228's issue while the version's usage is still well
   under 90% (e.g. 20–80% used).

**Expected Result:**
- No version-hint element renders on the form at all — neither the full figures (gated behind the dashboard
  permission) nor the restricted short notice (gated behind the 90% threshold), confirming the form fails safe
  rather than ever leaking a partial figure to this role.

---

### TC-BGA-231: That same restricted user sees a figure-free short warning once usage crosses 90%

**User Role:** Member with **Log time** only (no budget permission)
**Priority:** High
**Steps:**
1. Push the version's usage to 90% or more (but not yet fully used) via an admin/permitted session.
2. As the restricted user, reopen the Log time form for an issue on that version.

**Expected Result:**
- A hint renders, but with the restricted short wording ("Version `<name>`: its budget is almost used up. Tell
  your project manager.") — no hours or percentages shown to this role.

---

### TC-BGA-232: The restricted user's short notice changes wording once the version is fully used up

**User Role:** Member with **Log time** only (no budget permission)
**Priority:** Medium
**Steps:**
1. Push the version's usage to exactly its approved total (remaining = 0) via an admin/permitted session.
2. As the restricted user, reopen the Log time form again.

**Expected Result:**
- The short notice's wording changes to the "fully used up" variant ("Version `<name>`: its budget is used up.
  Tell your project manager.") — distinct from TC-BGA-231's "almost used up" wording, confirming the two restricted
  variants are genuinely different strings, not the same text reused regardless of how exhausted the budget is.

---

### TC-BGA-233: No version hint renders at all for a version with no approved budget, for either role

**User Role:** Member with **View budget dashboard**, and separately Member with **Log time** only
**Priority:** Low
**Steps:**
1. Create a second issue assigned to a version that has never had any budget set (Approved = "—").
2. Open its Log time form first as the dashboard-permitted user, then as the restricted user.

**Expected Result:**
- Neither role sees any version-hint element on the form — the hint only ever renders once a version actually
  carries a budget (`VersionBudget.current_hours(...).positive?`), regardless of permission.
