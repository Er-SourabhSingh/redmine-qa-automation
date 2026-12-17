# Test Cases — Redmineflux Budget and Audit — Category Lock

> Source: production ticket RBA-018 (`#132723`) — a category can be locked (accepts no new time, and no issue
> moved into it), with unlock and audit trail (who, when, reason); new `Lock budget category` permission,
> separate from `Manage approved hours`; the lock page is **Budget → Category locks** (form on top, locked-list
> below); Unlock asks via an HTML confirmation popup, not a browser alert. Explicitly **not in scope**: locking
> the whole project; scheduled/automatic locking.
> **Status: authored 2026-12-16, executed 2026-12-16 via `automation/tests/BUDGET_AUDIT_CATEGORY_LOCK.spec.ts`
> — 21/21 Pass (full suite, run twice for stability). See `BUDGET_AUDIT_TRACEABILITY_MATRIX.md` and
> `reports/BGA-Functional-2026-12-16.md` for the per-TC result and full detail.**

## Plugin
- Name: Redmineflux Budget and Audit
- Version: Release 7.0.0 (branch `development`)
- Redmine version: (record at execution time)
- Path: plugins/redmineflux_budget_audit_qa

## Navigation methodology

**Budget → Category locks** (icon sidebar — a role with only `Lock budget category` lands straight here when
opening the Budget tab). Do not type URLs.

---

## Functional Cases

---

### TC-BGA-027: Lock a category with a reason

**User Role:** Member with **Lock budget category**
**Priority:** High
**Steps:**
1. Budget → Category locks → pick a category, enter a reason, click Lock.

**Expected Result:**
- The category appears in the locked list with its reason; a lock icon / "Locked" chip appears on the Budget
  dashboard row for that category and on the Project Overview card.

---

### TC-BGA-028: Lock a category with no reason

**User Role:** Member with **Lock budget category**
**Priority:** Medium
**Steps:**
1. Lock a category leaving the reason field blank.

**Expected Result:**
- Allowed (reason is optional per the ticket) — the category locks with an empty/absent reason shown.

---

### TC-BGA-029: Locked category refuses a brand-new time entry

**User Role:** Member
**Priority:** High
**Steps:**
1. On an issue belonging to the locked category, try to log a new time entry.

**Expected Result:**
- Refused with a clear message naming the category, e.g. "<Category> is locked. Ask a project manager to unlock
  it." Nothing is saved.

---

### TC-BGA-030: Locked category refuses editing an existing time entry on its issues

**User Role:** Member
**Priority:** High
**Steps:**
1. An issue in the locked category already has a time entry logged before the lock. Try to edit that entry
   (e.g. change hours or comment) while the category stays locked.

**Expected Result:**
- The edit is refused with the same lock message — a lock blocks edits on existing entries too, not only brand
  new ones.

---

### TC-BGA-031: Lock refusal applies in Block rule mode

**User Role:** Member
**Priority:** High
**Steps:**
1. With the project's budget rule set to Block, attempt a time entry on an issue in a locked category.

**Expected Result:**
- Refused — same lock message; the lock's own refusal is independent of (and in addition to) Block/Warn mode.

---

### TC-BGA-032: Lock refusal applies in Warn rule mode too

**User Role:** Member
**Priority:** High
**Steps:**
1. Switch the project's budget rule to Warn. Attempt a time entry on an issue in the same locked category.

**Expected Result:**
- Still refused with the lock message. The ticket is explicit that lock "applies in both Block and Warn mode" —
  locking is not merely a stricter flavour of Block that Warn mode bypasses.

---

### TC-BGA-033: Locked category refuses an issue being moved into it

**User Role:** Member
**Priority:** High
**Steps:**
1. Try to change an unrelated issue's category to the locked category (category-move, not time entry).

**Expected Result:**
- Refused with the same lock message; the move does not save.

---

### TC-BGA-034: Unlock restores normal behaviour

