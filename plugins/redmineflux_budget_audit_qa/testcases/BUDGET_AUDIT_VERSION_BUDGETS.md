# Test Cases — Redmineflux Budget and Audit — Budget Versions (per-version approved hours)

> Source: this feature was not in any of the Release 7.0.0 tickets (RBA-010–024) tested so far — it arrived in
> the plugin's local checkout when commit `5e714a5` was pulled on 2026-12-18 to retest BUG-BGA-001, bundled
> alongside e-mail alerts/digest, repeat-month budgets and the issue-estimate rule. `Budget > Versions`
> approves hours per shared version (sprint/release) instead of per category, using the exact same append-only
> ledger pattern as category approved hours (`BudgetAndAudit::VersionBudget`, table `rf_version_budgets`,
> migration `20261220000001`).
> **Status: executed 2026-12-18 — 17/18 Pass; retested 2026-12-21 — 18/18 Pass.** Automated as
> `automation/tests/BUDGET_AUDIT_VERSION_BUDGETS.spec.ts`. One genuine app discrepancy found and filed as
> **BUG-BGA-002** (Low, production `#133923`, assigned Prashant Chaurasia) — see TC-BGA-172. Fixed by dev
> (commit `ba72f8e`), retested 2026-12-21, confirmed and closed.
> **Production testcases created 2026-12-18**: new child test suite "Budget Versions" (#593) under "Budget and
> Audit" (#578), category "Development - Quality Assurance & Testing" (611), all 12 testcases added to Run #757
> ("Budget and Audit — Full Test Run") with results recorded — see Production Testcases table below.

## Production Testcases

| TC ID | Production Issue | Result (Run #757) |
|-------|-------------------|--------------------|
| TC-BGA-170 | #133926 | Passed |
| TC-BGA-171 | #133927 | Passed |
| TC-BGA-172 | #133928 | Passed (retested 2026-12-21 after fix for defect #133923 / BUG-BGA-002) |
| TC-BGA-173 | #133929 | Passed |
| TC-BGA-174 | #133930 | Passed |
| TC-BGA-175 | #133931 | Passed |
| TC-BGA-176 | #133932 | Passed |
| TC-BGA-177 | #133933 | Passed |
| TC-BGA-178 | #133934 | Passed |
| TC-BGA-179 | #133935 | Passed |
| TC-BGA-180 | #133936 | Passed |
| TC-BGA-181 | #133937 | Passed |

## Evidence Map

| TC ID | Result | Evidence |
|-------|--------|----------|
| TC-BGA-170 | Pass | Set 10h with a comment; flash "Version budgets saved (1)."; Approved shows 10. |
| TC-BGA-171 | Pass | Resubmitting the same value shows "Nothing changed." — no new History row. |
| TC-BGA-172 | Pass | Ledger correctly logs "8 → 0 Sprint cancelled"; Approved(h) column now shows "0" for the explicitly-zeroed version, distinguishable from never-budgeted ("—") — fixed for BUG-BGA-002 (dev commit `ba72f8e`), retested 2026-12-21. |
| TC-BGA-173 | Pass | `7,5` accepted via raw POST (real `<input type=number>` cannot hold a comma at all — confirmed live, browser blanks even a direct DOM `.value=` assignment); Approved shows 7.5. |
| TC-BGA-174 | Pass | Blank comment refused with "Comment cannot be blank" (live wording differs from initial ActiveRecord-default assumption "can't be blank"). |
| TC-BGA-175 | Pass | One row "abc" (non-numeric, via raw POST) produces its own per-row error while the other row's valid value (6) still saves in the same submit. |
| TC-BGA-176 | Pass | 100000h refused with a validation error; Approved stays "—". |
| TC-BGA-177 | Pass | Brand-new project with 0 versions shows "This project has no versions yet." |
| TC-BGA-178 | Pass | 16 sequential changes on one version; History shows exactly the 15 most recent, newest first. |
| TC-BGA-179 | Pass | `viewonly` role (View budget dashboard only) refused (403) on direct URL; no Versions sidebar link shown. |
| TC-BGA-180 | Pass | `<script>` payload in comment confirmed absent (unescaped) from raw HTML source. |
| TC-BGA-181 | Pass | Budgeting a closed version succeeds — confirmed as current (unblocked) behavior, not assumed from source alone. |

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: local checkout commit `5e714a5`
- Redmine version: Redmine 6.0-bookworm (Docker)
- Path: plugins/redmineflux_budget_audit_qa
- Environment: `C:\budget-audit-redmine`, localhost:3020

## Navigation methodology

Project → Budget (sidebar) → Versions. Requires `manage_approved_hours`; there is no separate view-only
permission for this page (confirmed from `init.rb`: only `manage_approved_hours` gates both `index` and
`update`).

---

## Functional Cases

---

### TC-BGA-170: Set a new version budget with a comment

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Open Budget → Versions for a project with at least one shared version that has no budget yet.
2. Enter an hours value (e.g. `10`) and a comment (e.g. `"Sprint 1 allocation"`) in that version's row, submit.

**Expected Result:**
- Flash notice "Version budgets saved (1)."; the version's row now shows Approved = 10h; a new History row
  appears (newest-first) naming the version, the hours, and the comment.

---

### TC-BGA-171: Resubmitting the exact same value is a silent no-op

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. From TC-BGA-170's state, submit the same hours value (10) again, with any comment.

**Expected Result:**
- Flash notice "Nothing changed." — no new History row is created, no audit event is logged, even though a
  comment was provided. (`VersionBudget.set` is a no-op when `total == current`.)

---

### TC-BGA-172: Clearing a version budget to 0 requires a comment and is logged

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. From a version with an existing positive budget, set hours to `0` with a comment (e.g. `"Sprint cancelled"`).

**Expected Result:**
- Save succeeds ("Version budgets saved (1)."); the version's Approved shows 0 (not blank/"—"); the new History
  row shows a negative `added_hour` (the full amount removed) and the comment.

---

### TC-BGA-173: Comma-decimal hours input is accepted

**User Role:** Member with **Manage approved hours**
**Priority:** Low
**Steps:**
1. Enter `7,5` as the hours value (comma instead of period) with a comment, submit.

**Expected Result:**
- Treated as `7.5` (comma is translated to a period before parsing) — Approved shows 7.5h, no error.

---

### TC-BGA-174: Blank comment with a changed hours value is blocked

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Change a version's hours value but leave its comment field blank, submit.

**Expected Result:**
- The save is refused with a per-row error ending in "Comment can't be blank"; the version's Approved total is
  unchanged from before the submit, and no History row is added for it.

---

### TC-BGA-175: One bad row's error does not block other valid rows in the same submit

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. In a project with 2+ versions, submit the form with version A given a valid hours+comment change, and
   version B given a non-numeric hours value (e.g. `"abc"`) with a comment.

**Expected Result:**
- Version A's change is saved (contributes to the "(count)" in the notice) and version B's row shows a
  per-row error ending in the "hours should be a number" message — the two rows are evaluated and saved
  independently in the same request, not all-or-nothing like the CSV import.

---

### TC-BGA-176: An hours value at or above 100,000 is rejected

**User Role:** Member with **Manage approved hours**
**Priority:** Low
**Steps:**
1. Enter `100000` as a version's hours value, submit.

**Expected Result:**
- The save is refused with a validation error for that row; the version's existing budget (if any) is
  unchanged.

---

## UI / Empty-State Cases

---

### TC-BGA-177: A project with no versions shows a clean empty state

**User Role:** Member with **Manage approved hours**
**Priority:** Low
**Steps:**
1. Open Budget → Versions for a project that has zero versions defined under Project → Settings → Versions.

**Expected Result:**
- A clean empty-state message is shown ("This project has no versions yet. Create one under Settings >
  Versions.") — not an error page, not a blank table.

---

### TC-BGA-178: History table shows only the most recent 15 rows, newest first

**User Role:** Member with **Manage approved hours**
**Priority:** Low
**Steps:**
1. Make 16+ separate version-budget changes (across one or more versions) in a project.
2. Open Budget → Versions and inspect the History table.

**Expected Result:**
- Exactly the 15 most recent changes are shown, most recent first; the 16th-oldest change is not shown.

---

## Permission Cases

---

### TC-BGA-179: A role with only "View budget dashboard" cannot reach Budget → Versions

**User Role:** Member with **View budget dashboard** only (no "Manage approved hours")
**Priority:** High
**Steps:**
1. As this role, try to open Budget → Versions via the menu, then by direct URL
   (`/projects/<id>/budget/versions`).

**Expected Result:**
- No menu entry is shown, and the direct URL request is refused (403) — "View budget dashboard" does NOT grant
  access to this page; only "Manage approved hours" does.

---

## Negative Cases

---

### TC-BGA-180: Version budget comment is always HTML-escaped (stored-XSS negative)

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Set a version's hours with a comment containing a script tag, e.g.
   `"<script>alert(document.cookie)</script>"`.
2. View the resulting row in the History table.

**Expected Result:**
- The payload renders as inert literal text in the History table — no script executes, no markup is
  interpreted.

---

## Scope Confirmation

---

### TC-BGA-181: Budgeting a locked or closed version is currently allowed (confirm, don't silently assume)

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. Lock or close a version under Project → Settings → Versions.
2. Return to Budget → Versions and attempt to set a budget on that now-locked/closed version.

**Expected Result:**
- Record the actual behavior: as read from source, there is no UI/server block preventing a budget on a
  locked/closed version (it shows a state chip but remains editable). If the save succeeds, this is expected
  current behavior per the code read, not silently assumed — flag to the user/dev only if this should instead
  be blocked.
