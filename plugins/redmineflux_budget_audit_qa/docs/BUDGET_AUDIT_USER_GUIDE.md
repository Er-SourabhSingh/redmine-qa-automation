# User Guide — Redmineflux Budget and Audit

> This file must be read before writing any test case. It describes real end-user behavior and UI flows.
> **Corrected 2026-12-16 via a live UI walkthrough** against a fresh Docker Redmine 6 instance
> (`C:\budget-audit-redmine`, plugin on `development` branch commit `d85a8eb`) — supersedes the original
> ticket-text reconstruction. Workflows 1–3 and the Budget rules / Import-export / Audit log screens below were
> directly exercised; Workflows 4–6 and some UI Elements Reference items are still ticket-text-derived and not
> yet independently walked through (flagged inline below).

## Getting Started

1. **The Budget and Audit module is checked by default for every new project** (confirmed by creating a fresh
   project — not only auto-enabled on upgrade for existing projects, as the tickets described).
2. **A brand-new project auto-seeds 13 issue categories** (a plugin/core migration, not something a tester needs
   to create manually), matching the "System Component" custom-field values seen on the RBA tickets, e.g.
   "Development - Web Application - Backend", "DevOps - Cloud and Server", "UI/UX - Design & Prototype", etc.
3. Admin grants the relevant permissions to roles under Administration → Roles and permissions → **Budget and
   Audit** heading (new permissions are never auto-granted — see `rake
   redmineflux_budget_and_audit:permissions`). Not yet independently re-verified this session — a fresh install
   had only the default "Non member"/"Anonymous" roles, so this needs a role with Budget permissions created
   first before it can be checked.
4. A user with **Manage approved hours** opens **Budget → Approved hours** to start approving hours per issue
   category.

## Key Screens

- **Budget is a top-level project navigation tab** (Overview / Activity / Issues / **Budget** / Spent time /
  Gantt / Calendar / News / Documents / Wiki / Files / Settings) — **not** a nested icon-sidebar item as
  originally assumed. Under it sits a horizontal sub-nav with six pages: **Dashboard, Approved hours, Import /
  export, Budget rules, Category locks, Budget audit log**.
- **Budget → Dashboard** — header with Export CSV / Export PDF links; six summary cards: **Approved, Spent,
  Remaining, Budget used (%)**, **"At current pace, lasts"** (shows "—" / "no recent time logged" when the
  category has no recent time — not previously documented), and **Categories over budget**; a "Budget by
  category" table (columns: Categories, Approved (h), Spent (h), Estimated (h), Remaining (h), Usage, Status,
  Logged by); an "Overall usage" donut (Approved/Spent/Remaining) — shows "This project has no categories yet."
  only when approved hours across the whole project are still zero, which is an empty-state label, not a real
  defect (confirmed: it renders correctly once any category has approved hours); a "Hours logged per month" bar
  chart (rolling Jul–Dec); a "Recent approvals" panel with a "View all history" link to Approved hours.
- **Budget → Approved hours** — **"Transfer hours"** and **"Add Approved Hours"** buttons, then a **History**
  section below with a **Category filter dropdown** ("All categories" + each of the 13). Add Approved Hours
  dialog fields: **Category*** (searchable combobox), **Approved Hours*** (spinbutton, suffix "h", hint "Enter a
  negative number to reduce the approved hours of the category."), **Period** (combobox: "None (normal budget of
  the category)" or a rolling list of upcoming months, hint explains a month budget counts only that month's
  logged time, separately from the normal budget), **Comment*** (textbox, placeholder "Why are these hours being
  approved?", **255-char live counter**). Selecting a category shows a live hint: "Currently approved: X h ·
  spent: X h · estimated on issues: X h. New approved total: X h." The History table columns are **When, Issue
  category, Type, Change (h), Approved total (h), Comment, Approved by** — confirmed kind chips: "Adjustment",
  "Transfer in"/"Transfer out" (with an **Undo** link only on the destination/"Transfer in" row), and after an
  undo, the original pair gets a second "Reverted" chip and new "Reversal"-chip rows are added (4 rows total per
  undone transfer, not 2).
- **Budget → Category locks** — intro text: "A locked category accepts no new time and no issue moved into it.
  Existing time and approved hours stay as they are." Form: category dropdown (already-locked categories are
  correctly excluded from it), optional "Reason" textbox, Lock button. Locked categories list below as a table
  (Issue category, Reason, Approved by + timestamp, Unlock link) — confirmed via a live lock/unlock-link cycle.
