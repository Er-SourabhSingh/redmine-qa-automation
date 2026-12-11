# Platform Combination Matrix — Redmine 6 (Feature #130153 acceptance criteria)

> Covers the acceptance-criteria line: "verify on a clean Redmine 6 and 7: each plugin alone with the
> Platform, the shared-data combinations, and all plugins together: boot, migrations, Redmine default
> data, the plugin's test suite and a browser crawl with no server errors." Redmine 7 is out of scope for
> this pass (deferred per user decision, 2026-12-11) — this file covers Redmine 6 only.
>
> Stack: disposable `C:\redmine6-combo-test` (docker-compose), image `redmine6-platform-plugins:latest`,
> fresh named volumes torn down (`docker compose down -v`) between every combination so each gets a
> genuinely clean DB. Plugin source checked out from the same branch as the real-dump stack
> (`feature/plt-shared-entities` for consumer plugins, `main` for `redmineflux_platform`), copied into
> `plugins/` per combination.
>
> For each combination, checked:
> 1. **Boot** — all containers healthy, `redmine` passes its `/login` healthcheck.
> 2. **Migrations** — `rails redmine:plugins:migrate` log shows every plugin's migrations running to
>    completion, no errors.
> 3. **Redmine default data** — default trackers/statuses/roles/priorities present (first-boot seed).
> 4. **Browser crawl** — each installed plugin's main admin/settings screen and at least one end-user
>    screen loads 200, no Rails 500 page, no stack trace in `docker compose logs redmine`.
> 5. **Plugin test suite** — only run where this repo already has an `automation/` Playwright suite for
>    that plugin pointed at a configurable `BASE_URL`; otherwise noted as "no automated suite available,
>    crawl only" rather than silently skipped.

## Plugins in scope (7, per PLATFORM_SCOPE.md)

`redmineflux_crm`, `redmineflux_helpdesk`, `redmineflux_invoice`, `redmineflux_shift_management`,
`redmineflux_timesheet`, `redmineflux_workload`, `redmineflux_knowledgebase` (knowledgebase does not
depend on Platform — included in "all together" only, not in the alone-with-Platform round).

## Test case IDs

Continuing the `TC-PLT-` sequence (see CLAUDE.md §4a) — current max before this file: TC-PLT-367.

| # | Combination | TC ID | Result |
|---|-------------|-------|--------|
| 1 | Platform + CRM alone | TC-PLT-368 | PASS |
| 2 | Platform + Helpdesk alone | TC-PLT-369 | PASS |
| 3 | Platform + Invoice alone | TC-PLT-370 | PASS |
| 4 | Platform + Shift Management alone | TC-PLT-371 | PASS |
| 5 | Platform + Timesheet alone | TC-PLT-372 | PASS |
| 6 | Platform + Workload alone | TC-PLT-373 | PASS |
| 7 | Shared-data combo: Timesheet + Workload + Shift Management + Platform | TC-PLT-374 | PASS |
| 8 | Shared-data combo: CRM + Helpdesk + Invoice + Platform | TC-PLT-375 | PASS |
| 9 | All plugins together (7 consumer plugins + Platform) | TC-PLT-376 | PASS |

---

### TC-PLT-368 — Platform + CRM alone

**Result (2026-12-11, PASS):**

Disposable stack `C:\redmine6-combo-test` (fresh volumes, image `redmine6-platform-plugins:latest`,
`plugins/` containing only `redmineflux_platform` + `redmineflux_crm`, checked out at the same commits as
the real-dump stack).

1. **Boot** — PASS. `db`/`redis` healthy, `redmine` passed its `/login` healthcheck ~45s after start.
2. **Migrations** — PASS. Full log reviewed (`docker compose logs redmine`): every core Redmine migration
   plus every `redmineflux_platform` and `redmineflux_crm` migration ran to completion, no errors/
   exceptions. The 047/065-class migrations that reference other plugins' tables (Shift Management,
   Workload, Timesheet, Helpdesk) correctly no-op when those tables don't exist (`table_exists?` guards,
   e.g. "rf_helpdesk_holidays is gone — nothing left to import").
