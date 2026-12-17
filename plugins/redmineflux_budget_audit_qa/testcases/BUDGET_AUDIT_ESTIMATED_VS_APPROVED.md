# Test Cases — Redmineflux Budget and Audit — Estimated vs Approved Check

> Source: production ticket RBA-019 (`#132724`, "Estimated vs Approved check: warn when the issues' estimated
> hours are more than the approved hours of a category") — the ticket's "What the user should get", "Role-wise",
> "Acceptance criteria", its one open spec question (closed hour inclusion, default: yes), and the dev's "Ready
> for QA" journal note (dashboard "Estimated (h)" column, "Estimate above approved" chip + note, and an estimate
> hint inside the Add Approved Hours popup).
> **This plugin has not yet been installed/executed anywhere in this repo. These are pre-execution authored
> test cases per CLAUDE.md's automation-first workflow, written directly from the production ticket ahead of
> the plugin being installed for execution.**
> **Status: authored 2026-12-16, executed 2026-12-17 — 16/16 Pass** via
> `automation/tests/BUDGET_AUDIT_ESTIMATED_VS_APPROVED.spec.ts`, run twice for stability. Zero application bugs
> found. See `reports/BGA-Functional-2026-12-17.md` and `docs/BUDGET_AUDIT_HANDOFF.md`'s Run History for detail.

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: (record at execution time)
- Redmine version: (record at execution time)
- Path: plugins/redmineflux_budget_audit_qa

## Navigation methodology

Budget → **Dashboard** (read-only column + chip, no new permission — gated purely by `view_budget_dashboard`,
same as the rest of the dashboard) and Budget → **Approved hours → Add Approved Hours** popup (the inline hint).
Do not type URLs.

> **This feature is explicitly read-only and informational** — the ticket says twice that it must change
> nothing about blocking, quotas or alerts. The highest-value negative case here isn't a UI glitch, it's a
> regression: the warning chip existing at all must not alter whether an over-budget time entry is actually
> blocked or allowed. That is tested directly below, not assumed.

---

## Functional Cases — Estimated Column and Warning Chip

---

### TC-BGA-081: Estimated column sums a category's issue estimates correctly

**User Role:** Member with **View budget dashboard**
**Priority:** High
**Steps:**
1. Give 3 issues in one category estimated hours of 20h, 30h and 40h (two open, one closed).
2. Open Budget → Dashboard.

**Expected Result:**
- The category's "Estimated (h)" column shows 90h — the sum of all 3 issues' estimates, open and closed
  treated the same (per the ticket's stated default, matching the spent calculation's own rule).

---

### TC-BGA-082: Warning chip appears only when estimated exceeds approved

**User Role:** Member with **View budget dashboard**
**Priority:** High
**Steps:**
1. Using the category from TC-BGA-081 (90h estimated), approve only 60h.
2. Reload the dashboard.

**Expected Result:**
- An "Estimate above approved" chip appears on that category's row, showing both numbers, e.g. "Estimated 90h,
  approved 60h".

---

### TC-BGA-083: Warning chip is absent when estimated is at or below approved

**User Role:** Member with **View budget dashboard**
**Priority:** High
**Steps:**
1. On the same category, approve hours up to exactly 90h (equal to estimated).
2. Reload the dashboard.
3. Then approve above 90h (e.g. 100h) and reload again.

**Expected Result:**
- At exactly 90h approved (estimated == approved), no warning chip — the ticket's condition is strictly
  "estimated **more than** approved".
- At 100h approved, no warning chip either (estimated is now below approved).

---

### TC-BGA-084: Category with no estimated hours shows "—", not a warning

**User Role:** Member with **View budget dashboard**
**Priority:** Medium
**Steps:**
1. Use a category whose issues all have blank/zero estimated hours.
2. Open the dashboard.

**Expected Result:**
- The Estimated column shows "—" for that category.
- No warning chip is shown, regardless of the category's approved/spent numbers.

