# User Guide — Redmineflux Budget and Audit

> This file must be read before writing any test case. It describes real end-user behavior and UI flows.
> Reconstructed from production tickets' "How to test" journal notes (RBA-010/011/012/014/017/018/019/020/021/
> 022/023/024) — **not yet independently walked through in a live environment**. Correct against the real UI on
> first execution.

## Getting Started

1. Admin enables the **Budget and Audit** module on a project (Project → Settings → Modules) — a migration
   auto-enables it on existing projects on upgrade.
2. Admin grants the relevant permissions to roles under Administration → Roles and permissions → **Budget and
   Audit** heading (new permissions are never auto-granted — see `rake
   redmineflux_budget_and_audit:permissions`).
3. A user with **Manage approved hours** opens **Budget → Approved hours** to start approving hours per issue
   category.

## Key Screens

- **Budget → Dashboard** (project-level) — category table: Approved / Spent / Remaining / Estimated / Status,
  "Logged by" avatars, Period filter, Export (PDF/CSV).
- **Budget → Approved hours** — Add Approved Hours popup (category, hours, comment, optional month period,
  shows that category's current Estimated/Approved/Spent while you fill it in) + History table below (category
  filter, kind chips, Undo link on transfer rows).
- **Budget → Category locks** — form on top (category, reason, Lock) + list of locked categories below; a role
  with only `lock_budget_category` lands here directly when opening the Budget tab.
- **Budget → Import / export** — download CSV template, upload filled CSV, preview, Confirm; needs "Manage
  approved hours".
- **Budget → Budget rules** — project rule picker: "Block the time entry" vs. warn-only, for when hours exceed
  approved.
- Global **Budget report** (top-level menu, cross-project) — summary cards, portfolio health bar, status filter,
  sortable columns, totals row, Export PDF (with filters honoured in the export).
- **Project Overview** page — "Hours approved per category" card, gated on **View budget dashboard**.
- Redmine's own **Spent time** page — gains an "Estimated time" total column (also when grouped) from this
  plugin's patch.
- **Administration → Plugins** — this plugin's entry's links now open in a new tab.
- **Administration → Roles and permissions** — new "Budget and Audit" permission heading.

## Step-by-Step Workflows

### Workflow 1: Approve hours and watch the dashboard

1. Budget → Approved hours → Add Approved Hours → pick category, enter hours, comment → Save.
2. Budget → Dashboard → the category's Approved/Remaining update; Estimated column and any
   "Estimate above approved" chip reflect the category's open+closed issue estimates.

### Workflow 2: Transfer hours, then undo

1. Budget → Approved hours → Transfer hours → source category, target category, hours, comment → Save (creates
   a "Transfer out" + "Transfer in" pair).
2. On the "Transfer in" row, click **Undo** → confirm in the HTML popup → reverse transfer added, both chips
   show "Reverted"/"Reversal", both category totals restored.
3. Clicking Undo again on the same transfer is refused with a clear message.

### Workflow 3: Lock a category

1. Budget → Category locks → pick category, optional reason → Lock.
2. Try to log time on an issue in that category (or move an issue into it) → refused with a message naming the
   category.
3. Unlock via the list below → confirm in the HTML popup → normal behaviour resumes.

### Workflow 4: Bulk-set budgets via CSV

1. Budget → Import / export → download the CSV template (lists every category + current approved total).
2. Fill `hours_to_add` per row (a negative value reduces) → upload.
3. Preview shows what will change per category and lists every error with its line number (unknown category,
   non-numeric, zero, duplicate, negative result) — Confirm button is hidden while any error exists.
4. Confirm → all rows applied in one transaction, each category gets one history row commented "Imported from
   CSV".

### Workflow 5: Export for a client/manager

1. Budget → Dashboard → Export PDF / Export CSV (category table: approved/spent/remaining/status).
2. Global Budget report (top menu) → apply a status filter → Export PDF → exported rows match the filtered
   screen.
3. A role without the view permission gets 403 on either export link.

### Workflow 6: Move an issue between categories (Block mode)

1. Project rule set to "Block the time entry".
2. An issue already has logged time; try changing its category to one whose remaining approved hours can't
   cover that time → save is refused, message states room left vs. hours that would move.
3. Approve enough hours on the target category first → the same move now succeeds, and the time follows the
   issue (an audit event "time moved" is recorded).
4. With the rule set to Warn instead, the same under-budgeted move always succeeds (category just shows as over
   budget on the dashboard).

## UI Elements Reference

- **Status chips:** "No budget" (red, approved=0 & spent>0), "Locked", "Over budget"/"Estimate above approved".
- **History kind chips:** Adjustment, Transfer in, Transfer out, Reverted/Reversal.
- **Confirmation dialogs:** Unlock and Undo both use an in-page HTML confirmation popup, not a native browser
  `alert()`/`confirm()`.
- **"Logged by"** on the dashboard: round initials avatars + "N people"; clicking opens a list of everyone with
  hours on that category, a share bar, and an "Open in Spent time" link.

## Notes & Known Behavior

- Transfers made **before** the Undo feature shipped (pre-7.0.0) have no Undo link.
- Comment text in the History table is always escaped — pasting HTML/script into a comment must never render
  as markup.
- Hours are compared at hundredths-of-an-hour precision; an issue's moved time exactly equal to a target
  category's remaining budget should be **allowed**, not refused, in Block mode (exact-equality boundary).
- Categories with zero issues/estimates show "—" for Estimated, not a warning chip.
- The Timesheet link-through and "Logged by" people-list are no-ops (plain text, no error) when the Timesheet
  plugin isn't installed or the viewer lacks "View spent time".