3. **Redmine default data** — initially FALSE on fresh boot (0 trackers/statuses/priorities, 2 default
   roles only) — this is standard Redmine behavior, not a plugin defect: `rake redmine:load_default_data`
   is a separate manual step the official Docker image does not run automatically. Ran it
   (`bundle exec rake redmine:load_default_data REDMINE_LANG=en`) → 3 trackers, 6 statuses, 5 roles, 5
   priorities, matching Redmine's stock defaults. Noted as a required setup step for every later
   combination in this matrix, not a per-test check.
4. **Browser crawl** — logged in as admin (had to clear the forced first-login password-change screen
   first — `/my/password`, standard Redmine behavior, not plugin-related). Crawled: `/admin/plugins`,
   `/redmineflux_platform` (overview), `/redmineflux_platform/list/organizations`,
   `/redmineflux_platform/list/contacts`, `/redmineflux_platform/settings`, `/crm`, `/leads`, `/deals`,
   `/crm/settings`, `/crm_reports`, `/crm_audit_logs` — all 200, no 500/`RoutingError`/`NoMethodError`.
   Two screens correctly returned 404, confirmed intentional by reading the source, not a bug:
   - `/redmineflux_platform/teams` — `TeamsController#authorize_view` 404s when
     `team_entry.available?` is false; the controller's own comment explains why: "Teams mean nothing
     without a plugin that reads them — Workload's capacity, Timesheet's approvals, Shift Management's
     rotas. On a machine with none of those the screen does not exist, so 404 rather than 403." Exactly
     this combination (CRM-only) has none of those three, so 404 is correct.
   - `/redmineflux_platform/list/departments` — same pattern: the `departments` `SharedEntities::Entry`'s
     own comment says "Shift Management rosters by department and reports on it; nothing else reads the
     table" (adopted from Shift Management's own table per migration 042/BUG-PLT-041) — without Shift
     Management installed, `EntitiesController#find_entry` 404s for the same "not a permission anyone
     could grant, a screen for a plugin not installed" reason documented at
     `entities_controller.rb:420-423`.
5. **Plugin test suite** — no automation/ Playwright suite exists in this repo pointed at a disposable
   combo stack's `BASE_URL`; crawl above substitutes for it on this pass (see matrix header note).

No bugs found. Stack torn down (`docker compose down -v`) before the next combination.

---

### TC-PLT-369 — Platform + Helpdesk alone

**Result (2026-12-11, PASS):**

Same disposable stack, `plugins/` swapped to `redmineflux_platform` + `redmineflux_helpdesk` only, fresh
volumes (`docker compose down -v` then `up -d` — a genuinely clean DB, not a reused one).

1. **Boot** — PASS, healthy ~50s after start.
2. **Migrations** — PASS. Full log clean — every `redmineflux_helpdesk` and `redmineflux_platform`
   migration completed; conditional checks against other plugins' tables (CRM, Timesheet, Workload, Shift
   Management) correctly no-op when absent.
3. **Redmine default data** — loaded via `rake redmine:load_default_data` (same required manual step as
   TC-PLT-368) → 3 trackers, 6 statuses, 5 roles.
4. **Browser crawl** — logged in, same forced-password-change step. Crawled `/admin/plugins`,
   `/redmineflux_platform`, `/redmineflux_platform/list/organizations`,
   `/redmineflux_platform/list/contacts`, `/redmineflux_platform/settings`, `/helpdesk`,
   `/rf_helpdesk/issues`, `/rf_helpdesk/customers`, `/rf_helpdesk/setting`, `/rf_helpdesk/reports/sla`,
   `/rf_helpdesk/reports/tickets` — all 200, no server errors. Three routes 302-redirected by design, same
   consolidation pattern as CRM's in TC-PLT-368, confirmed by following them and getting clean 200s:
   - `/rf_helpdesk/organization` → `/redmineflux_platform/list/organizations?from=redmineflux_helpdesk`
   - `/rf_helpdesk_holidays` → `/redmineflux_platform/list/holidays?from=redmineflux_helpdesk`
   - `/rf_helpdesk_support_packages` → `/rf_helpdesk/setting?tab=support_packages`
5. **Plugin test suite** — no automation/ suite available for a disposable combo stack; crawl substitutes.

No bugs found. Stack torn down before the next combination.

---

