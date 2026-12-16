# Test Cases — Redmineflux Budget and Audit — Budget by Period (Month)

> Source: production ticket RBA-020 (`#132725`) — approved hours can optionally carry a calendar month; time
> logged in a month that has its own budget is checked against and counted in that month; other months use the
> category's normal budget. Dashboard has a Period filter; history shows a period chip. Per the "Ready for QA"
> journal, v1 ships **month-only** periods (the ticket's own open question of version-vs-date resolved to date/
> month); alerts, quotas, transfers and undo stay on the normal (non-period) budget.
> **Status: authored 2026-12-16, executed 2026-12-16 via `automation/tests/BUDGET_AUDIT_BUDGET_BY_PERIOD.spec.ts`
> — 21/26 Pass, 5 deliberately deferred (TC-BGA-013/014/021/023/024 — need time-entry fixtures or alert-threshold
> interaction not yet built; TC-BGA-023 additionally has no UI path, Period is a closed dropdown). See
> `BUDGET_AUDIT_TRACEABILITY_MATRIX.md` and `reports/BGA-Functional-2026-12-16.md` for the per-TC result and
> full detail.**

## Plugin
- Name: Redmineflux Budget and Audit
- Version: Release 7.0.0 (branch `development`)
- Redmine version: (record at execution time)
- Path: plugins/redmineflux_budget_audit_qa

## Navigation methodology

**Budget → Approved hours → Add Approved Hours** (Period field) and **Budget → Dashboard** (Period filter). Do
not type URLs.

---

## Functional Cases

---

### TC-BGA-011: Approve hours with a month period

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Add Approved Hours → pick a category, enter hours, set Period = a specific month (e.g. "2026-12") → Save.

**Expected Result:**
- The approval is saved carrying that month; it appears in History with a period chip showing the month.

---

### TC-BGA-012: Dashboard Period filter shows that month's own approved/spent/remaining

**User Role:** Member with **view_budget_dashboard**
**Priority:** High
**Steps:**
1. From TC-BGA-011's category, log time dated inside that month.
2. Open the Dashboard, select the Period filter for that month.

**Expected Result:**
- Approved/Spent/Remaining shown are scoped to that month only — matching the period approval and the
  in-period time entries, not the category's all-time running total.

---

### TC-BGA-013: Time logged inside the period counts toward it

**User Role:** Member
**Priority:** High
**Steps:**
1. Log a time entry on an issue of the period-budgeted category, dated within the approved month.
2. Check the period's Spent figure on the filtered dashboard.

**Expected Result:**
- The entry's hours are added to that period's Spent total.

---

### TC-BGA-014: Time logged outside every approved period counts against the normal category total instead

**User Role:** Member
**Priority:** High
**Steps:**
1. Log a time entry dated in a month that has no period approval for this category.
2. Compare the category's normal (non-period) Spent total before and after, and confirm the period dashboard
   view for other months is unaffected.

**Expected Result:**
- The out-of-period entry counts against the category's normal running total, per the ticket's explicit rule —
  it is never silently dropped nor wrongly attributed to an unrelated period.

---

### TC-BGA-015: Categories that never use periods are unaffected (regression)

**User Role:** Member with **view_budget_dashboard**
**Priority:** High
**Steps:**
1. Use a category that has only ever had plain (non-period) approvals and time entries.
2. Compare its dashboard figures and history before and after this feature's rollout (or against a category
   deliberately never given a period).

**Expected Result:**
- Zero visible or behavioural change — same totals, same history rows, no unexpected Period column/chip
  appears on its rows.

---

### TC-BGA-016: Two different months' figures never blend together

**User Role:** Member with **view_budget_dashboard**
**Priority:** High
**Steps:**
1. Approve and spend hours under Month A and, separately, Month B periods on the same category.
2. Filter the dashboard to Month A, then to Month B.

**Expected Result:**
- Each month's filtered view shows only its own approved/spent/remaining — Month A's spend never appears in
  Month B's figures or vice versa.

