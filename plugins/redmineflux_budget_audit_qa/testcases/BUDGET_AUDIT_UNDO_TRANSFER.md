# Test Cases — Redmineflux Budget and Audit — Undo a Transfer (RBA-022)

> Source: production ticket #132727 (RBA-022, "Undo a wrong transfer of approved hours with one action") —
> journal "Ready for QA" (2026-12-15): "Undo" link on transfers made from 7.0.0 on, adds the reverse transfer
> (history stays append-only, audit event "Transfer undone"); refused when already undone or when the receiving
> hours are already spent; link is in Budget → Approved hours (History); confirmation is an HTML popup, not a
> browser alert; pre-7.0.0 transfers have no Undo link; History shows "Reverted"/"Reversal" chips.
> **Status: executed 2026-12-17/18 — all 12 TCs confirmed.** Automated as
> `automation/tests/BUDGET_AUDIT_UNDO_TRANSFER.spec.ts` (two consecutive clean runs; 11 of 12 TCs run as real
> spec assertions, TC-BGA-147 documented below as a `test.skip` with live evidence since it required a
> `rails runner`-created legacy DB row not reproducible through the app's own UI/API surface).

## Evidence Map

| TC ID | Result | Evidence |
|-------|--------|----------|
| TC-BGA-139 | Pass | Of a transfer pair's two History rows, exactly one (the transfer_in row) carries an Undo link — confirmed by counting Undo links per row. |
| TC-BGA-140 | Pass | Undo creates a reverse transfer pair with comment `"Reverts transfer of 5 h"`; both categories' Approved totals restored exactly (25→30, 5→0). |
| TC-BGA-141 | Pass | Both the original (now-reverted) pair and the new reversal pair carry a second chip alongside the base kind chip, distinct from the pre-undo state. |
| TC-BGA-142 | Pass | Budget audit log contains `"Transfer undone"` naming the actual user ("Redmine Admin"). |
| TC-BGA-143 | Pass | Dashboard reflects the fully-reversed totals for both categories. |
| TC-BGA-144 | Pass | A second undo attempt on an already-undone transfer_group returns flash `"...already undone."`; row count in the affected category unchanged. |
| TC-BGA-145 | Pass | Undo refused once the transferred hours are already spent: flash `"...no longer free..."`; spent hours untouched. |
| TC-BGA-146 | Pass | Direct POST to the undo endpoint as a `viewonly` session (lacks `manage_approved_hours`) returns 403 with `["You are not authorized to access this page."]`. |
| TC-BGA-147 | Pass (`test.skip`, live evidence) | A simulated pre-7.0.0 row (`transfer_group: nil`, created via `rails runner`) rendered in History with no Undo link — confirmed by DOM query. Source: `_history.html.erb`'s Undo link is gated purely by `transfer_group.present?`, naturally excluding pre-migration rows. |
| TC-BGA-148 | Pass | A plain Adjustment (non-transfer) row never gets an Undo link. |
| TC-BGA-149 | Pass | Undoing a transfer whose source category was deleted returns flash `"Category is invalid"` — clean refusal, no crash. |
| TC-BGA-150 | Pass | Neither the original (Reverted) nor the new (reversal) pair's transfer_in row ever offers its own Undo link. |

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: Release 7.0.0 (branch `development`, commit `91e50fd` per ticket)
- Redmine version: (record at execution time — target Redmine 6.x per RBA-017)
- Path: plugins/redmineflux_budget_audit_qa

## Navigation methodology

Budget → **Approved hours** (History). Do not type URLs for the undo action — use the real "Undo" link and its
HTML confirmation popup.

> **A transfer's undo touches live budget totals on two categories at once and is explicitly stated as being
> allowed only ONCE per transfer** — this makes the "already undone" and "receiving hours already spent"
> refusals the two most consequential negative cases in this whole plugin: get either wrong and category totals
> silently diverge from reality with no way back (history is append-only by design, so a bad undo cannot be
> edited away either).

---

## Functional Cases

---

### TC-BGA-139: Undo link appears on a transfer pair made under 7.0.0+, for a user with manage_approved_hours

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Budget → Approved hours → Transfer hours (source category A, target category B, N hours, comment).
2. Open History → locate the resulting "Transfer out" (A) / "Transfer in" (B) pair.

**Expected Result:**
- Both rows appear, correctly linked as a pair.
- An "Undo" link/action is present on the pair (e.g. on the "Transfer in" row, per the dev note).

---

### TC-BGA-140: Confirming Undo via the HTML popup creates the exact reverse transfer and restores both totals precisely

**User Role:** Member with **Manage approved hours**
**Priority:** Critical
**Steps:**
1. Note category A's and category B's Approved totals before the transfer.
2. Transfer N hours from A to B (as TC-BGA-139).
3. Click **Undo** → confirm in the HTML popup (confirm it is an in-page popup, not a native browser
   `confirm()`/`alert()`).

**Expected Result:**
- A reverse transfer (B → A, N hours) is created as new history rows — the original "Transfer out"/"Transfer
  in" rows are **not deleted or edited** (history stays append-only).
- The new reverse-transfer rows carry the auto-comment "Reverts transfer of {N} h" (exact wording/format to
  confirm at execution).
- Category A's and B's Approved totals are restored to **exactly** their pre-transfer values — verify the
  arithmetic precisely (e.g. to the hundredth-of-an-hour), not just "looks back to normal".

---

### TC-BGA-141: History shows distinct "Reverted" and "Reversal" chips after an undo

**User Role:** Member with **Manage approved hours** (or any viewer of History)
**Priority:** Medium
**Steps:**
1. After TC-BGA-140's undo, re-open History.

**Expected Result:**
- The original transfer pair's rows carry a "Reverted" chip.
- The new reverse-transfer pair's rows carry a "Reversal" chip.
- The two chips are visually/semantically distinct — a QA reader must be able to tell which rows are the
  original (now-reverted) transfer vs. which are the reversing entries, purely from the chips.

---

### TC-BGA-142: Audit log records who performed the undo

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Perform an undo as a specific named user.
2. Open the Budget audit log.

**Expected Result:**
- An audit event (e.g. "Transfer undone") is recorded, naming the specific user who performed the undo and a
  timestamp — not generic/blank attribution.

---

## Workflow Cases

---

### TC-BGA-143: Reverse-transfer rows are treated as a normal transfer pair by the rest of the system (reporting, dashboard)

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. After an undo (TC-BGA-140), check the dashboard's Approved figures for categories A and B, and the global
   Budget report.

**Expected Result:**
- Both categories' Approved/Remaining reflect the fully-reversed state correctly everywhere the numbers surface
  (dashboard, report, History totals) — the undo is not a History-only cosmetic change.

---

## Negative Cases

---

### TC-BGA-144: A second Undo attempt on the same (already-undone) transfer is refused with a clear message

**User Role:** Member with **Manage approved hours**
**Priority:** Critical
**Steps:**
1. After TC-BGA-140's successful undo, attempt to click Undo again on the same original transfer pair (if the
   link is still visible) — and separately, attempt to hit the undo action/endpoint directly for that same
   transfer id.