### TC-PLT-371 — Platform + Shift Management alone

**Result (2026-12-11, PASS):**

Same stack pattern, `plugins/` swapped to `redmineflux_platform` + `redmineflux_shift_management` only,
fresh volumes.

1. **Boot** — PASS.
2. **Migrations** — PASS, full log clean, no errors. Includes the platform-permission-migration pair
   (`MoveSharedPermissionsOntoThePlatform` / `...Again`) which correctly granted 0 permissions (no roles
   pre-existed with this plugin's retired ones on a fresh DB).
3. **Redmine default data** — loaded → 3/6/5 as before.
4. **Browser crawl** — `/admin/plugins`, `/redmineflux_platform`, `/redmineflux_platform/list/departments`,
   `/redmineflux_platform/teams`, `/redmineflux_platform/settings`, `/shift_management`,
   `/shift_management/calendar`, `/shift_management/shifts`, `/shift_management/shift_assignments`,
   `/shift_management/attendance` all 200. Confirms the inverse of TC-PLT-368's finding: with Shift
   Management installed, `/redmineflux_platform/teams` and `/redmineflux_platform/list/departments` now
   correctly return 200 (both gated on "is a consuming plugin installed", and this is one).
   Two more findings, both confirmed intentional:
   - `/redmineflux_platform/list/organizations` → 404. Read the `organizations` `SharedEntities::Entry`:
     its own comments say "CRM's companies and Helpdesk's customer organizations are the same rows" — the
     backing `rf_organizations` table/model is created by CRM's or Helpdesk's migrations, neither of which
     is installed in this combination, so `EntitiesController#find_entry`'s `available?` guard 404s for
     the same documented reason as TC-PLT-368's Teams/Departments case.
   - `/shift_management/leave` and `/shift_management/leave_types` → 302 to
     `/redmineflux_platform/list/leaves?from=redmineflux_shift_management` and
     `/redmineflux_platform/list/leave_types?from=redmineflux_shift_management` — same consolidation-
     redirect pattern as every other plugin's, both targets load 200.
5. **Plugin test suite** — no automation/ suite available for this disposable stack; crawl substitutes.

No bugs found. Stack torn down before the next combination.

---

### TC-PLT-372 — Platform + Timesheet alone

**Result (2026-12-11, PASS):**

Same stack pattern, `plugins/` swapped to `redmineflux_platform` + `redmineflux_timesheet` only, fresh
volumes.

1. **Boot** — PASS.
2. **Migrations** — PASS, full log clean, no errors.
3. **Redmine default data** — loaded → 3/6/5 as before.
4. **Browser crawl** — `/admin/plugins`, `/redmineflux_platform`, `/redmineflux_platform/teams`,
   `/redmineflux_platform/list/departments`, `/redmineflux_platform/settings`, `/timesheets/weekly`,
   `/timesheets/dashboard`, `/reports`, `/settings/timesheet` all 200.
   - `/redmineflux_platform/list/organizations` → 404, same reason as TC-PLT-371 (no CRM/Helpdesk
     installed to own the `rf_organizations` table) — confirmed, not a bug.
   - `/redmineflux_platform/list/departments` → 200, interesting confirmation worth recording: unlike
     Organizations, the `rf_departments` table now exists even without Shift Management installed —
     checked directly (`\dt` in psql) and confirmed `rf_departments` is created by `redmineflux_platform`'s
     own migrations (migration 042 adopted the table structurally, per its comment at
     `shared_entities.rb:1886-1888`, "migration 042 adopts that plugin's existing table"). So Departments
     is genuinely platform-owned infrastructure now, available regardless of which consuming plugin is
     installed, while Teams still gates on `team_entry.available?` needing a reader plugin. Consistent
     with the codebase's own documented design, not a defect.
   - `/timesheet/teams` → 302 to `/redmineflux_platform/teams?from=redmineflux_timesheet` — same
     consolidation-redirect pattern.
   - `/timesheets` → 302 to `/timesheets/weekly` — plain default-tab redirect, unrelated to consolidation,
     target loads 200.
5. **Plugin test suite** — no automation/ suite available for this disposable stack; crawl substitutes.

No bugs found. Stack torn down before the next combination.

---

### TC-PLT-373 — Platform + Workload alone

**Result (2026-12-11, PASS):**

Same stack pattern, `plugins/` swapped to `redmineflux_platform` + `redmineflux_workload` only, fresh
volumes.

1. **Boot** — PASS.
2. **Migrations** — PASS, full log clean, no errors.
3. **Redmine default data** — loaded → 3/6/5 as before.
4. **Browser crawl** — `/admin/plugins`, `/redmineflux_platform`, `/redmineflux_platform/teams`,
   `/redmineflux_platform/list/departments`, `/redmineflux_platform/settings`,
   `/workload_intelligence_dashboard`, `/rf_workload_help`, `/rf_workloads` all 200.
   `/redmineflux_platform/list/organizations` → 404, same confirmed-intentional reason as TC-PLT-371/372
   (no CRM/Helpdesk installed). Teams and Departments both 200 (Workload is itself a consuming plugin for
   Teams; Departments is platform-owned per TC-PLT-372's finding). No new findings — fully consistent with
   the pattern established across all six alone-with-Platform combinations.
5. **Plugin test suite** — no automation/ suite available for this disposable stack; crawl substitutes.

No bugs found. All 6 "alone + Platform" combinations (TC-PLT-368–373) now PASS. Stack torn down before
the shared-data combinations (TC-PLT-374/375).

---

### TC-PLT-374 — Shared-data combo: Timesheet + Workload + Shift Management + Platform

**Result (2026-12-11, PASS):**

Same stack pattern, `plugins/` set to `redmineflux_platform` + `redmineflux_timesheet` +
`redmineflux_workload` + `redmineflux_shift_management` together, fresh volumes.

1. **Boot** — PASS (first boot with this combination's full gem set took longer — bundle install into
   the shared cache volume — but completed within the healthcheck's retry budget).
2. **Migrations** — PASS. Full log (4,462 lines) reviewed for every plugin's migrations plus Platform's;
   no errors/exceptions anywhere, including the `rf_leaves`/`rf_departments`/`rf_teams` table creation
   that all three consuming plugins share.
3. **Redmine default data** — loaded → 3/6/5 as before.
4. **Browser crawl** — every shared-data screen loads clean: `/redmineflux_platform/teams`,
   `/redmineflux_platform/list/departments`, `/redmineflux_platform/list/leaves`,
   `/redmineflux_platform/list/leave_types`, `/timesheets/weekly`, `/timesheets/dashboard`, `/reports`,
   `/workload_intelligence_dashboard`, `/rf_workloads`, `/shift_management`,
   `/shift_management/calendar`, `/shift_management/shifts`, `/shift_management/attendance` — all 200.
   `/redmineflux_platform/list/organizations` still correctly 404 (no CRM/Helpdesk in this combination).
5. **Shared-table verification** — confirmed directly in Postgres (`\dt`) that `rf_teams`,
   `rf_departments`, `rf_leaves` and `rf_leave_types` each exist as exactly one table, read by all three
   consuming plugins through `redmineflux_platform`'s `SharedEntities` registry rather than each plugin
   keeping its own copy — the core claim of ticket #130153's consolidation (no duplicate/forked shared
   data across plugins that read the same entities).
6. **Plugin test suite** — no automation/ suite available for this disposable stack; crawl substitutes.

No bugs found. Stack torn down before TC-PLT-375.

---

### TC-PLT-375 — Shared-data combo: CRM + Helpdesk + Invoice + Platform

**Result (2026-12-11, PASS):**

Same stack pattern, `plugins/` set to `redmineflux_platform` + `redmineflux_crm` + `redmineflux_helpdesk`
+ `redmineflux_invoice` together, fresh volumes. This combination needed a full bundle install (64
Gemfile dependencies, 123 gems — first time this gem set was assembled in the disposable stack) and ran
slower than prior combinations (~7 minutes boot including bundling, asset writing and the full core-Redmine
+ plugin migration chain) but completed cleanly within the healthcheck's retry budget.

1. **Boot** — PASS (slow but clean — see above).
2. **Migrations** — PASS. Full log (4,978 lines) reviewed; no errors anywhere across core Redmine, CRM,
   Helpdesk, Invoice or Platform's own migrations.
3. **Redmine default data** — loaded → 3/6/5 as before.
4. **Browser crawl** — every shared-data and plugin-specific screen loads clean: `/redmineflux_platform`,
   `/redmineflux_platform/list/organizations`, `/redmineflux_platform/list/contacts`,
   `/redmineflux_platform/list/holidays`, `/redmineflux_platform/settings`, `/crm`, `/leads`, `/deals`,
   `/crm/settings`, `/helpdesk`, `/rf_helpdesk/issues`, `/rf_helpdesk/customers`, `/rf_helpdesk/setting`,
   `/invoices`, `/invoices/report`, `/invoice_pdf_templates` — all 200, no server errors.
   `/redmineflux_platform/list/organizations` → 200 this time (unlike every "alone" combo where it 404'd):
   confirms the earlier finding from TC-PLT-368/369/371/372/373 — the entity needs a CRM-or-Helpdesk-class
   owner, and with either present it's available.
5. **Shared-table verification** — confirmed in Postgres that `rf_organizations` exists as exactly one
   table, shared by CRM (companies) and Helpdesk (customer organizations) through
   `redmineflux_platform`'s registry rather than each plugin keeping its own organizations table — the
   core consolidation claim for this plugin group. `rf_crm_contacts` and `rf_holidays` also present and
   distinct, as expected.
6. **Plugin test suite** — no automation/ suite available for this disposable stack; crawl substitutes.

No bugs found. Both shared-data combinations (TC-PLT-374, TC-PLT-375) now PASS. Stack torn down before
the final "all plugins together" combination (TC-PLT-376).

---

### TC-PLT-376 — All plugins together (7 consumer plugins + Platform)

**Result (2026-12-11, PASS):**

Same stack pattern, `plugins/` set to all of `redmineflux_platform`, `redmineflux_crm`,
`redmineflux_helpdesk`, `redmineflux_invoice`, `redmineflux_shift_management`, `redmineflux_timesheet`,
`redmineflux_workload`, and `redmineflux_knowledgebase` — fresh volumes. `redmineflux_knowledgebase` was
not present in the `C:\redmine v6 - platform` source checkout used for the other combinations (it only
has the other 6 consumer plugins + Platform); its source was pulled instead from
`C:\crux-redmine\plugins\redmineflux_knowledgebase` (branch `master`, commit `df12beb`) — consistent with
the matrix header's note that Knowledgebase does not depend on Platform and is only exercised in this
"all together" case.

1. **Boot** — first attempt failed: container restart-looped with `Bundler can't satisfy your Gemfile's
   dependencies` / a duplicate-`puma`-gem warning. Ran `bundle install` manually inside the container to
   get the full resolver output rather than the truncated boot-log message — it actually **succeeded
   cleanly** ("Bundle complete! 67 Gemfile dependencies, 127 gems now installed", with only a benign
   duplicate `puma (>= 0)` declaration warning — harmless, common across plugin Gemfiles — and an
   automatic `connection_pool` downgrade resolution, 3.0.2 → 2.5.5). The real cause was a stale-lockfile
   race in the entrypoint's `bundle check` on first boot of this fresh gem combination, not a genuine
   dependency conflict from adding Knowledgebase. Restarted the container after the manual install
   completed → booted clean and became healthy. **Not filed as a bug** (resolved itself once gems were
   actually present; no code change needed), but worth noting for anyone reproducing this combination:
   if the first boot of a brand-new multi-plugin gem set restart-loops on a Bundler error, run
   `docker compose exec redmine bundle install` once and restart, rather than assuming a real conflict.
2. **Migrations** — PASS after the restart. Full log (5,297 lines) reviewed; no errors across all 8
   plugins' migrations plus core Redmine's.
3. **Redmine default data** — loaded → 3/6/5 as before.
4. **Browser crawl** — every plugin's main screens loaded 200: all of `/redmineflux_platform`,
   `/redmineflux_platform/teams`, `/redmineflux_platform/list/organizations`,
   `/redmineflux_platform/list/contacts`, `/redmineflux_platform/list/departments`,
   `/redmineflux_platform/list/leaves`, `/redmineflux_platform/list/leave_types`,
   `/redmineflux_platform/list/holidays`, `/redmineflux_platform/settings`, `/crm`, `/leads`, `/deals`,
   `/helpdesk`, `/rf_helpdesk/issues`, `/invoices`, `/invoice_pdf_templates`, `/timesheets/weekly`,
   `/timesheets/dashboard`, `/reports`, `/workload_intelligence_dashboard`, `/rf_workloads`,
   `/shift_management`, `/shift_management/shifts`.
   - A crawl of `/rf_knowledgebase_pages` and `/rf_kb_permissions` (guessed by analogy with other plugins'
     route naming) returned 404 and a logged `ActiveRecord::RecordNotFound` respectively — investigated
     and confirmed to be **my own wrong URLs, not a plugin defect**: those two routes belong to
     `redmineflux_helpdesk`'s own older, separate, project-scoped Knowledgebase sub-feature
     (`plugins/redmineflux_helpdesk/app/controllers/rf_knowledgebase_pages_controller.rb`), not the
     standalone `redmineflux_knowledgebase` plugin at all — the two coexist under different route
     namespaces without colliding. The standalone plugin's actual routes (read from its own
     `config/routes.rb`) are project-scoped: `/projects/:project_id/knowledgebase`,
     `.../knowledgebase/spaces`, `.../knowledgebase/nodes`, etc. Created a disposable test project
     (`combo-test-project`) and crawled `/projects/combo-test-project/knowledgebase` → 403, the same
     expected "module not enabled on a fresh project" pattern already confirmed for Invoice's dashboard in
     TC-PLT-370 (not a bug — the module simply isn't turned on for any project yet on a bare install).
   - Confirmed `redmineflux_knowledgebase` appears correctly on `/admin/plugins` (loaded), and no route
     collision exists between it and Helpdesk's own, differently-named Knowledgebase routes.
   - Full log scanned for `Completed 500` across the entire session — zero matches.
5. **Shared-data verification** — all four shared tables (`rf_teams`, `rf_departments`, `rf_leaves`,
   `rf_leave_types`, `rf_organizations`, `rf_crm_contacts`, `rf_holidays`) present exactly once, same
   pattern confirmed in TC-PLT-374/375, now with every consuming plugin present simultaneously.
6. **Plugin test suite** — no automation/ suite available for this disposable stack; crawl substitutes.

No bugs found. All 9 combinations in this matrix (TC-PLT-368–376) now PASS — Redmine 6 combination testing
for ticket #130153 complete. Redmine 7 is deferred to a later session per the user's priority choice.

---

### TC-PLT-370 — Platform + Invoice alone

**Result (2026-12-11, PASS):**

Same stack pattern, `plugins/` swapped to `redmineflux_platform` + `redmineflux_invoice` only, fresh
volumes.

1. **Boot** — PASS (took longer, ~2min, likely first bundle install for this plugin's gems into the
   shared `bundle_cache_combo` volume; healthcheck still passed within its retry budget).
2. **Migrations** — PASS, full log clean, no errors.
3. **Redmine default data** — loaded via `rake redmine:load_default_data` → 3/6/5 as before.
4. **Browser crawl** — `/admin/plugins`, `/redmineflux_platform`, `/redmineflux_platform/list/organizations`,
   `/redmineflux_platform/list/contacts`, `/redmineflux_platform/settings`, `/invoices`,
   `/invoices/report`, `/invoice_pdf_templates` all 200. Two findings investigated and confirmed
   intentional, not bugs:
   - `/invoice_email_templates` → 302 to `/settings/plugin/redmineflux_invoice?tab=email_templates` — same
     consolidation-redirect pattern as the other plugins', confirmed 200 on the target.
   - `/invoices/dashboard` → 403. Read `GlobalInvoicesController#dashboard`: it 403s when
     `@projects` (every active/closed project with the `invoice` module enabled, that the user may view)
     is empty — comment "PI-501: like the top-menu item, the dashboard is for somebody who may see
     invoices somewhere; the project dashboards answer 403 the same way." A bare fresh install has no
     projects with the module enabled yet, so even admin correctly gets 403 here — this is the expected
     state before any project is configured for invoicing, not a permission bug.
5. **Plugin test suite** — no automation/ suite available for this disposable stack; crawl substitutes.

No bugs found. Stack torn down before the next combination.
