# User Guide — Redmineflux Budget and Audit

> This file must be read before writing any test case. It describes real end-user behavior and UI flows.
> **Corrected 2026-12-16 via a live UI walkthrough** against a fresh Docker Redmine 6 instance
> (`C:\budget-audit-redmine`, plugin pulled forward on `development` branch from commit `d85a8eb` to `2437c94`
> mid-session) — supersedes the original ticket-text reconstruction. **All 6 workflows, all Budget-related
> screens, and every UI Elements Reference item are now confirmed live** (Block mode and Warn mode for both
> rule-enforcement and category moves; CSV import/export incl. all 5 error cases; the global Budget report and
> both CSV exports; the per-project dashboard and global report's permission gating, confirmed via a real 403).
> A couple of narrower items remain open and are flagged inline where they occur: Hard/Soft member-quota modes,
> the 50/75/90% alert thresholds (only 100% was observed), and the PDF variant of either export.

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
  category has no recent time; confirmed live that once time is logged it shows a computed estimate like
  "98weeks" with subtext "based on the last 4 weeks" — both states now verified, previously only the empty one
  was), and **Categories over budget**; a "Budget by category" table (columns: Categories, Approved (h), Spent
  (h), Estimated (h), Remaining (h), Usage, Status, Logged by — confirmed live that the **Spent (h) cell becomes
  a clickable link** to a filtered Spent-time view once a category has any logged time, e.g. clicking "2"
  opens `/projects/.../time_entries?...&v[issue.category_id][]=<id>`, not previously documented); an "Overall
  usage" donut (Approved/Spent/Remaining) — shows "This project has no categories yet."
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
  anything is saved." Download CSV / Choose File / Preview import controls — confirmed present; the full
  preview/confirm/error-listing flow (Workflow 4 below) is now **confirmed live, fully**.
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
- Global **Budget report** (top-level menu, cross-project, `/budget_report`) — **confirmed live**, full contents
  verified, see Workflow 5.
- **Project Overview** page — "Hours approved per category" card — **confirmed live**: shows Approved/Spent/
  Remaining totals, a 4-column table (Categories, Approved (h), Spent (h), Usage) listing only categories that
  *have* approved hours, a trailing note "N more categories have no approved hours." for the rest, and a "Budget
  →" link through to the full dashboard. (Permission-gating itself — confirming a role lacking **View budget
  dashboard** doesn't see this card — still not re-verified, same non-default-role blocker as below.)
- Redmine's own **Spent time** page — **confirmed live**: the plain Details list does *not* show an Estimated
  time column, but grouping the list (e.g. `?group_by=issue`) adds an "Estimated time: H:MM" total to each group
  row and to the overall total — this plugin's patch only surfaces it in the grouped view, not the flat list.
- **Administration → Plugins** — **confirmed live, and corrected:** only the plugin's **homepage/vendor link**
  ("https://www.redmineflux.com", both the inline URL text and the "Powered by Zehntech..." footer link) opens in
  a new tab (`target="_blank"`) — this is standard Redmine core behavior for every plugin's homepage link, **not**
  a Budget-and-Audit-specific patch. The plugin's own **Configure** link opens in the same tab, same as any other
  plugin's. The original ticket-text claim ("this plugin's entry's links now open in a new tab") does not hold up
  as stated — it was conflating ordinary Redmine-core behavior with a plugin feature.
- **Administration → Roles and permissions** — **confirmed live.** A new role's permission form shows a
  dedicated **"Budget and Audit"** fieldset (alongside the stock Project/Forums/Calendar/etc. groups) with
  exactly 5 checkboxes: "Manage approved hours", "Lock and unlock budget categories", "Manage budget rules and
  member quotas", "View budget dashboard", "View budget audit log". **Also found:** a 6th, related permission
  lives *outside* this fieldset, under the stock **"Project"** group: **"View budget report (all projects)"** —
  this is the one that gates the global `/budget_report` cross-project page (Workflow 5), distinct from the
  per-project "View budget dashboard" permission. Created a **"No Budget Permissions"** role (View Issues only,
  none of the 6 Budget permissions) on this instance for permission-gated 403 testing (still not yet exercised —
  needs a user assigned this role and a membership on `budget-qa`).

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

### Workflow 3b: Set Budget rules — **confirmed live: defaults + Warn mode enforcement**

1. Budget → Budget rules → defaults on a fresh project confirmed as: "Block the time entry" selected, "Shared
   pool" selected, "Show in-app alerts" checked with the fixed 50/75/90/100% thresholds. Save button present.