**Expected Result:**
- Refused with a clear message (e.g. "This transfer has already been reverted") — not a silent no-op, not a
  duplicate reverse-transfer, and not a crash.
- Category totals are unaffected by the refused second attempt (no double-reversal).

---

### TC-BGA-145: Undo is refused when the receiving category's transferred hours are no longer available (already spent)

**User Role:** Member with **Manage approved hours**
**Priority:** Critical
**Steps:**
1. Transfer N hours from category A to category B.
2. Log enough time against an issue in category B to spend some or all of those N transferred hours.
3. Attempt to Undo the transfer.

**Expected Result:**
- Refused with a clear message naming the shortfall (e.g. hours already spent and no longer available to pull
  back) — the undo must **not** silently apply and push category B's Remaining negative/into an inconsistent
  state, and must not corrupt B's Spent/Approved figures.
- Category A's and B's totals are completely unchanged by the refused attempt.

---

### TC-BGA-146: A user without "Manage approved hours" gets 403 on the undo action itself, not just a hidden link

**User Role:** Member without **Manage approved hours**
**Priority:** High
**Steps:**
1. As this role, confirm the Undo link is not visible in History.
2. Attempt to invoke the underlying undo action/endpoint directly (bypassing the hidden UI link).

**Expected Result:**
- Link is correctly absent from the UI.
- The direct action/endpoint call is independently refused with 403 — hiding the link in the UI is not the only
  gate; the server-side check must enforce it regardless of how the request arrives.

---

### TC-BGA-147: Transfers made before this feature shipped (pre-7.0.0 data) have no Undo link

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. Identify (or simulate, e.g. via a pre-existing fixture/seed predating this release) a transfer pair created
   before the Undo feature shipped.
2. View its History row.

**Expected Result:**
- No Undo link/action is offered on that older transfer pair — this is a deliberate compatibility boundary
  stated by dev, not a bug, but must be explicitly verified rather than assumed.

---

### TC-BGA-148: Undo on a non-transfer history row (plain Adjustment) is not offered at all

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. View a plain "Adjustment" (add/reduce) history row — not part of any transfer pair.

**Expected Result:**
- No Undo link/action appears on a plain Adjustment row — Undo is specific to transfer pairs per the ticket's
  scope, and must not be offered (or silently mis-apply) on unrelated history row types.

---

### TC-BGA-149: Undo is refused (or correctly unavailable) when the source category was deleted/the pair is otherwise orphaned

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. Transfer hours from category A to B, then remove/rename category A (if the plugin allows category deletion)
   or otherwise break the pairing (e.g. project category reassignment), then attempt Undo on the B-side row.

**Expected Result:**
- Refused with a clear message (not a crash/500) if the source side can no longer be resolved — record the
  exact behavior at execution time; flag as a bug only if it crashes or silently corrupts data rather than
  failing cleanly.

---

### TC-BGA-150: Reverse-transfer rows created by an undo are correctly NOT offered their own Undo link

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. After TC-BGA-140's undo, inspect the new reverse-transfer ("Reversal") rows in History.
2. Check whether an Undo link/action is offered on these reversal rows themselves.

**Expected Result:**
- **Ambiguous in the source ticket — verify and record the actual behavior at execution, then flag explicitly
  if it differs from either reasonable reading:**
  (a) No Undo link is offered on reversal rows (since the spec frames Undo as acting on the *original* transfer
      only, and history must stay append-only — an "undo of an undo" would functionally re-apply the original
      transfer, which is arguably legitimate but is never described in the ticket), **or**
  (b) The reversal pair is itself a normal transfer and therefore does get an Undo link, which would let a user
      "redo" the original transfer by undoing the reversal.
  Whichever the plugin actually does, confirm it does **not** crash, does not allow more than one further
  reversal of the same logical pair without a clear, correct audit trail, and record the finding in
  `docs/BUDGET_AUDIT_MEMORY.md` so it is not re-investigated as new each cycle.

---

## Notes

- TC-BGA-149 and TC-BGA-150 test boundary/edge behavior the ticket does not fully specify — treat any crash,
  silent data corruption, or double-application of a transfer as a bug regardless of which of the two readings
  in TC-BGA-150 the plugin implements; treat a clean, consistent choice of either reading as acceptable (not a
  bug) once confirmed and documented.