- **Budget → Import / export** — intro text: "Download the CSV (all categories with their current approved
  hours), fill the hours_to_add column (a minus sign reduces) and upload it. You see what will change before
  anything is saved." Download CSV / Choose File / Preview import controls — confirmed present; the actual
  preview/confirm/error-listing flow (Workflow 4 below) has not yet been exercised live this session.
- **Budget → Budget rules** — **three rule groups**, not one (the ticket-derived guide only had the first):
  1. **"When hours exceed the approved hours"** — radio: "Block the time entry" (refused) vs. "Warn only" (saved,
     dashboard shows over budget).
  2. **"Member quotas"** (not previously documented) — radio: "Shared pool" (no personal limits, default),
     "Hard limit" (member cannot exceed their quota), "Soft limit" (allowed, recorded in the audit log).
  3. **"In-app alerts"** (not previously documented) — a "Show in-app alerts" checkbox (checked by default) and
     four fixed threshold labels: 50% "Half used", 75% "Warning", 90% "Almost out", 100% "Fully used".
  A single **Save** button applies all three groups together.
- **Budget → Budget audit log** — intro text: "Every budget change, who made it and when." An **Export CSV**
  link, a **Type** filter with 11 values — confirmed by reading the dropdown: Approved hours changed, Hours
  transferred, Time moved, Time deleted, Quota changed, Rules changed, Alert, Quota exceeded, Category locked,
  Category unlocked, Transfer undone — plus a Category filter and a date-range (From/To) filter with an Apply
  button. Table columns: When, Type, Issue category, By, Member, Hours, Details; paginated ("(1-N/N)" footer).
  Confirmed rows are written live for Category locked, Transfer undone, Hours transferred and Approved hours
  changed events during this walkthrough.
- Global **Budget report** (top-level menu, cross-project, `/budget_report`) — link confirmed present in the
  top nav; its own contents not yet walked through live this session (ticket-text-derived only, see Workflow 5).
- **Project Overview** page — "Hours approved per category" card, gated on **View budget dashboard** — not yet
  re-verified live this session.
- Redmine's own **Spent time** page — gains an "Estimated time" total column (also when grouped) from this
  plugin's patch — not yet re-verified live this session.
- **Administration → Plugins** — this plugin's entry's links now open in a new tab — not yet re-verified live
  this session.
- **Administration → Roles and permissions** — new "Budget and Audit" permission heading — not yet re-verified
  live this session (no non-default role existed yet on the fresh instance to confirm against).

## Step-by-Step Workflows

### Workflow 1: Approve hours and watch the dashboard — **confirmed live**