**User Role:** Member with **Lock budget category**
**Priority:** High
**Steps:**
1. From the locked list, click Unlock → confirm in the HTML popup.
2. Retry a time entry and an issue-move into the now-unlocked category.

**Expected Result:**
- Unlock succeeds via an in-page HTML confirmation (not a native browser `confirm()`); both the time entry and
  the category move now succeed normally.

---

### TC-BGA-035: Lock and unlock both write audit events with who/when/reason

**User Role:** Member with **Lock budget category**
**Priority:** High
**Steps:**
1. Lock a category with a reason, then unlock it.
2. Open the Budget audit log.

**Expected Result:**
- Two distinct audit events (lock, unlock) recording the acting user, timestamp, and (for the lock event) the
  reason text.

---

### TC-BGA-036: Locking a category does not change existing time entries or approved hours

**User Role:** Member with **Lock budget category**
**Priority:** High
**Steps:**
1. Note a category's current approved/spent/remaining and its existing time entries.
2. Lock it, then compare the same figures and entries.

**Expected Result:**
- No change whatsoever to pre-existing data — locking is purely forward-refusing, never retroactive or
  destructive.

---

## Permission Cases

---

### TC-BGA-037: Lock budget category is a separate permission from Manage approved hours

**User Role:** Member with ONLY "Manage approved hours" (not Lock budget category)
**Priority:** High
**Steps:**
1. Attempt to lock or unlock a category, via UI and direct endpoint.

**Expected Result:**
- Refused (403) — approving hours does not imply the ability to lock/unlock.

---

### TC-BGA-038: A role with only Lock budget category cannot approve hours

**User Role:** Member with ONLY "Lock budget category" (not Manage approved hours)
**Priority:** High
**Steps:**
1. Attempt to add/reduce/transfer approved hours, via UI and direct endpoint.

**Expected Result:**
- Refused (403) — locking does not imply the ability to manage approved hours, confirming the two permissions
  are fully independent in both directions.

---

### TC-BGA-039: A role with only Lock budget category lands directly on Category locks

**User Role:** Member with ONLY "Lock budget category"
**Priority:** Medium
**Steps:**
1. Open the project's Budget tab/menu entry.

**Expected Result:**
- Lands straight on Budget → Category locks (per the ticket's own "How to test" note), not on a dashboard the
  role cannot otherwise use.

---

### TC-BGA-040: A member with no Budget permissions at all sees no lock controls and is refused directly

**User Role:** Member with no Budget and Audit permissions
**Priority:** High
**Steps:**
1. Confirm no "Category locks" menu entry is visible.
2. Send a direct lock/unlock request to the endpoint.

**Expected Result:**
- No UI entry point, and the direct request is refused with 403.

---

## Negative Cases

---

### TC-BGA-041: No whole-project lock or scheduled/automatic lock exists (scope confirmation)

**User Role:** Admin
**Priority:** Low
**Steps:**
1. Search the Budget section and Project Settings for any "lock entire project" control or any scheduling/
   automation option for locking.

**Expected Result:**
- None exists — confirming the ticket's explicit "not in scope" note. This is a documentation/scope check, not
  a defect if absent; it only becomes a finding if such a control is unexpectedly present and half-working.

---

### TC-BGA-042: Locking an already-locked category, and unlocking an already-unlocked one, are handled cleanly

**User Role:** Member with **Lock budget category**
**Priority:** Medium
**Steps:**
1. Lock an already-locked category again (e.g. via a stale page/double-submit).
2. Unlock an already-unlocked category the same way.

**Expected Result:**
- Both are handled gracefully — either idempotently succeeding with no duplicate audit noise, or refused with a
  clear "already locked"/"already unlocked" message. Neither should error, duplicate the lock row, or write a
  misleading audit event.

---

## Evidence Map

| Case ID | Screenshot | Log | Bug reference |
|---------|------------|-----|---------------|
| | | | |