---

### TC-BGA-085: Closed issues' estimates are included in the sum

**User Role:** Member with **View budget dashboard**
**Priority:** High
**Steps:**
1. Take a category with one open issue (20h estimate) and one **closed** issue (15h estimate).
2. Open the dashboard.

**Expected Result:**
- Estimated column shows 35h (20 + 15) — closed issues count, per the ticket's confirmed default ("yes, same
  as spent").

---

### TC-BGA-086: A manager-level summary note/card appears when any category has the gap

**User Role:** Member with **View budget dashboard**
**Priority:** Medium
**Steps:**
1. Ensure at least one category on the project has estimated > approved (per TC-BGA-082).
2. Open the dashboard and look above/around the category table.

**Expected Result:**
- A summary card or note surfaces that at least one category has this gap, so a manager does not have to scan
  every row individually.
- With no category in this state, the summary card/note does not appear (re-test after reducing every
  category's estimate back below its approved total, or raising approved hours).

---

## Functional Cases — Add Approved Hours Popup Hint

---

### TC-BGA-087: Add Approved Hours popup shows the selected category's estimate hint

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Budget → Approved hours → Add Approved Hours.
2. Select the category from TC-BGA-081 (90h estimated).

**Expected Result:**
- A hint such as "Estimated on issues: 90 h" appears next to/below the category selector, alongside the
  category's current approved and spent figures, before Save is clicked.

---

### TC-BGA-088: Popup hint updates when the selected category changes

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. In the same popup, switch the category dropdown from one category to a different one with a different
   estimate total.

**Expected Result:**
- The hint updates to the newly-selected category's own estimate total — no stale value from the previous
  selection.

---

## Permission Cases

---

### TC-BGA-089: Estimated column/chip/hint require only the existing view permission — no new permission exists

**User Role:** (a) Member with **View budget dashboard** only, no Manage approved hours; (b) Member with
neither permission
**Priority:** High
**Steps:**
1. As role (a), open the dashboard — confirm the Estimated column and any warning chip are visible (read-only
   feature, per the ticket's "Role-wise: visible to everyone who can view the dashboard... no new permission").
2. As role (b), attempt to open the dashboard at all.

**Expected Result:**
- Role (a) sees the Estimated column and chip normally, confirming no separate permission gates this feature.
- Role (b) is refused access to the dashboard itself (403), exactly as they would be for any other dashboard
  content — this feature introduces no new access path.

---

## Negative / Regression Cases

---

### TC-BGA-090: The warning chip changes nothing about blocking, quotas or alerts

**User Role:** Member with **Manage approved hours**; project rule set to **Block the time entry**
**Priority:** High
**Steps:**
1. Set up a category that is both over its approved-hours budget (triggering the plugin's existing block/warn
   behaviour) AND has an "Estimate above approved" chip showing.
2. Attempt to log time on an issue in that category, under Block mode, exactly as covered by the budget-rule
   suite (see `BUDGET_AUDIT_CATEGORY_MOVE_BLOCK_MODE.md`).
3. Re-check the Add Approved Hours flow, quota enforcement, and any configured alert for this category.

**Expected Result:**
- The time entry is still blocked/allowed exactly per the existing Block/Warn rule logic — the estimate chip
  is cosmetic and has no effect on that decision.
- No quota, alert, or approval-popup validation behaviour differs from a category with the same approved/spent
  numbers but no estimate gap.
- This directly verifies the ticket's stated constraint: *"No change to blocking, quotas or alerts."*

---

## Evidence Map

| Case ID | Screenshot | Log | Bug reference |
|---------|------------|-----|---------------|
| TC-BGA-081–090 | (none — no bugs found, per CLAUDE.md §6 screenshots are only for bugs) | `automation/tests/BUDGET_AUDIT_ESTIMATED_VS_APPROVED.spec.ts` | — |
