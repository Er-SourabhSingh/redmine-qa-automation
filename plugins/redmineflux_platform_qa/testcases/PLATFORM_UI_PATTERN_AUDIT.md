# UI-Pattern Audit — Redmineflux Platform (all 7 consumer plugins)

> Scope decided with the user 2026-12-11: audit every consumer plugin's screens for a Platform-owned shared
> entity (Teams, Departments, Organizations, Contacts, Organization Contact Links, Holiday Schemes, Holidays,
> Leave Types, Leave Policy Bands, Leave Band Assignments, Leaves) and confirm each one correctly **defers**
> to Platform's own canonical screen (redirect, or a read-only consumption of Platform's data) instead of
> re-implementing full CRUD for that entity — the same pattern `BUG-PLT-037` through `BUG-PLT-047` (and
> several bugs since) were originally about. Visual/layout consistency (header/breadcrumb/modal-button
> styling) is **out of scope** here — that is already covered by `PLATFORM_VOCABULARY_AND_LABELS.md`
> (TC-PLT-107–109, `BUG-PLT-007` closed).
>
> This is **not** a re-discovery pass — every one of the deferral bugs found earlier this cycle (037, 038,
> 039, 040, 041, 044, 045, 046) is already closed, and the plugin source itself now visibly documents the
> fixed pattern: a shared `rf_platform_rail_link` nav helper is used consistently across every consumer
> plugin's sidebar partial, each call site carrying an explanatory comment citing the bug number that drove
> it. This audit's job is to **verify that documented state is still true, live**, build a single
> screen-by-screen inventory that didn't exist as one artifact before, and catch anything that regressed or
> was missed.
>
> Environment: real production-dump stack `redmine v6 - platform` (`redmine6platform-redmine-1`,
> `localhost:3013`), the standing environment for ticket #130153/#130154 work this cycle. All 6 installed
> consumer plugins (CRM, Helpdesk, Invoice, Shift Management, Timesheet, Workload) present;
> `redmineflux_knowledgebase` is not installed here and is out of scope for this audit anyway (see TC-PLT-410).
>
> Method per plugin: (1) read the plugin's own sidebar/nav partial source for every reference to a Platform
> shared-entity model/table; (2) read the matching controller action to confirm an `index`-class action that
> should defer actually redirects (`redirect_to rf_platform_list_path(...)` or equivalent) rather than
> rendering its own list/form; (3) live-`curl` (authenticated, cookie-jar session as admin) every such route
> and confirm the actual HTTP response (302 + `Location` header) matches what the source says; (4) distinguish
> a genuine violation (full own CRUD for a Platform-owned entity) from a legitimate plugin-owned extension
> (e.g. Helpdesk's own Prepaid Support Hours tab on an Organization, Invoice's own Team Rates feature,
> Workload's own Skills catalog) — the latter are expected and not flagged.

## Test case IDs

Continuing the `TC-PLT-` sequence (CLAUDE.md §4a) — max before this suite: TC-PLT-403.

| # | Plugin | TC ID | Result |
|---|--------|-------|--------|
| 1 | CRM | TC-PLT-404 | PASS |
| 2 | Helpdesk | TC-PLT-405 | PASS |
| 3 | Shift Management | TC-PLT-406 | PASS |
| 4 | Workload | TC-PLT-407 | PASS |
| 5 | Timesheet | TC-PLT-408 | PASS |
| 6 | Invoice | TC-PLT-409 | PASS |
| 7 | Knowledgebase | TC-PLT-410 | PASS (confirmed out of scope) |

---

### TC-PLT-404 — CRM: Contacts/Organizations deferral

**Result (2026-12-11, PASS):**

`shared/_crm_navigation.html.erb` has **zero** nav entries for Team/Department/Organization/Contact/Holiday/
Leave — CRM's own navigation doesn't surface these at all, consistent with it having no native screens left
to defer from (the prior cycle's consolidation already redirected CRM's native `/contacts`/`/companies`
routes to Platform, confirmed again here). Live-verified both index routes:

- `GET /contacts` → `302`, `Location: /redmineflux_platform/list/contacts?from=redmineflux_crm`
- `GET /companies` → `302`, `Location: /redmineflux_platform/list/organizations?from=redmineflux_crm`

`crm_activities/new.html.erb`/`new_platform.html.erb` and `deals/_form.html.erb` reference Platform's Contact
model only to **consume** it (pre-filled/linked Contact on an Activity or Deal, per `PLATFORM_ORGANIZATION_
CONTACT_CROSS_PLUGIN_FLOW.md` TC-299/TC-311) — not a duplicate CRUD screen. No violation found.

### TC-PLT-405 — Helpdesk: Organizations deferral + own Prepaid Support Hours extension

**Result (2026-12-11, PASS):**

`rf_organizations_controller.rb`'s `index` action explicitly redirects
(`redirect_to rf_platform_list_path('organizations', ...)`) with a comment: "ORGANIZATIONS ARE LISTED ON THE
PLATFORM. One organization record, one list — the platform's." Live-verified:

- `GET /rf_organizations` → `302`, `Location: /redmineflux_platform/list/organizations?from=redmineflux_helpdesk`

`rf_organizations_controller.rb`'s `show` action is a genuinely distinct, plugin-owned screen (Prepaid
Support Hours ledger/top-up — already fully exercised live in the 2026-10-15 session, see
`PLATFORM_HANDOFF.md`), not a duplicate of Platform's own Organization detail view — correctly not flagged.
`rf_customers`/Helpdesk's own "Customer" entity is a separate, Helpdesk-owned model (distinct from Platform's
shared Contact), legitimately out of this audit's scope. The sidebar's Holidays nav item is a link only (no
list, no count — comment cites `BUG-PLT-046` by number), confirmed still true.