---

### TC-BGA-017: Clearing the Period filter shows the category's normal aggregate

**User Role:** Member with **view_budget_dashboard**
**Priority:** Medium
**Steps:**
1. From a filtered period view, clear the Period filter.

**Expected Result:**
- The dashboard reverts to the category's normal (all-time, non-period) approved/spent/remaining, as it worked
  before this feature existed.

---

### TC-BGA-018: History shows a period chip only on period-carrying rows

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. Create one plain approval and one period approval on the same category.
2. View both rows in History.

**Expected Result:**
- Only the period approval's row carries a period chip (naming the month); the plain row looks exactly as
  before.

---

## Workflow Cases

---

### TC-BGA-019: Transfers involving a period-budgeted category still move against the normal total, not the period figure

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. On a category with an active period budget, perform a Transfer (out or in) of hours.
2. Compare the category's normal running total and the period-filtered figures before and after.

**Expected Result:**
- Per the ticket, transfers "stay on the normal budget" — the transfer changes the category's normal total; the
  period's own approved figure for that month is untouched by the transfer.

---

### TC-BGA-020: Undo of a transfer on a period-budgeted category still only affects the normal total

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. Undo the transfer from TC-BGA-019.

**Expected Result:**
- The normal total is restored exactly as in a non-period undo; the period figure remains unaffected throughout.

---

### TC-BGA-021: Alerts/quota checks evaluate the normal budget, not the period budget, for a period-enabled category

**User Role:** Member
**Priority:** Medium
**Steps:**
1. On a category with a period budget that is NOT over its period limit but IS near/over its normal-budget
   quota threshold, log time and observe any alert/quota warning behaviour (or vice versa: period over, normal
   fine).

**Expected Result:**
- Alerts/quota warnings key off the category's normal budget state, per the ticket's explicit statement — not
  the period figure, in either direction.

---

## Permission Cases

---

### TC-BGA-022: Only Manage approved hours (or the decided equivalent) can set a period on an approval

**User Role:** Member without "Manage approved hours"
**Priority:** High
**Steps:**
1. Attempt to open Add Approved Hours (with the Period field) without the permission, via UI and direct
   endpoint.

**Expected Result:**
- Refused (403) the same way a plain, non-period approval would be refused — no separate, weaker gate just for
  the Period field.

---

## Negative Cases

---

### TC-BGA-023: Invalid / malformed period input is rejected

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. Submit Add Approved Hours with a malformed Period value (e.g. invalid date string, out-of-range month, via
   direct form tampering/API) rather than the picker.

**Expected Result:**
- Refused with a clear validation message; nothing is saved.

---

### TC-BGA-024: A period in the past is accepted and reported correctly

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. Set a period for a month already in the past, with time entries already logged in that month.

**Expected Result:**
- Past time entries are correctly attributed to that period's Spent total retroactively (or, if the feature is
  forward-only, a clear message says so — record which behaviour actually ships).

---

### TC-BGA-025: A period in the future is accepted and starts at zero spend

**User Role:** Member with **Manage approved hours**
**Priority:** Low
**Steps:**
1. Set a period for a future month.

**Expected Result:**
- Saved successfully; its Spent total is 0 until time is actually logged in that month.

---

### TC-BGA-026: Removing/clearing a period from an already-saved approval is handled cleanly (if supported)

**User Role:** Member with **Manage approved hours**
**Priority:** Low
**Steps:**
1. Attempt to edit a period-carrying approval to remove its period (if an edit path exists), or confirm no such
   edit path exists and only a new approval can change this.

**Expected Result:**
- Either a clean, correctly-recalculated removal, or — since history is append-only elsewhere in this plugin —
  a clear absence of an edit path, never a half-updated/orphaned period reference. Record which applies.

---

## Evidence Map

| Case ID | Screenshot | Log | Bug reference |
|---------|------------|-----|---------------|
| | | | |
