# Test Cases — Redmineflux Budget and Audit — Approved Hours History

> Source: production ticket RBA-012 (`#132717`) — category filter, shortened comments with tooltip, consistent
> look with the dashboard, moved under the new Budget sidebar.
> **Status: authored 2026-12-16. Not yet executed — this plugin has not yet been installed anywhere in this
> repo; these cases are written from the ticket's own "What should happen" / "Ready for QA" journal text ahead
> of the first real execution, per this repo's automation-first workflow.**

## Plugin
- Name: Redmineflux Budget and Audit
- Version: Release 7.0.0 (branch `development`)
- Redmine version: (record at execution time)
- Path: plugins/redmineflux_budget_audit_qa

## Navigation methodology

**Budget → Approved hours** (icon sidebar — needs **Manage approved hours**). Do not type URLs. The old
**Project Settings → Approved hours** tab is gone as of this release; its History table lives here now, below
the Add/Transfer popups.

---

## Functional Cases

---

### TC-BGA-001: Category filter narrows the History table to one category

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Open Budget → Approved hours with at least two categories having history rows.
2. Pick one category in the searchable filter dropdown above the table.

**Expected Result:**
- Only that category's rows are shown; the URL carries `?history_category=<id>`.

---

### TC-BGA-002: Clearing the category filter shows all rows again

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. From TC-BGA-001's filtered state, clear the filter (select "All"/blank).

**Expected Result:**
- The full, unfiltered History table returns, with every category's rows.

---

### TC-BGA-003: Filter is kept across pagination

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Filter by a category with enough history rows to span 2+ pages.
2. Go to page 2.

**Expected Result:**
- Page 2 still shows only the filtered category's rows, and `?history_category=` stays in the URL.

---

### TC-BGA-004: Long comments are shortened with the full text in a tooltip

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. Create a history row (adjustment) with a long (200+ character) comment.
2. View it in the History table; hover the shortened text.

**Expected Result:**
- The cell shows a 1–2 line truncated comment; hovering reveals the full original text in a tooltip, not cut
  off or lost.

---

### TC-BGA-005: Kind chips and +/- colours match the dashboard's visual language

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. Produce one of each history kind: Adjustment (add), Adjustment (reduce), Transfer out, Transfer in.
2. Compare each row's chip label/colour and the +/- sign colouring against the same vocabulary used on the
   Budget dashboard.

**Expected Result:**
- Chip text and colour (e.g. green for an increase, red for a decrease/outflow) are visually and textually
  consistent with the dashboard, not a separate ad-hoc scheme.

---

### TC-BGA-006: Dashboard "Recent approvals" shows only the latest 3, with a link to full history

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. Create 5+ history rows across one or more categories.
2. Open the Budget dashboard's "Recent approvals" panel.

**Expected Result:**
- Exactly the 3 most recent rows are shown, newest first, with a "View all history" link.
- Following that link lands on Budget → Approved hours (History), matching the same data in full.

---

## Permission Cases

---

### TC-BGA-007: Only Manage approved hours can open the History page

**User Role:** Member without "Manage approved hours"
**Priority:** High
**Steps:**
1. As a role lacking the permission, try to reach Budget → Approved hours via the menu, then by direct URL.

**Expected Result:**
- No menu entry is shown, and the direct URL request is refused (403), not silently empty.

---

### TC-BGA-008: The old Project Settings → Approved hours tab no longer exists

**User Role:** Admin
**Priority:** Low
**Steps:**
1. Open Project → Settings for a project with this module enabled.
2. Look for a separate "Approved hours" settings tab, and also try its old-style direct URL if known from a
   pre-upgrade environment.

**Expected Result:**
- No such tab remains in Settings — History management lives only under Budget → Approved hours now. A lingering
  old URL should not expose a second, inconsistent copy of this page.

---

## Negative Cases

---

### TC-BGA-009: Comment text is always HTML-escaped (stored-XSS negative)

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Add an approved-hours adjustment whose comment contains a script tag, e.g.
   `<script>alert('history-xss')</script>`, and HTML markup such as `<b>bold</b>`.
2. View the row in the History table, and hover it to see the tooltip.

**Expected Result:**
- The payload renders as inert literal text in both the shortened cell and the full tooltip — no script
  executes, no markup is interpreted. This is the single most important negative case in this suite: a history
  log is read by every manager who opens this page.

---

### TC-BGA-010: Filtering by a category with zero history rows gives a clean empty state

**User Role:** Member with **Manage approved hours**
**Priority:** Low
**Steps:**
1. Create a brand-new category with no approved-hours activity yet.
2. Filter the History table by it.

**Expected Result:**
- A clean "no history" empty state is shown — not an error, not a stale/previous category's rows left on
  screen.

---

## Evidence Map

| Case ID | Screenshot | Log | Bug reference |
|---------|------------|-----|---------------|
| | | | |