### TC-PLT-406 — Shift Management: Teams/Departments/Holidays/Holiday Schemes/Leave deferral

**Result (2026-12-11, PASS):**

`sm_shared/_sidebar.html.erb` uses `rf_platform_rail_link` for all 4 entity groups (Leaves, Holiday Schemes,
Teams/Departments), each with an explanatory comment ("THE ONE LEAVE SCREEN", "THE ONE HOLIDAY SCREEN").
`config/routes.rb` declares `index`/`show`-only (read) actions for `holidays`, `holiday_schemas`, `teams`
(no `new`/`edit`/`destroy` at the top-level, non-API scope), with comments confirming CRUD belongs to the
platform. Live-verified all 5 routes under the `/shift_management` scope:

- `GET /shift_management/teams` → `302` → `/redmineflux_platform/teams?from=redmineflux_shift_management`
- `GET /shift_management/departments` → `302` → `/redmineflux_platform/list/departments?from=redmineflux_shift_management`
- `GET /shift_management/holidays` → `302` → `/redmineflux_platform/list/holidays?from=redmineflux_shift_management`
- `GET /shift_management/holiday_schemas` → `302` → `/redmineflux_platform/list/holiday_schemes?from=redmineflux_shift_management`
- `GET /shift_management/leave` → `302` → `/redmineflux_platform/list/leaves?from=redmineflux_shift_management`

`sm_reports/_tab_holiday.html.erb`/`_tab_leave.html.erb` are read-only report tabs displaying Platform data
(not CRUD), consistent with the design. Leave Balances (`leave_balances` resources, full CRUD) is Shift
Management's own feature, gated by its own `EntryAccess.leave_balances_manageable?` permission, not a
Platform-owned entity — correctly out of scope. No violation found.

### TC-PLT-407 — Workload: Teams/Leaves deferral

**Result (2026-12-11, PASS):**

`layouts/_sidebar.html.erb` uses `rf_platform_rail_link` for both Teams and Leaves, with a comment
documenting the history directly: "`rf_platform_teams` is a shared table and this plugin kept a second list
over it, so a reader had two Teams screens... now points straight to the platform's list." `routes.rb`
declares `rf_teams` as `index`/`show`-only (its own per-team page, reached from the list, is Skills/capacity —
a genuinely distinct Workload-owned feature, gated by its own permission per `BUG-PLT-042`'s fix). Live-
verified:

- `GET /rf_teams` → `302` → `/redmineflux_platform/teams?from=redmineflux_workload`
- `GET /rf_leaves` → `302` → `/redmineflux_platform/list/leaves?from=redmineflux_workload`

`rf_skills` (Workload's own skill catalog, not a Platform shared entity) and `rf_workloads` (Workload's own
core feature) are correctly out of scope. No violation found.

### TC-PLT-408 — Timesheet: Teams deferral

**Result (2026-12-11, PASS):**

`redmineflux_timesheet/_sidebar.html.erb` uses `rf_platform_rail_link` for Teams, with the same cross-
reference comment as Workload's fix. `routes.rb`'s `rf_teams` (path `teams`, under `namespace :timesheet`) is
`index`/`show`/`new`-only at the top level — `new` exists only for the Approval Schema assignment flow (this
plugin's own feature on top of a Platform team), not full Team CRUD. Live-verified:

- `GET /timesheet/teams` → `302` → `/redmineflux_platform/teams?from=redmineflux_timesheet`

No violation found.

### TC-PLT-409 — Invoice: Contact/Organization consumption, Team Rates own-feature check

**Result (2026-12-11, PASS, cross-referenced):**

Invoice has no sidebar nav entries for Team/Department/Organization/Contact/Holiday/Leave at all — it
consumes Platform's Contact data only via the per-project Billing Settings tab (already confirmed working,
`PLATFORM_ORGANIZATION_CONTACT_CROSS_PLUGIN_FLOW.md` TC-305/TC-312), not through any native list/CRUD screen
of its own. The sidebar's "Team rates" item (`invoices/_sidebar.html.erb`) is Invoice's own billing-rate-
per-team feature (`team_rates_controller`), not a duplicate of Platform's Team CRUD — correctly not flagged.
No violation found; no new live verification needed beyond the already-executed TC-305/TC-312 this
cross-references.

### TC-PLT-410 — Knowledgebase: confirmed out of scope

**Result (2026-12-11, PASS):**

`redmineflux_knowledgebase` does not read or own any Platform shared entity — confirmed both by this cycle's
own combo-matrix testing (TC-PLT-376, TC-PLT-401–403: Knowledgebase's only cross-plugin-relevant behavior is
its project-module-gated `/projects/:id/knowledgebase` route, unrelated to Teams/Organizations/Contacts/
Holidays/Leaves) and by `PLATFORM_SCOPE.md`'s own note that Knowledgebase doesn't depend on Platform. Zero
screens to audit for this plugin under this audit's scope.

---

## Summary

All 7 consumer plugins (CRM, Helpdesk, Invoice, Shift Management, Timesheet, Workload, Knowledgebase) audited
for the Platform-deferral UI pattern — **0 new bugs found**. Every nav item and index-class controller action
that touches a Platform-owned shared entity correctly redirects to Platform's own canonical screen (live-
verified via authenticated `curl`, not just source reading), matching the plugin source's own documented
intent (every call site carries a comment, several citing the exact bug number that originally drove the
fix). Every plugin-owned extension found alongside a shared entity (Helpdesk's Prepaid Support Hours, Shift
Management's Leave Balances, Workload's Skills/capacity, Timesheet's Approval Schema assignment, Invoice's
Team Rates) is a genuinely distinct feature, not a disguised duplicate, and is correctly left out of this
audit's violation criteria. This closes out the UI-pattern audit phase the user deferred earlier this cycle.