1. Budget → Approved hours → Add Approved Hours → pick category (e.g. "Development - Web Application -
   Backend"), enter hours (40), comment ("Initial budget for backend work") → Add.
2. History table immediately shows a new row: kind "Adjustment", Change "+40", Approved total "0 → 40".
3. Budget → Dashboard → the category's row updates (Approved 40, Remaining 40, 0% usage, Status "On track");
   the top summary cards update (Approved 40h across 13 categories, Remaining 40h); "Overall usage" donut and
   "Recent approvals" panel both update immediately (no page-reload artifacts observed).
4. Estimated column and any "Estimate above approved" chip reflecting issue estimates — not yet independently
   confirmed this session (no issue with an estimate was created against a categorized issue yet).

### Workflow 2: Transfer hours, then undo — **confirmed live**

1. Budget → Approved hours → Transfer hours → **From category*** (searchable combobox; selecting it shows a
   live hint "Available in the source category: X h (approved X h, spent X h)."), **To category*** (same
   combobox type — note: the already-selected "From" category is **not excluded** from the "To" category list,
   so a same-category transfer can technically be attempted — worth a negative TC), **Hours to transfer***
   (spinbutton), **Comment*** (textbox, placeholder "Why are these hours being moved?", **200-char live
   counter** — note this is a different limit than Add Approved Hours' 255-char comment) → Transfer.
2. Confirmed result: a "Transfer in" row on the destination category (kind chip "Transfer in" + an **Undo**
   link) and a "Transfer out" row on the source category (no Undo link on this row) are both added to History
   with matching timestamps; each row's Comment column is auto-prefixed ("Transfer from X: <comment>" /
   "Transfer to Y: <comment>").
3. Clicking **Undo** on the "Transfer in" row opens a confirm dialog: "Undo this transfer? The hours move back
   and an entry is added to the history." Confirming shows a flash message "The transfer was undone." and:
   - the **original two rows** each gain a second chip reading "Reverted" (e.g. "Transfer in Reverted"),
   - **two new rows** are added with chips "Transfer in Reversal" / "Transfer out Reversal", restoring both
     categories' totals to their pre-transfer values.
   So one transfer+undo cycle leaves **4 History rows total**, not 2 — useful for TC expected-result precision.
4. Clicking Undo again on an already-undone transfer — not yet independently confirmed this session (the Undo
   link's behavior once a transfer is already reverted needs a follow-up check).

### Workflow 3: Lock a category — **confirmed live, fully**

1. Budget → Category locks → pick category, optional reason ("Budget exhausted for this sprint") → Lock.
2. Confirmed: a flash message "<Category> is locked.", the category is removed from the lock form's own
   dropdown (can't double-lock the same category), and a table row appears below with Issue category, Reason,
   "Approved by" (name + timestamp on two lines) and an Unlock link.
3. **Locking does NOT block creating a new issue directly in that category** — confirmed live: a new Bug was
   created with the Category field set to the locked category with no error at all. The intro text's wording
   ("accepts no new time and no issue moved into it") is precise: creation-with-category-preset is allowed,
   only time logging and category *changes into* the locked category are refused. Don't write a TC that expects
   issue creation in a locked category to be blocked — it isn't.
4. **Logging time on an issue in a locked category is refused** — confirmed live: Spent time → New time entry
   shows a live hint ("<Category>: Xh left of Yh approved", present on the form regardless of lock state — a
   previously undocumented UI detail) and submitting shows an error banner: "<Category> is locked. Ask a
   project manager to unlock it." The form is redisplayed with all entered values preserved (hours, activity,
   comment) — nothing is lost, only the submit is refused.
5. Unlock via the list below → confirm dialog: "Unlock "<Category>"? New time can be logged on it again." →
   Unlock → the category's row disappears from the locked-categories table, and is added back to the Lock
   form's dropdown. **Confirmed live:** the previously-refused time entry can now be submitted successfully
   with no error.
6. Moving an existing issue's category into a locked one (as opposed to creating fresh in it) — still **not yet
   independently exercised this session**; per the wording in step 3 this is expected to be refused, unlike
   plain creation, but needs its own dedicated TC/check rather than assuming it behaves like creation does.

### Workflow 3b: Set Budget rules — **confirmed live (form only, not enforcement)**

1. Budget → Budget rules → defaults on a fresh project confirmed as: "Block the time entry" selected, "Shared
   pool" selected, "Show in-app alerts" checked with the fixed 50/75/90/100% thresholds. Save button present.
2. The enforcement behavior of each rule combination (Block vs. Warn, Shared/Hard/Soft quota, alert firing at
   each threshold) has **not** been exercised live this session — this needs dedicated TCs per combination.

### Workflow 4: Bulk-set budgets via CSV — *not yet exercised live this session (ticket-text-derived)*

1. Budget → Import / export → download the CSV template (lists every category + current approved total).
2. Fill `hours_to_add` per row (a negative value reduces) → upload.
3. Preview shows what will change per category and lists every error with its line number (unknown category,
   non-numeric, zero, duplicate, negative result) — Confirm button is hidden while any error exists.
4. Confirm → all rows applied in one transaction, each category gets one history row commented "Imported from
   CSV".

### Workflow 5: Export for a client/manager — *not yet exercised live this session (ticket-text-derived)*

1. Budget → Dashboard → Export PDF / Export CSV (category table: approved/spent/remaining/status).
2. Global Budget report (top menu) → apply a status filter → Export PDF → exported rows match the filtered
   screen.
3. A role without the view permission gets 403 on either export link.

### Workflow 6: Move an issue between categories (Block mode) — **confirmed live**

1. Project rule set to "Block the time entry" (confirmed the default).
2. An issue already has logged time (2h); changing its category to one whose remaining approved hours can't
   cover that time (1h approved, 0 spent) is refused — confirmed live, exact message: "<Target category> has
   only 1h approved and unused, but 2h logged on this issue would move with it. Approve or transfer hours
   first." The edit form is redisplayed with every other field change preserved, only the category move itself
   is rejected (confirmed: the category select still shows the attempted target in the UI, but the underlying
   issue's category did NOT actually change — verified by reopening the edit form and seeing it back at the
   original category).
3. Approve enough hours on the target category first (raised Frontend from 1h to 11h) → the same move now
   succeeds immediately with no further confirmation step, and the time follows the issue. Confirmed in the
   Budget audit log: a "Time moved" row, exact Details text "Issue #<N> moved from <source category> to <target
   category>: <X>.0h follow the issue."
4. With the rule set to Warn instead, the same under-budgeted move always succeeds (category just shows as over
   budget on the dashboard) — **not yet independently exercised this session** (only Block mode, the default,
   was tested).

**Related finding (not a bug, a missing precondition):** a brand-new project has **no trackers enabled** by
default (unlike modules, which do default-enable Budget and Audit — see Getting Started). Visiting
`/issues/new` on a fresh project returns Redmine's own HTTP 500 page: "No tracker is associated to this
project. Please check the Project settings." Enable at least one tracker under Project → Settings → Issue
tracking before any TC that creates an issue. Worth a note in `BUDGET_AUDIT_SCOPE.md`'s environment setup/
provisioning steps, not a plugin defect.

## UI Elements Reference

- **Status chips (Dashboard "Budget by category" table):** confirmed live — "On track" (category within budget,
  e.g. 0% usage), "Not set" (approved=0, no budget configured yet). "No budget"/"Over budget"/"Estimate above
  approved" chip wording not yet independently confirmed (needs a category pushed over 100% usage to verify).
- **History kind chips — confirmed live:** "Adjustment" (plain add/reduce), "Transfer in" / "Transfer out" (one
  each per transfer, only the "in" row carries the Undo link), and after an undo: the original pair gains a
  second "Reverted" chip and two new rows carry "Reversal" chips (so a chip cell can show **two** chips stacked,
  e.g. "Transfer in Reverted").
- **Budget audit log Type filter — confirmed live, exact 11 values:** Approved hours changed, Hours transferred,
  Time moved, Time deleted, Quota changed, Rules changed, Alert, Quota exceeded, Category locked, Category
  unlocked, Transfer undone.
- **Confirmation dialogs:** Lock has no confirmation (submits immediately). Undo transfer uses an in-page
  `alertdialog` ("Undo this transfer? The hours move back and an entry is added to the history.", Cancel /
  "Undo transfer" buttons) — confirmed live. Unlock's confirmation dialog wording not yet independently
  confirmed this session (category was left locked to inspect the audit log).
- **"Logged by"** on the dashboard: column present in the table (confirmed), shows "—" when a category has no
  spent hours yet; the avatars/share-bar/"Open in Spent time" interaction described in the original
  ticket-text has not yet been independently confirmed (needs a category with actual logged time).
- **Spent time / Log time forms show a live budget hint** (not previously documented) — confirmed live: both
  the standalone "New time entry" page and the issue edit form's "Log time" section show a line like
  "<Category>: Xh left of Yh approved" for the issue's current category, updated after Add Approved Hours
  changes. This is present regardless of whether the category is locked.

## Notes & Known Behavior

- **Comment character limits differ by dialog** — confirmed live: Add Approved Hours allows 255 chars, Transfer
  hours allows only 200 chars. Both show a live "N / limit" counter.
- **Transfer hours' "To category" dropdown does not exclude the already-chosen "From category"** — confirmed
  live; a same-category transfer can be attempted through the UI (what happens on submit is untested — worth a
  dedicated negative TC rather than assuming it's refused server-side).
- A transfer+undo cycle produces **4 History rows**, not 2 (2 original + 2 reversal) — confirmed live, important
  for TC expected-result wording; don't assert "History has 1 new row" after an undo.
- The Dashboard's "Overall usage" panel's "This project has no categories yet." text is an **empty-budget-state
  label** (shown only while total Approved across the whole project is 0h), not a real "categories missing"
  condition — confirmed live by adding approved hours and watching the panel switch to the normal donut view.
  Don't file this as a bug; do write a TC asserting the empty-state text appears/disappears correctly.
- **Budget rules has three independent rule groups**, not one: time-exceeds-budget enforcement (Block/Warn),
  **member quotas** (Shared pool/Hard limit/Soft limit — previously undocumented), and **in-app alerts**
  (on/off + fixed 50/75/90/100% thresholds — previously undocumented). All three save together via one Save
  button — a TC changing one group's setting should verify the other two groups' selections are preserved.
- Transfers made **before** the Undo feature shipped (pre-7.0.0) have no Undo link.
- Comment text in the History table is always escaped — pasting HTML/script into a comment must never render
  as markup.
- Hours are compared at hundredths-of-an-hour precision; an issue's moved time exactly equal to a target
  category's remaining budget should be **allowed**, not refused, in Block mode (exact-equality boundary).
- Categories with zero issues/estimates show "—" for Estimated, not a warning chip.
- The Timesheet link-through and "Logged by" people-list are no-ops (plain text, no error) when the Timesheet
  plugin isn't installed or the viewer lacks "View spent time".
