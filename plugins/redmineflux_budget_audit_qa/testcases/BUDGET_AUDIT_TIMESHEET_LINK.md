# Test Cases — Redmineflux Budget and Audit — Dashboard → Timesheet Link-Through (RBA-021)

> Source: production ticket #132726 (RBA-021, "Link from the Budget dashboard to the Timesheet plugin for the
> hours behind a category or member") — journal "Ready for QA" (2026-12-15): dashboard's Spent figure and each
> member name open Redmine's Spent-time list filtered by category (and member); "Logged by" redesigned to round
> initials badges + "N people", clicking opens a list of everyone with hours, a share bar, and an "Open in Spent
> time" link; plain text (no link, no error) without "View spent time".
> **Status: executed 2026-12-17.** Automated as `automation/tests/BUDGET_AUDIT_TIMESHEET_LINK.spec.ts` (two
> consecutive clean runs). Confirmed live that the Timesheet plugin is **not installed** in this environment
> (`/admin/plugins` lists only Budget and Audit) — this blocks every TC that requires it installed, same class
> of environment gap as the Scarlet theme / old Redmine versions elsewhere in this plugin.

## Evidence Map

| TC ID | Result | Evidence |
|-------|--------|----------|
| TC-BGA-129 | Blocked | Timesheet plugin not installed in this environment — the positive (linked) state has no way to render. |
| TC-BGA-130 | Blocked | Same environment gap as TC-BGA-129. |
| TC-BGA-131 | Blocked | Same environment gap as TC-BGA-129. |
| TC-BGA-132 | Blocked | Same environment gap as TC-BGA-129. |
| TC-BGA-133 | Blocked | Requires the people-list popup, which requires Timesheet installed. |
| TC-BGA-134 | Pass | Spent figure renders as plain text (no `<a>`), no flash/error — confirmed via `dashboardSpentAndLoggedByState()`. |
| TC-BGA-135 | Blocked | Needs Timesheet installed + "View spent time" missing, to isolate from "both missing" (TC-BGA-136) — can't be distinguished with Timesheet not installed at all. |
| TC-BGA-136 | Pass | Both gates missing (viewonly session): Spent figure plain text, "Logged by" column header absent entirely, no error. |
| TC-BGA-137 | Pass | A no-perm session attempting `/projects/budget-qa/budget` directly is refused ("You are not authorized..."). Required a live fix first — see Memory. |
| TC-BGA-138 | Pass | A direct authenticated `fetch()` to the filtered Spent-time URL without "View spent time" (viewonly session) returns a refusal (opaque/403), not 200. |

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: Release 7.0.0 (branch `development`, commit `91e50fd` per ticket)
- Redmine version: (record at execution time — target Redmine 6.x per RBA-017)
- Path: plugins/redmineflux_budget_audit_qa

## Navigation methodology

Budget → **Dashboard** (project-level). Do not type URLs for the pre-filtered Spent-time destination — reach it
only by clicking the Spent figure or a "Logged by" entry, and verify the URL/filter state that results.

> **This feature has two independent gates (Timesheet plugin installed, "View spent time" permission) that must
> each be tested in combination, not just once with both present** — the acceptance criteria explicitly require
> "no error and no link" in every negative combination, which is where a feature like this usually breaks first.

---

## Functional Cases

---

### TC-BGA-129: Dashboard Spent figure links to the Spent-time list, filtered by project + category

**User Role:** Member with **View budget dashboard** + **View spent time**, Timesheet plugin installed
**Priority:** High
**Steps:**
1. Budget → Dashboard → note a category's Spent figure (e.g. "42h").
2. Click the Spent figure.

**Expected Result:**
- Opens Redmine's Spent-time list pre-filtered by this project and this category — no manual filter step
  needed.
