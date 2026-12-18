# Test Cases — Redmineflux Budget and Audit — Issue-Estimate Rule (block/warn)

> Source: arrived with commit `5e714a5` (pulled 2026-12-18). A project-level setting (`Rules#estimate_check`:
> off/warn/block, default off) implemented in `lib/budget_and_audit/patches/time_entry_patch.rb`. Compares a
> single **leaf** issue's own `estimated_hours` against the sum of time logged on that one issue —
> independent of category/version budgets, and NOT the same feature as the existing dashboard "Estimated vs
> Approved" chip (TC-BGA-081–090, a category-level, non-blocking comparison). Block mode refuses a time entry
> that would push logged hours past the estimate; warn mode allows it but fires a one-time crossing
> notice/e-mail instead of blocking.
> **Status: executed 2026-12-18 — 10/10 Pass.** Automated as
> `automation/tests/BUDGET_AUDIT_ISSUE_ESTIMATE_RULE.spec.ts`.

## Evidence Map

| TC ID | Result | Evidence |
|-------|--------|----------|
| TC-BGA-202 | Pass | 6h on a 5h estimate refused: "exceed the estimate of this issue (5h estimated, 0h already logged)". |
| TC-BGA-203 | Pass | Exactly 5h on a 5h estimate saved. |
| TC-BGA-204 | Pass | 4h then 5h succeed (9h total); a further 2h (11h) refused citing "10h estimated, 9h already logged". |
| TC-BGA-205 | Pass | 12h logged while rule Off, then rule set Block; reducing that entry to 3h still succeeds. |
| TC-BGA-206 | Pass | Parent issue (2h estimate, has a subtask) accepts 5h — leaf-only check confirmed. |
| TC-BGA-207 | Pass | Issue with no estimate accepts a 50h entry regardless of Block mode. |
| TC-BGA-208 | Pass | Moving a 3h entry from issue A onto issue B (1h already logged, 2h estimate) is refused at the model level: "2h estimated, 1h already logged". |
| TC-BGA-209 | Pass | 4h (no event) then +2h crossing to 6h fires one `estimate_exceeded` event: "Issue #N is over its estimate: 6h logged, 5h estimated". |
| TC-BGA-210 | Pass | A further +1h entry while already over (7h total) creates no second event — count stays 1. |
| TC-BGA-211 | Pass | 8h logged over a 5h estimate while rule Off is left untouched after switching to Block; the next 1h attempt is refused. |

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: local checkout commit `5e714a5`
- Redmine version: Redmine 6.0-bookworm (Docker)
- Path: plugins/redmineflux_budget_audit_qa
- Environment: `C:\budget-audit-redmine`, localhost:3020

## Navigation methodology

Project → Budget → Budget rules → "Issue estimate" setting (Off / Warn / Block). Trigger: log time against an
issue that has a positive `estimated_hours` set (Issue → Estimated time field).

---

## Functional Cases

---

### TC-BGA-202: Block mode refuses a time entry that would exceed the issue's estimate

**User Role:** Member with time-logging access
**Priority:** Critical
**Steps:**
1. Set the project's "Issue estimate" rule to Block.
2. Create a leaf issue (no subtasks) with Estimated time = 5h.
3. Log 6h of time against it in one entry.

**Expected Result:**
- The time entry is refused with a validation error: "...exceed the estimate of this issue (5h estimated, 0h
  already logged)." — no time entry is saved.

---

### TC-BGA-203: Block mode allows logging exactly up to the estimate (boundary, not over)

**User Role:** Member with time-logging access
**Priority:** High
**Steps:**
1. With Block mode on and an issue estimated at 5h with 0h logged so far, log exactly 5h in one entry.

**Expected Result:**
- The entry is saved — `logged + new == estimate` is the boundary and must be allowed, not refused (only
  strictly greater-than the estimate is blocked).

---

### TC-BGA-204: Block mode allows a second entry that stays within the estimate, blocks the one that doesn't

**User Role:** Member with time-logging access
**Priority:** High
**Steps:**
1. With Block mode on and an issue estimated at 10h, log 4h (succeeds, 4h now logged).
2. Log a further 5h (succeeds, 9h now logged, still ≤10).
3. Log a further 2h (would total 11h, over the 10h estimate).