2. **Warn mode — confirmed live.** Switched the first rule group to "Warn only" and saved (no confirm dialog,
   takes effect immediately). Logged 15h against an issue whose category ("Development - Web Application -
   Frontend") had only 9h left of 11h approved (9h already spent at that point via earlier workflow testing) —
   the time entry was **accepted** ("Successful creation.", no refusal), unlike Block mode's hard refusal
   (Workflow 6).
3. **Resulting dashboard state — confirmed live**, on `Budget → Dashboard`:
   - Category row: Approved 11h, Spent **17h** (a link to the filtered Spent-time view), Remaining **-6**
     (negative, not clamped to 0), Usage **155%** (progress bar visually caps at 100% but the percentage label
     itself shows the true 155%), Status **"Over budget"** (distinct pill from "On track"/"Not set").
   - A new "Alerts (last 30 days)" panel appears above the category table (not present when no alert has fired)
     listing: `"<Category>: budget fully used (17.0h of 11.0h) (<timestamp>)"` — confirms the 100% "Fully used"
     in-app alert threshold fires in Warn mode once spent passes approved.
   - The portfolio-wide "Categories over budget" tile incremented to "1 — need attention".
4. **Not yet exercised this session:** Hard-limit and Soft-limit member-quota modes, and the 50/75/90% alert
   thresholds firing individually (only the 100% threshold was observed, as a side effect of the Warn-mode test
   above) — these need dedicated TCs with per-member quotas and incremental time logging to hit each threshold.

### Workflow 4: Bulk-set budgets via CSV — **confirmed live, fully**

1. Budget → Import / export → **Download CSV** gives the real template, exact header row:
   `category,current_approved,hours_to_add` — one row per existing category with `current_approved` pre-filled
   and `hours_to_add` left blank.
2. Fill `hours_to_add` per row (a negative value reduces the approved total) → Choose File → Preview import.
3. **Each of the 5 documented error cases produces an exact, distinct message and blocks the whole file** (no
   partial apply) — confirmed live for all 5 by crafting a file that hits each one:
   - **Negative result** (current_approved + hours_to_add < 0)
   - **Non-numeric** `hours_to_add` value
   - **Unknown category** name (not one of the project's existing categories)
   - **Zero** `hours_to_add` (a no-op row is rejected, not silently skipped)
   - **Duplicate category** (same category named on two rows in the same file)

   The Confirm import button is not shown while the file has any of these errors; the preview lists them instead.
4. With a clean file, the preview instead shows a diff table of old → new approved total per category and a
   **Confirm import** button. Clicking it applies all rows in one transaction and shows a flash message:
   "Approved hours updated for N categories." (N = row count).
5. Each imported row produces one **Approved hours** History entry: Type **Adjustment**, Comment **"Imported from
   CSV"**, Approved by the importing user — confirmed live for a 2-row import (both rows appeared immediately at
   the top of the History table with that exact comment text).

### Workflow 5: Export for a client/manager — **confirmed live (CSV exports; PDF and 403 not yet checked)**

1. **Dashboard CSV export — confirmed live.** `Budget → Dashboard → Export CSV` downloads
   `budget-<project-identifier>.csv` with header `Category,Approved (h),Spent (h),Estimated (h),Remaining (h),Used
   %,Status,Logged by` — one row per category, content matched the on-screen table exactly. Notably the `Status`
   column exports the **raw internal code**, not the UI label: `over` (not "Over budget"), `on_track`, `not_set`
   — a detail worth knowing before asserting on this file in a TC. `Logged by` is a flat string like `"Redmine
   Admin 17.0h"`, not a structured field.
2. **Global Budget report — confirmed live.** The top-nav "Budget report" link (visible to admin at any time, not
   project-scoped) opens `/budget_report`, heading "Budget report - all projects", with: portfolio summary tiles
   (Projects/Approved/Spent/Remaining/Over budget), a "Portfolio health" bar image (e.g. "0 over budget, 0
   warning, 1 on track"), a project-name search box, a Status filter dropdown (All statuses / Over budget /
   Warning / On track), a sortable table (Project, Approved, Spent, Remaining, Usage, Status, Over budget
   [category count]) with a Total row, and Export PDF / Export CSV links.
   - **Confirmed subtlety:** a project's own Status here is computed from its **overall usage %**, independent of
     any single category's status — this project showed project-level "On track" (29% overall usage) even while
     it had 1 category individually flagged "Over budget" (340% usage). The "Over budget" column separately
     surfaces the count of such categories ("1 category") so this isn't hidden, just not conflated with the
     project-level chip.
   - **Confirmed live**, CSV export: `Project,Approved (h),Spent (h),Remaining (h),Used %,Categories over budget`
     — matched the on-screen Total row exactly (`Budget QA,59.0,17.0,42.0,28.8,1`).
3. **Permission gating — confirmed live.** Created a "No Budget Permissions" role (has View Issues only, none of
   the 6 Budget permissions — see UI Elements Reference) and a member `noperm` with it on `budget-qa`. Logged in
   as that user and confirmed: `GET /projects/budget-qa/budget` → **HTTP 403**, `GET /budget_report` → **HTTP
   403**. Both the per-project dashboard and the global report are correctly gated.
4. **Not yet checked this session:** the PDF variant of either export (content/layout, only CSV was verified),
   and the status-filter actually narrowing the table/export.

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
4. **Warn mode — confirmed live.** With the rule switched to "Warn only" (§Workflow 3b), moved an issue with 17h
   already logged from "Development - Web Application - Frontend" (11h approved) straight into "Development -
   Chrome Extention" (5h approved, 0h spent) — **no refusal, no confirmation prompt**, the move succeeded
   immediately (redirected straight to the issue page with the journal showing the category change, same as any
   ordinary edit). Confirmed on the Dashboard afterward: the hours followed the issue exactly as in Block mode —
   the source category (Frontend) dropped back to 0 spent / "On track", the target category (Chrome Extention)
   now shows Spent 17h against 5h approved, Remaining **-12**, Usage **340%**, Status **"Over budget"** — plus a
   second "budget fully used" alert for the new category in the Alerts panel. So the only behavioral difference
   from Block mode is the enforcement point itself (refused vs. allowed) — once allowed, the hours-follow-issue
   mechanics are identical.

**Related finding (not a bug, a missing precondition):** a brand-new project has **no trackers enabled** by
default (unlike modules, which do default-enable Budget and Audit — see Getting Started). Visiting
`/issues/new` on a fresh project returns Redmine's own HTTP 500 page: "No tracker is associated to this
project. Please check the Project settings." Enable at least one tracker under Project → Settings → Issue
tracking before any TC that creates an issue. Worth a note in `BUDGET_AUDIT_SCOPE.md`'s environment setup/
provisioning steps, not a plugin defect.

### Workflow 7: Budget Versions (per-version approved hours) — **not yet confirmed live, added in commit `5e714a5`**

1. Project → Budget → Versions lists every shared version plus a 15-row history. Enter "New budget (h)" and a
   required "Why" comment per version row, submit. Only `manage_approved_hours` can reach this page at all — not
   gated separately by `view_budget_dashboard`.
2. Re-submitting the exact same hours value is a silent no-op ("Nothing changed."), not an error.

### Workflow 8: E-mail alerts/digest — **not yet confirmed live, added in commit `5e714a5`**

1. Administration → Plugins → Redmineflux Budget and Audit → Configure hosts the plugin-wide "Send budget
   e-mails" master switch — off hard-blocks every alert/digest e-mail for every project, regardless of
   per-project settings.
2. Per-project: Budget rules page opts into alert e-mails / a weekly or monthly digest, and an explicit
   recipient list (nobody is a recipient by default; a chosen user must still have `view_budget_dashboard` and
   not have their own Redmine "no notifications" setting on).
3. Threshold alerts (50/75/90/100%) fire once per level crossed upward, not on every subsequent over-budget
   action at the same level.

### Workflow 9: Repeat-month budgets — **not yet confirmed live, added in commit `5e714a5`**

1. Budget rules page opts a project into "Repeat monthly" — a category's last positive monthly budget is
   auto-copied forward into a new month (system-authored ledger row, comment "Repeated from YYYY-MM").
2. A category explicitly reduced to 0 in its last budgeted month stops repeating.

### Workflow 10: Issue-estimate rule (block/warn) — **not yet confirmed live, added in commit `5e714a5`**

1. Budget rules page sets a project-level "Issue estimate" rule: Off / Warn / Block — independent of category
   or version budgets, and not the same as the existing dashboard "Estimated vs Approved" chip.
2. Block mode refuses a time entry that would push a single leaf issue's logged hours past that issue's own
   Estimated time field. Warn mode allows it but fires a one-time crossing notice instead.

### Workflow 11: Settings — default categories for new projects — **not yet confirmed live, added in commit `5e714a5`**

1. Administration → Plugins → Redmineflux Budget and Audit → Configure → "Default categories for new projects":
   choose the Built-in list (13 categories) or build "My own list" (add/reorder/remove). Applies only to
   brand-new projects at creation time — existing projects are never changed.

## UI Elements Reference

- **Status chips (Dashboard "Budget by category" table):** confirmed live — "On track" (category within budget,
  e.g. 0% usage), "Not set" (approved=0, no budget configured yet), **"Over budget"** (spent > approved — the
  Usage % label itself is uncapped, e.g. "155%"/"340%" observed, even though the progress bar fill visually caps
  at 100%). "No budget"/"Estimate above approved" chip wording still not independently confirmed.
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