- The list's total matches the dashboard's Spent figure exactly (cross-check the actual sum, not just "looks
  close").

---

### TC-BGA-130: "Logged by" member name links to the Spent-time list, filtered by project + category + that user

**User Role:** Member with **View budget dashboard** + **View spent time**, Timesheet plugin installed
**Priority:** High
**Steps:**
1. Open a category's "Logged by" breakdown → click one specific person.

**Expected Result:**
- Opens the Spent-time list filtered by project + category + that specific user only.
- That user's filtered total matches their individual contribution shown in the breakdown.

---

### TC-BGA-131: "Logged by" shows round initials badges + "N people" summary, not a long name list

**User Role:** Member with **View budget dashboard** + **View spent time**
**Priority:** Medium
**Steps:**
1. View a category's "Logged by" column on the dashboard with several contributors.

**Expected Result:**
- Displays round initials badges and an "N people" count, not each full name inline.

---

### TC-BGA-132: "Logged by" with 10+ contributors keeps the row to one row height and opens a full list

**User Role:** Member with **View budget dashboard** + **View spent time**
**Priority:** High
**Steps:**
1. Use/seed a category with 10 or more distinct people having logged hours against it.
2. View the dashboard row for that category, then click "Logged by".

**Expected Result:**
- The dashboard row itself stays a single row height regardless of contributor count (badges/summary do not
  wrap the row taller).
- Clicking opens a list of everyone with hours on that category, with a share bar (proportion per person) and
  an "Open in Spent time" link.

---

## Workflow Cases

---

### TC-BGA-133: "Open in Spent time" from the people-list lands on the same filtered list as the direct Spent-figure link

**User Role:** Member with **View budget dashboard** + **View spent time**
**Priority:** Medium
**Steps:**
1. From the "Logged by" people-list popup, click "Open in Spent time".
2. Separately, click the category's Spent figure directly (TC-BGA-129).
3. Compare both destinations/totals.

**Expected Result:**
- Both paths land on the same filtered Spent-time view with the same total — one consistent destination, not
  two subtly different filters.

---

## Negative Cases

---

### TC-BGA-134: Timesheet plugin not installed — Spent figure is plain text, no link, no error

**User Role:** Member with **View budget dashboard** + **View spent time** (Timesheet plugin **not** installed)
**Priority:** High
**Steps:**
1. On an environment without the Timesheet plugin installed, view the dashboard.

**Expected Result:**
- Spent figure renders as plain text (not a link).
- No error, broken link, or exception anywhere on the page.

---

### TC-BGA-135: Viewer lacks "View spent time" — Spent figure is plain text, "Logged by" column is hidden entirely

**User Role:** Member with **View budget dashboard** only (no **View spent time**), Timesheet plugin installed
**Priority:** High
**Steps:**
1. View the dashboard as this role.

**Expected Result:**
- Spent figure renders as plain text, not a link, no error.
- The entire "Logged by" column is **hidden** (not merely de-linked/greyed) — this is a distinct, stricter
  negative case than the Spent-figure one; confirm the column header itself is absent, not just empty cells.

---

### TC-BGA-136: Both Timesheet missing and permission missing — same safe plain-text fallback, no error

**User Role:** Member with **View budget dashboard** only, Timesheet plugin **not** installed
**Priority:** Medium
**Steps:**
1. View the dashboard under both negative conditions simultaneously.

**Expected Result:**
- Plain text Spent figure, hidden "Logged by" column, zero errors — identical safe fallback as either single
  negative condition, not a compounded failure (e.g. no stack trace from a nil Timesheet reference being
  checked after a permission check that short-circuits, or vice versa).

---

### TC-BGA-137: A user without "View budget dashboard" at all cannot reach this feature via any URL

**User Role:** Non-member / role without **View budget dashboard**
**Priority:** High
**Steps:**
1. Attempt to open the project's Budget dashboard directly (including by URL).

**Expected Result:**
- Refused (403/redirect) before the Spent-figure/Logged-by feature is ever reached — this feature inherits the
  dashboard's own gate and introduces no separate bypass.

---

### TC-BGA-138: Direct navigation to the filtered Spent-time URL without "View spent time" is independently refused

**User Role:** Member with **View budget dashboard** but not **View spent time**
**Priority:** High
**Steps:**
1. Construct and visit the Spent-time URL with the project+category filter manually (bypassing the dashboard
   link, which is already hidden per TC-BGA-135).

**Expected Result:**
- Refused by Redmine's own Spent-time permission check — the dashboard hiding the link is UI-level only; the
  underlying Spent-time view must still independently enforce "View spent time". A user reaching real time-entry
  data via a guessed URL despite the dashboard correctly hiding the link would be a security bug.

---

## Notes

- All totals/counts above must be cross-checked against real seeded time-entry data at execution time — "the
  numbers match" is itself a testable assertion, not a formality.