**Expected Result:**
- Steps 1 and 2 both succeed; step 3 is refused with the over-estimate error, citing 10h estimated / 9h
  already logged.

---

### TC-BGA-205: Block mode never refuses when reducing an existing entry's hours

**User Role:** Member with time-logging access
**Priority:** Medium
**Steps:**
1. With an issue already over its estimate (e.g. 12h logged against a 10h estimate, created before Block mode
   was turned on, or via Warn mode first), edit one of its time entries to reduce its hours (e.g. from 6h to
   3h).

**Expected Result:**
- The reduction is allowed even though the issue remains over its estimate afterward — the rule only checks
  increases, never blocks a decrease.

---

### TC-BGA-206: Block mode does not apply to a parent issue with subtasks

**User Role:** Member with time-logging access
**Priority:** Medium
**Steps:**
1. With Block mode on, create a parent issue with at least one subtask, give the parent Estimated time = 2h.
2. Log 5h directly against the parent issue.

**Expected Result:**
- The entry is NOT refused — the rule only applies to leaf issues (no subtasks); a parent issue's own
  estimated_hours is not enforced by this check.

---

### TC-BGA-207: An issue with no estimate (or 0) never triggers the rule

**User Role:** Member with time-logging access
**Priority:** Low
**Steps:**
1. With Block mode on, log any amount of time against a leaf issue whose Estimated time field is blank (or 0).

**Expected Result:**
- The entry is never refused by this rule regardless of how much time is logged — a blank/0 estimate means
  there's nothing to compare against.

---

### TC-BGA-208: Moving a logged time entry to a different issue re-checks against the new issue's estimate

**User Role:** Member with time-logging access
**Priority:** Medium
**Steps:**
1. With Block mode on, log 3h against issue A (estimate 10h, within budget).
2. Edit that entry's Issue field to point it at issue B instead (estimate 2h, already has 1h logged — moving
   3h in would total 4h, over).

**Expected Result:**
- The move is refused (re-validated against issue B's own estimate/logged total at the new issue), not
  silently allowed because it was already valid for issue A.

---

### TC-BGA-209: Warn mode allows the entry but fires a one-time crossing notice

**User Role:** Member with time-logging access
**Priority:** High
**Steps:**
1. Set the project's "Issue estimate" rule to Warn.
2. Log time against a leaf issue with a 5h estimate such that the running total crosses from ≤5h to >5h in one
   entry (e.g. 4h logged, then a 2h entry bringing it to 6h).
3. Check the Budget audit log / flash notice / alert e-mail (if `email_alerts?` is on) for an estimate-crossing
   notice.

**Expected Result:**
- The 2h entry is saved (not blocked); a notice/event is recorded with text equivalent to "Issue #<N> is over
  its estimate: 6h logged, 5h estimated."

---

### TC-BGA-210: Warn mode's crossing notice fires only once per crossing, not on every subsequent over-estimate entry

**User Role:** Member with time-logging access
**Priority:** Medium
**Steps:**
1. From TC-BGA-209's state (already over estimate), log a further 1h entry on the same issue (still over,
   just more over).

**Expected Result:**
- No second notice/alert fires for this further entry — the notice is a one-time transition (before ≤ estimate,
  after > estimate), not a repeat-every-time-over signal. (If usage later drops back under the estimate and
  then crosses again, record whether that re-fires — not assumed either way without observing it.)

---

## Permission / Scope Cases

---

### TC-BGA-211: Switching the rule from Off to Block mid-project applies to the very next time entry, not retroactively

**User Role:** Admin (rule config) + Member with time-logging access
**Priority:** Medium
**Steps:**
1. With the rule Off, log time on an issue until it is already over its own estimate (e.g. 8h logged against a
   5h estimate).
2. Switch the project's rule to Block.
3. Attempt to log 1 more hour on that same already-over-estimate issue.

**Expected Result:**
- The already-over-estimate hours logged while the rule was Off are left untouched (no retroactive removal/
  flag). The new attempt in step 3 IS refused, since the check runs fresh on every new save regardless of how
  the issue got to its current state.
