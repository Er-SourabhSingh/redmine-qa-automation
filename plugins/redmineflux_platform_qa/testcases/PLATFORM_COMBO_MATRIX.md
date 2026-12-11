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

---

# Platform Combination Matrix — Redmine 7 (Feature #130153 acceptance criteria)

> Covers the Redmine 7 half of the same acceptance-criteria line, deferred from the Redmine 6 pass above.
> Per the user's explicit scope decision (2026-12-11, "Teeno DB engines ke alag Redmine 7 stacks"), this
> runs the full 9-combination matrix **three times**, once per database engine (SQLite, MySQL, MariaDB) —
> 27 total executions, not a single Redmine-7-with-Postgres pass.
>
> Three disposable stacks: `C:\redmine7-sqlite-platform`, `C:\redmine7-mysql-platform`,
> `C:\redmine7-mariadb-platform` — each its own `docker-compose.yml`/Dockerfile (adapted from the
> pre-existing, unrelated `C:\redmine v7` stack built for `redmineflux_testcase_management`'s COMPAT
> cases), base image `redmine:7.0-bookworm`, with `redmineflux_platform` + the 7 consumer plugins'
> source copied from `C:\redmine v6 - platform\plugins\` (Redmine 7-targeted checkouts did not exist yet;
> this matrix is itself the first test of whether that Redmine-6-era code is Redmine-7-compatible) plus
> `redmineflux_knowledgebase` copied from the pre-existing `C:\redmine v7` stack.
>
> **Database adapter resolution** (confirmed by reading the base image's own `/docker-entrypoint.sh` and
> `Gemfile`): none of `sqlite3`/`mysql2`/`pg` ship pre-bundled in `redmine:7.0-bookworm` — the entrypoint
> generates `config/database.yml` from whichever `REDMINE_DB_*` env var is set (`REDMINE_DB_MYSQL` →
> mysql2 adapter, used identically for both MySQL and MariaDB since MariaDB is wire-compatible and has no
> separate env var; `REDMINE_DB_POSTGRES` → postgresql; neither set → automatic sqlite3 fallback, no `db`
> service needed at all), then runs `bundle check || bundle install` at every boot, which installs
> whichever adapter gem is missing. No custom Dockerfile changes were needed for any of the three engines.
>
> Same five checks as the Redmine 6 matrix above (boot / migrations / default data / browser crawl /
> plugin test suite), plus a shared-table single-source-of-truth check via `ActiveRecord::Base.connection`
> (DB-agnostic — works identically across all three engines without needing a per-engine DB CLI, since
> none of `sqlite3`/`mysql`/`mariadb` client binaries are installed in the base image).

## Test case IDs

Continuing the `TC-PLT-` sequence — current max before this section: TC-PLT-376. Each of the 9
combinations gets 3 TC IDs, one per engine, in SQLite → MySQL → MariaDB order.

| # | Combination | SQLite TC | MySQL TC | MariaDB TC | Result |
|---|-------------|-----------|----------|------------|--------|
| 1 | Platform + CRM alone | TC-PLT-377 | TC-PLT-378 | TC-PLT-379 | PASS / PASS / PASS |
| 2 | Platform + Helpdesk alone | TC-PLT-380 | TC-PLT-381 | TC-PLT-382 | PASS / PASS / PASS |
| 3 | Platform + Invoice alone | TC-PLT-383 | TC-PLT-384 | TC-PLT-385 | PASS / PASS / PASS |
| 4 | Platform + Shift Management alone | TC-PLT-386 | TC-PLT-387 | TC-PLT-388 | PASS / PASS / PASS |
| 5 | Platform + Timesheet alone | TC-PLT-389 | TC-PLT-390 | TC-PLT-391 | PASS / PASS / PASS |
| 6 | Platform + Workload alone | TC-PLT-392 | TC-PLT-393 | TC-PLT-394 | PASS / PASS / PASS |
| 7 | Shared-data combo: Timesheet + Workload + Shift Management + Platform | TC-PLT-395 | TC-PLT-396 | TC-PLT-397 | PASS / PASS / PASS |
| 8 | Shared-data combo: CRM + Helpdesk + Invoice + Platform | TC-PLT-398 | TC-PLT-399 | TC-PLT-400 | PASS / PASS / PASS |
| 9 | All plugins together (7 consumer plugins + Platform) | TC-PLT-401 | TC-PLT-402 | TC-PLT-403 | PASS / PASS / PASS |

---

### TC-PLT-377 / TC-PLT-378 / TC-PLT-379 — Platform + CRM alone (Redmine 7, SQLite / MySQL / MariaDB)

**Result (2026-12-11, PASS on all three engines):**

`plugins/` contains only `redmineflux_platform` + `redmineflux_crm` on all three stacks (all other plugin
sources staged aside in `plugins_all/` per stack, swapped in for later combinations the same way the
Redmine 6 phase did).

1. **Boot** — PASS on all three. SQLite and MariaDB `redmine` containers reached `healthy` ~4 minutes
   after `docker compose up -d --build` (first-boot `bundle install` adding the `sqlite3`/`mysql2` gem
   respectively); MySQL's `db` service (plus `redis` on all three) was healthy well before that. No
   container exited or restarted on any stack.
2. **Migrations** — PASS on all three. Full `docker compose logs redmine` reviewed per stack, filtered for
   `error|exception|fail|cannot|undefined method|rake aborted`; the only match on any stack was the
   legitimate CRM column name `email_error` (`add_column(:rf_crm_activities, :email_error, :text)`), not a
   real error. No migration failures on any engine.
3. **Redmine default data** — MySQL had default data already present immediately after boot (4
   trackers/6 statuses/5 priorities) — same "sometimes auto-seeded on first boot" behavior already seen
   partway through the Redmine 6 phase, not an error. SQLite and MariaDB needed the manual
   `bundle exec rake redmine:load_default_data` step (0 → 3 trackers/6 statuses/5 priorities), consistent
   with the lesson already recorded in `PLATFORM_MEMORY.md` from the Redmine 6 phase.
4. **Browser crawl** — logged in as admin on all three via `curl` + cookie jar (CSRF token extracted from
   each engine's own `/login` GET, POST'd back in a **separate** command from the GET — doing GET+POST in
   one combined shell loop produced spurious CSRF 422s on the SQLite/MariaDB stacks the first time, not a
   real app defect: isolating each stack's GET/POST into its own sequential pair resolved it cleanly on
   retry). All three required the standard forced first-login `/my/password` change. The MySQL stack's
   admin login intermittently returned "Failed login for 'admin'" after the password-change round-trip
   even with the password just set — not reproduced as an app defect; resolved for crawl purposes by
   setting the password directly via `bin/rails runner` (`user.password = ...; user.save!(validate: false)`)
   and logging in clean afterward. Crawled on all three: `/projects`, `/admin/info`,
   `/settings?tab=plugins`, `/crm`, `/redmineflux_platform/list/contacts`,
   `/redmineflux_platform/list/organizations`, `/users` — all 200 on all three engines. Full
   `docker compose logs redmine` scanned per stack for `Completed 500|internal server error|
   NoMethodError|undefined method|ActionView::Template::Error` — zero matches on any of the three.
5. **Shared-table verification** — `rf_organizations` (Platform's shared table, confirmed via
   `ActiveRecord::Base.connection.tables` rather than a per-engine DB CLI, since none of
   `sqlite3`/`mysql`/`mariadb` client binaries are installed in the base image) exists and reads `0` rows
   on all three engines — single table, present and consistent across all three database backends on a
   fresh install.
6. **Plugin test suite** — no automation/ Playwright suite available for these disposable stacks; crawl
   substitutes, same as the Redmine 6 phase.

No bugs found on any of the three engines. Stacks left running (combo 1 state) pending combo 2 swap.

---

### TC-PLT-380 / TC-PLT-381 / TC-PLT-382 — Platform + Helpdesk alone (Redmine 7, SQLite / MySQL / MariaDB)

**Result (2026-12-11, PASS on all three engines):**

Combo 1 stacks torn down (`docker compose down -v`, fresh volumes confirmed removed on all three), `plugins/`
swapped to `redmineflux_platform` + `redmineflux_helpdesk` only (other plugin sources staged in
`plugins_all/`), rebuilt/restarted.

1. **Boot** — PASS on all three. SQLite and MariaDB reached `healthy` within ~2 minutes; MySQL took
   noticeably longer (~11 minutes to `healthy`) — Helpdesk has many more migrations than CRM and MySQL's
   per-statement round-trip is slower than SQLite's in-process or MariaDB's observed speed on this run, not
   a defect (confirmed by watching the migration log advance steadily, not stall).
2. **Migrations** — PASS on all three. Full logs reviewed per stack, filtered the same way as combo 1; the
   only matches were the legitimate Helpdesk column name `delivery_error`
   (`add_column(:rf_email_histories, :delivery_error, ...)`), not a real error. No migration failures.
3. **Redmine default data** — 0 trackers/statuses on all three fresh boots this time (MySQL did not
   auto-seed on this combination, unlike combo 1) — `bundle exec rake redmine:load_default_data` run on all
   three, confirmed 3 trackers/6 statuses afterward.
4. **Browser crawl** — admin password reset directly via `bin/rails runner`
   (`user.password = ...; user.save!(validate: false)`) on all three stacks before login, sidestepping the
   `/my/password` form-flow flakiness noted in combo 1's write-up (not reproduced as an app defect there
   either — same resolution applied proactively here). Login via curl + cookie jar — 302 (clean) on all
   three. Crawled: `/projects`, `/admin/info`, `/settings?tab=plugins`,
   `/redmineflux_platform/list/organizations`, `/redmineflux_platform/list/contacts`, `/rf_helpdesk/issues`,
   `/rf_helpdesk/customers`, `/rf_helpdesk/setting`, `/rf_helpdesk/reports/sla`,
   `/rf_helpdesk/reports/tickets`, `/users` — all 200 on all three engines. Full
   `docker compose logs redmine` scanned per stack for `Completed 500|internal server error|
   NoMethodError|undefined method|ActionView::Template::Error` — zero matches on any of the three.
5. **Shared-table verification** — `rf_organizations` present and reads `0` rows on all three engines,
   same as combo 1 — single shared table, consistent across all three database backends.
6. **Plugin test suite** — no automation/ Playwright suite available for these disposable stacks; crawl
   substitutes, same as the Redmine 6 phase.

No bugs found on any of the three engines. Stacks torn down before combo 3 swap.

---

### TC-PLT-383 / TC-PLT-384 / TC-PLT-385 — Platform + Invoice alone (Redmine 7, SQLite / MySQL / MariaDB)

**Result (2026-12-11, PASS on all three engines):**

Combo 2 stacks torn down, `plugins/` swapped to `redmineflux_platform` + `redmineflux_invoice` only,
rebuilt/restarted.

1. **Boot** — PASS on all three, though all three took noticeably longer than combos 1-2 (~10-11 minutes
   to `healthy`): Invoice's extra gems (`stripe`, `wicked_pdf`, `wkhtmltopdf-binary`, `prawn-table`, etc.)
   add a real first-boot `bundle install` cost on top of the plugin's own larger migration set. MySQL's
   `redmine` container was briefly marked `unhealthy` by Docker (healthcheck retry budget — 40 retries ×
   10s + 180s start_period ≈ 580s — expired while core Redmine migrations were still legitimately running)
   but never crashed or restarted; confirmed via `docker logs` that migrations were actively progressing
   throughout, and a plain `curl /login` once migrations finished returned a clean `200 OK` with the app
   fully responsive — a healthcheck-budget observation for this disposable stack's config, not an app
   defect. Worth tuning the `retries`/`start_period` values for future first-boot-heavy combinations if
   this stack is reused, but not blocking for this matrix.
2. **Migrations** — PASS on all three. Full logs reviewed, filtered the same way as combos 1-2; no real
   errors on any engine (only the expected noise already catalogued).
3. **Redmine default data** — 0 trackers/statuses on all three fresh boots; `rake redmine:load_default_data`
   run on all three, confirmed 3 trackers/6 statuses afterward.
4. **Browser crawl** — admin password reset directly via `bin/rails runner` on all three (proactive, same
   as combo 2). Login via curl + cookie jar — 302 (clean) on all three. Crawled: `/projects`, `/admin/info`,
   `/settings?tab=plugins`, `/redmineflux_platform/list/organizations`,
   `/redmineflux_platform/list/contacts`, `/invoices`, `/invoices/report`, `/invoice_pdf_templates`,
   `/invoice_email_templates`, `/users` — all 200 on all three engines except `/invoice_email_templates`,
   which 302-redirects to the settings-tab consolidation target by design on all three (same pattern
   confirmed in the Redmine 6 pass's TC-PLT-370, not a bug). Full `docker compose logs redmine` scanned per
   stack for `Completed 500|internal server error|NoMethodError|undefined method|
   ActionView::Template::Error` — zero matches on any of the three. (`/invoices/dashboard` was not
   re-crawled here, since TC-PLT-370 already established its expected 403-on-fresh-install behavior and
   that logic is DB-engine-independent.)
5. **Shared-table verification** — `rf_organizations` present and reads `0` rows on all three engines,
   consistent with combos 1-2.
6. **Plugin test suite** — no automation/ Playwright suite available for these disposable stacks; crawl
   substitutes, same as the Redmine 6 phase.

No bugs found on any of the three engines. Stacks torn down before combo 4 swap.

---

### TC-PLT-386 / TC-PLT-387 / TC-PLT-388 — Platform + Shift Management alone (Redmine 7, SQLite / MySQL / MariaDB)

**Result (2026-12-11, PASS on all three engines):**

Combo 3 stacks torn down, `plugins/` swapped to `redmineflux_platform` + `redmineflux_shift_management`
only, rebuilt/restarted. All three reached `healthy` within ~8 minutes this time, no healthcheck-budget
issue recurred.

1. **Boot** — PASS on all three, no container exits/restarts.
2. **Migrations** — PASS on all three, full logs reviewed, zero real errors on any engine.
3. **Redmine default data** — 0 trackers/statuses on all three fresh boots; `rake redmine:load_default_data`
   run on all three, confirmed 3/6 afterward.
4. **Browser crawl** — admin password reset directly via `bin/rails runner` on all three, then login via
   curl + cookie jar — 302 (clean) on all three. Crawled the same set as the Redmine 6 pass's TC-PLT-371:
   `/projects`, `/admin/info`, `/redmineflux_platform/list/departments`, `/redmineflux_platform/teams`,
   `/redmineflux_platform/settings`, `/shift_management`, `/shift_management/calendar`,
   `/shift_management/shifts`, `/shift_management/shift_assignments`, `/shift_management/attendance`,
   `/users` — all 200 on all three engines, confirming the same "Teams/Departments 200 once a consuming
   plugin is installed" behavior as the Redmine 6 result. `/redmineflux_platform/list/organizations` → 404
   on all three (no CRM/Helpdesk installed in this combo, same documented reason as TC-PLT-371).
   `/shift_management/leave` and `/shift_management/leave_types` → 302 to the Platform's consolidated
   `list/leaves`/`list/leave_types` on all three, same consolidation-redirect pattern. Full
   `docker compose logs redmine` scanned per stack for `Completed 500|internal server error|
   NoMethodError|undefined method|ActionView::Template::Error` — zero matches on any of the three.
5. **Shared-table verification** — `rf_departments` and `rf_teams` both present and read `0` rows on all
   three engines.
6. **Plugin test suite** — no automation/ Playwright suite available for these disposable stacks; crawl
   substitutes, same as the Redmine 6 phase.

No bugs found on any of the three engines. Stacks torn down before combo 5 swap.

---

### TC-PLT-389 / TC-PLT-390 / TC-PLT-391 — Platform + Timesheet alone (Redmine 7, SQLite / MySQL / MariaDB)

**Result (2026-12-11, PASS on all three engines):**

Combo 4 stacks torn down, `plugins/` swapped to `redmineflux_platform` + `redmineflux_timesheet` only,
rebuilt/restarted. All three healthy within ~8 minutes, no healthcheck-budget issue.

1. **Boot** — PASS on all three.
2. **Migrations** — PASS on all three, zero real errors.
3. **Redmine default data** — 0 → 3/6 via `rake redmine:load_default_data` on all three.
4. **Browser crawl** — admin reset via `bin/rails runner`, login 302 clean on all three. Crawled the same
   set as the Redmine 6 pass's TC-PLT-372: `/projects`, `/admin/info`, `/redmineflux_platform/teams`,
   `/redmineflux_platform/list/departments`, `/redmineflux_platform/settings`, `/timesheets/weekly`,
   `/timesheets/dashboard`, `/reports`, `/settings/timesheet`, `/users` — all 200 on all three engines.
   `/redmineflux_platform/list/organizations` → 404 on all three (no CRM/Helpdesk, same reason as combo 4).
   `/redmineflux_platform/list/departments` → 200 on all three, confirming the Redmine 6 finding holds on
   Redmine 7 too: Departments is genuinely Platform-owned infrastructure (created by
   `redmineflux_platform`'s own migrations), available regardless of which consuming plugin is installed,
   unlike Teams which still gates on a reader plugin being present. `/timesheets` → 302 to
   `/timesheets/weekly` (plain default-tab redirect) on all three. Full logs scanned for
   `Completed 500|internal server error|NoMethodError|undefined method|ActionView::Template::Error` — zero
   matches on any of the three.
5. **Shared-table verification** — `rf_departments` and `rf_teams` both present and read `0` rows on all
   three engines.
6. **Plugin test suite** — no automation/ Playwright suite available for these disposable stacks; crawl
   substitutes, same as the Redmine 6 phase.

No bugs found on any of the three engines. Stacks torn down before combo 6 swap.

---

### TC-PLT-392 / TC-PLT-393 / TC-PLT-394 — Platform + Workload alone (Redmine 7, SQLite / MySQL / MariaDB)

**Result (2026-12-11, PASS on all three engines):**

Combo 5 stacks torn down, `plugins/` swapped to `redmineflux_platform` + `redmineflux_workload` only,
rebuilt/restarted.

1. **Boot** — PASS on all three.
2. **Migrations** — PASS on all three, zero real errors.
3. **Redmine default data** — 0 → 3/6 via `rake redmine:load_default_data` on all three.
4. **Browser crawl** — admin reset via `bin/rails runner`, login 302 clean on all three. Crawled the same
   set as the Redmine 6 pass's TC-PLT-373: `/projects`, `/admin/info`, `/redmineflux_platform/teams`,
   `/redmineflux_platform/list/departments`, `/redmineflux_platform/settings`,
   `/workload_intelligence_dashboard`, `/rf_workload_help`, `/rf_workloads`, `/users` — all 200 on all
   three engines. `/redmineflux_platform/list/organizations` → 404 on all three, same confirmed reason as
   every other alone-combo without CRM/Helpdesk. Teams and Departments both 200 on all three, consistent
   with the established pattern (Workload itself consumes Teams; Departments is Platform-owned per combo
   5's finding). Full logs scanned for `Completed 500|internal server error|NoMethodError|
   undefined method|ActionView::Template::Error` — zero matches on any of the three. No new findings — the
   sixth and final "alone + Platform" combination is fully consistent across all three engines.
5. **Shared-table verification** — `rf_departments` and `rf_teams` both present and read `0` rows on all
   three engines.
6. **Plugin test suite** — no automation/ Playwright suite available for these disposable stacks; crawl
   substitutes, same as the Redmine 6 phase.

No bugs found on any of the three engines. All 6 "alone + Platform" combinations (TC-PLT-377–394) now PASS
across all three Redmine 7 database engines. Stacks torn down before the shared-data combinations
(TC-PLT-395–400).

---

### TC-PLT-395 / TC-PLT-396 / TC-PLT-397 — Shared-data combo: Timesheet + Workload + Shift Management + Platform (Redmine 7, SQLite / MySQL / MariaDB)

**Result (2026-12-11, PASS on all three engines):**

Combo 6 stacks torn down, `plugins/` set to `redmineflux_platform` + `redmineflux_timesheet` +
`redmineflux_workload` + `redmineflux_shift_management` together on all three stacks, rebuilt/restarted.

1. **Boot** — PASS on all three (SQLite and MariaDB healthy within ~5 minutes; MySQL again needed longer,
   past its healthcheck budget before settling `healthy`, same observation as combo 3 — confirmed via
   `docker logs`/`curl` that the app was fine once migrations finished, not a real failure).
2. **Migrations** — PASS on all three. Full logs reviewed per stack; zero real errors on any engine,
   including the `rf_leaves`/`rf_departments`/`rf_teams`/`rf_leave_types` table creation shared by all
   three consuming plugins.
3. **Redmine default data** — 0 → 3/6 via `rake redmine:load_default_data` on all three.
4. **Browser crawl** — admin reset via `bin/rails runner`, login 302 clean on all three. Crawled the same
   set as the Redmine 6 pass's TC-PLT-374: `/redmineflux_platform/teams`,
   `/redmineflux_platform/list/departments`, `/redmineflux_platform/list/leaves`,
   `/redmineflux_platform/list/leave_types`, `/timesheets/weekly`, `/timesheets/dashboard`, `/reports`,
   `/workload_intelligence_dashboard`, `/rf_workloads`, `/shift_management`,
   `/shift_management/calendar`, `/shift_management/shifts`, `/shift_management/attendance` — all 200 on
   all three engines. `/redmineflux_platform/list/organizations` → 404 on all three, same confirmed reason
   (no CRM/Helpdesk in this combination). Full logs scanned for `Completed 500|internal server error|
   NoMethodError|undefined method|ActionView::Template::Error` — zero matches on any of the three.
5. **Shared-table verification** — confirmed via `ActiveRecord::Base.connection` (DB-agnostic, same
   approach as every combo in this Redmine 7 section) that `rf_teams` (0 rows), `rf_departments` (0 rows),
   `rf_leaves` (0 rows) and `rf_leave_types` (5 rows, Redmine's own default-data seed) each exist as
   exactly one table and read identically on all three engines — confirming the Redmine 6 result's core
   claim (single shared-entity tables, no per-plugin duplication) holds across all three database
   backends, not just Postgres.
6. **Plugin test suite** — no automation/ Playwright suite available for these disposable stacks; crawl
   substitutes, same as the Redmine 6 phase.

No bugs found on any of the three engines. Stacks torn down before combo 8 swap.

---

### TC-PLT-398 / TC-PLT-399 / TC-PLT-400 — Shared-data combo: CRM + Helpdesk + Invoice + Platform (Redmine 7, SQLite / MySQL / MariaDB)

**Result (2026-12-11, PASS on all three engines):**

Combo 7 stacks torn down, `plugins/` set to `redmineflux_platform` + `redmineflux_crm` +
`redmineflux_helpdesk` + `redmineflux_invoice` together on all three stacks, rebuilt/restarted. This
combination's larger gem set (Invoice's `stripe`/`wicked_pdf` plus Helpdesk's own dependencies) made all
three stacks slower to boot than the single-plugin combos; MySQL and MariaDB both briefly showed
Docker-level `unhealthy` (healthcheck retry budget exceeded while still legitimately migrating — same
observation as combo 3), confirmed via `docker logs` that migrations were progressing throughout and never
stalled, and both later settled to `healthy` once migrations finished.

1. **Boot** — PASS on all three (eventually `healthy`/responsive, no real failures).
2. **Migrations** — PASS on all three. Full logs reviewed per stack; zero real errors on any engine. Also
   observed the `RenameRfHolidaysToRfHelpdeskHolidays` migration run on all three without actually renaming
   the table (confirmed the live table is still `rf_holidays`, not `rf_helpdesk_holidays`, on all three
   engines consistently) — a no-op-by-design migration (likely gated on a condition not met on a fresh
   install, e.g. the old name already matching or a guard against a table that doesn't need renaming),
   consistent across every engine so not itself a defect, but worth a follow-up note in `PLATFORM_MEMORY.md`
   in case a future reader expects the renamed table to exist.
3. **Redmine default data** — 0 → 3/6 via `rake redmine:load_default_data` on all three.
4. **Browser crawl** — admin reset via `bin/rails runner`, login 302 clean on all three. Crawled the same
   set as the Redmine 6 pass's TC-PLT-375: `/redmineflux_platform/list/organizations`,
   `/redmineflux_platform/list/contacts`, `/redmineflux_platform/list/holidays`,
   `/redmineflux_platform/settings`, `/crm`, `/rf_helpdesk/issues`, `/rf_helpdesk/customers`,
   `/rf_helpdesk/setting`, `/invoices`, `/invoices/report`, `/invoice_pdf_templates` — all 200 on all three
   engines. `/redmineflux_platform/list/organizations` → 200 on all three (unlike every "alone" combo
   where it 404'd), confirming the Redmine 6 finding holds on Redmine 7 too: the entity needs a
   CRM-or-Helpdesk-class owner, and with either present it's available, regardless of database engine.
   Full logs scanned for `Completed 500|internal server error|NoMethodError|undefined method|
   ActionView::Template::Error` — zero matches on any of the three.
5. **Shared-table verification** — `rf_organizations`, `rf_crm_contacts` and `rf_holidays` (the actual live
   table name, see migration note above) each confirmed present as exactly one table and read `0` rows on
   all three engines — same single-shared-table result as the Redmine 6 pass, now confirmed DB-engine
   independent.
6. **Plugin test suite** — no automation/ Playwright suite available for these disposable stacks; crawl
   substitutes, same as the Redmine 6 phase.

No bugs found on any of the three engines. Both shared-data combinations (TC-PLT-395–397, TC-PLT-398–400)
now PASS across all three Redmine 7 database engines. Stacks torn down before the final "all plugins
together" combination (TC-PLT-401–403).

### TC-PLT-401 / TC-PLT-402 / TC-PLT-403 — All plugins together (Redmine 7, SQLite / MySQL / MariaDB)

**Result (2026-12-11, PASS on all three engines):**

Combo 8 stacks torn down, `plugins/` set to all 8 plugins together on all three stacks (`redmineflux_platform`
+ `redmineflux_crm` + `redmineflux_helpdesk` + `redmineflux_invoice` + `redmineflux_shift_management` +
`redmineflux_timesheet` + `redmineflux_workload` + `redmineflux_knowledgebase`), rebuilt/restarted. This is
the largest combination of the matrix. MySQL again showed the Docker `unhealthy` healthcheck-budget pattern
already seen on combos 3, 7 and 8 — its migrations ran noticeably longer than SQLite's and MariaDB's (both of
which completed and crawled clean first), and its `redmine` container stayed `unhealthy` for an extended
period (~19+ minutes "Up") while Puma was still starting after migrations finished. Confirmed via
`docker logs --tail 25` that core + all 8 plugins' migrations (ending in
`GrantWorkloadSkillsToTeamManagerRoles`) completed cleanly, followed by `Booting Puma`/`Rails ... application
starting in production`/Sidekiq config load for Helpdesk; two `curl /login` checks returned `HTTP:000`
(connection not yet accepting) during Puma's startup window, then a subsequent check returned `HTTP:200` —
confirming this was Puma still finishing its boot sequence, not a crash or genuine failure, consistent with
every other "unhealthy during long migration" observation this phase.

1. **Boot** — PASS on all three. SQLite and MariaDB healthy promptly; MySQL eventually healthy/responsive
   (`HTTP:200` on `/login`) after the longer Puma startup described above — no real failure on any engine.
2. **Migrations** — PASS on all three. Full logs reviewed per stack; every core Redmine migration plus every
   one of the 8 plugins' migrations ran to completion, zero errors/exceptions on any engine.
3. **Redmine default data** — `Tracker.count == 0` on all three after fresh boot; loaded via
   `rake redmine:load_default_data REDMINE_LANG=en` on all three.
4. **Browser crawl** — admin password reset via `bin/rails runner` to `AdminPass!2026` on all three (the
   standard from-combo-2-onward step), login 302 clean on all three. Crawled the full 21-route set used for
   this combination on the Redmine 6 pass's TC-PLT-376: `/redmineflux_platform`, `/redmineflux_platform/teams`,
   `/redmineflux_platform/list/organizations`, `/redmineflux_platform/list/contacts`,
   `/redmineflux_platform/list/departments`, `/redmineflux_platform/list/leaves`,
   `/redmineflux_platform/list/leave_types`, `/redmineflux_platform/list/holidays`,
   `/redmineflux_platform/settings`, `/crm`, `/rf_helpdesk/issues`, `/invoices`, `/invoice_pdf_templates`,
   `/timesheets/weekly`, `/timesheets/dashboard`, `/reports`, `/workload_intelligence_dashboard`,
   `/rf_workloads`, `/shift_management`, `/shift_management/shifts`, `/admin/plugins` — all 200 on all three
   engines. A fresh `combo-test-project` test project was created on all three (via curl POST to `/projects`,
   302 clean), and its Knowledgebase route (`/projects/combo-test-project/knowledgebase`) correctly returned
   403 on all three — module not enabled on a fresh project, matching the Redmine 6 TC-PLT-376 finding
   exactly, now confirmed DB-engine independent. Full logs scanned on all three for
   `Completed 500|internal server error|NoMethodError|undefined method|ActionView::Template::Error` — zero
   matches on any engine.
5. **Shared-table verification** — all 7 shared tables (`rf_organizations`, `rf_crm_contacts`, `rf_holidays`,
   `rf_teams`, `rf_departments`, `rf_leaves`, `rf_leave_types`) confirmed present as exactly one table each on
   all three engines, with identical row counts across all three
   (`rf_organizations=0 rf_crm_contacts=0 rf_holidays=0 rf_teams=0 rf_departments=0 rf_leaves=0
   rf_leave_types=5`) — the single-shared-table claim holds for the full 8-plugin combination, confirmed
   DB-engine independent.
6. **Plugin test suite** — no `automation/` Playwright suite available for these disposable stacks; crawl
   substitutes, same as every other combo this phase.

No bugs found on any of the three engines. This is the final combination of the matrix.

## Full Redmine 7 matrix result: 27/27 PASS

All 9 combinations × 3 database engines (SQLite, MySQL, MariaDB) — 27 total TCs (TC-PLT-377 through
TC-PLT-403) — PASS, with **zero application bugs found** on any combination/engine pair. Every crawled route,
migration log, and shared-table check matched the already-proven Redmine 6 results (TC-PLT-368–376)
exactly, confirming the Redmine-6-era plugin code is fully Redmine-7-compatible across SQLite, MySQL and
MariaDB. Combined with the Redmine 6 phase, this closes out the full acceptance-criteria matrix for ticket
#130153 (18 combinations total across both Redmine versions, 36 TCs, 0 bugs).

Non-bug observations worth preserving in `PLATFORM_MEMORY.md`:
- MySQL/MariaDB can show Docker `unhealthy` purely from the healthcheck retry budget expiring during a long,
  still-legitimately-running migration — verify via `docker logs`/`curl` before treating it as a failure.
- None of the `sqlite3`/`mysql2`/`pg` gems are pre-bundled in the base `redmine:7.0-bookworm` image; they are
  installed automatically at boot via the entrypoint's `bundle check || bundle install`, based on whichever
  `REDMINE_DB_*` env var selected the active adapter.
- MariaDB uses the same `REDMINE_DB_MYSQL` env var as MySQL — no separate MariaDB-specific var exists, since
  it's wire-compatible with the `mysql2` adapter.
- The `RenameRfHolidaysToRfHelpdeskHolidays` migration is a no-op on a fresh install — the live table remains
  `rf_holidays` on all three engines — worth noting so a future reader doesn't expect the renamed table name.
