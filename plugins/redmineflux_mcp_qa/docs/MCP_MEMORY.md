# Plugin Memory — Redmineflux MCP Server

> Plugin-specific observations only. Global rules live in root MEMORY.md.

## Known Quirks

- **`report_defect` never sets a defect's assignee or custom fields (Defect Type/Severity/priority)** —
  confirmed 2026-12-23 reporting BUG-MCP-009/010/011 (#134237-#134239). It only creates the issue (default
  tracker/priority), links it as a testcase→defect relation, and records the IssueStatusResult. A separate
  `update_issue(issue_id=..., assigned_to_id=..., custom_fields=[...])` call is required right after, for
  every defect, every time — don't assume `report_defect`'s own params (`defect_priority_id` only sets the
  built-in Priority) cover the full §4.3b field set.
- **`C:\crux-redmine`'s default `REDMINE_PORT` (3015, in `.env`) can collide with other sessions' leftover
  Docker stacks** — on 2026-12-23 an unrelated stack (`redmine6platform-funcretest`) was still holding 3015
  from an earlier session. Don't stop someone else's running container to free the port; instead move this
  stack's own `.env` `REDMINE_PORT` to an unused one (3021 was used this time — check `docker ps` first) and
  note the change in that session's handoff. The MCP/crux-core services talk to Redmine over the internal
  Docker network (`http://redmine:3000`) regardless of the host port, so changing it doesn't affect
  `redmineflux-local`'s `localhost:8082/mcp` connector config at all.
- **Shift Management plugin API (ticket #133496) request-shape quirks** found while hand-building fixtures
  directly against `/shift_management/api/v1/*` (not bugs, just what each endpoint expects): `POST
  shift_assignments` takes `user_ids` top-level but `shift_id`/`effective_from`/`effective_to` nested under a
  `shift_assignment` key; `POST teams/:id/team_members` and `POST user_band_assignments` take `user_id(s)` /
  `band_id` top-level with **no** wrapper object; `holidays` uses `holiday_date` (not `date`), and a holiday
  takes `schema_id` itself rather than the schema listing its holidays; `leave_policy_bands` needs
  `band_details_attributes: [{leave_type_id, days}]`, not a bare `rows` array. Also: assigning a leave policy
  band to a user auto-creates their leave balance for that type/year — a separate `create_leave_balance` call
  for the same user/type/year is correctly refused as a duplicate. See
  `MCP_SHIFT_MANAGEMENT_TOOL_COVERAGE.md`'s Fixtures section for the full fixture inventory (roles/users/ids).
- **The `redmineflux-local` MCP connector: initial connect vs. mid-session reconnect are two different things —
  don't conflate them.** If the Docker stack it points at isn't up **yet when a Claude Code session starts**, the
  very first connection attempt fails `ECONNREFUSED` and is never retried — a session restart (with the stack
  already up) is the only fix for *that* case. But once a session is already connected, a later **restart of
  just the `mcp` container** (e.g. to flip `REDMINEFLUX_READ_ONLY`, or because the Shift Management plugin was
  pulled out and back in) does **not** need a session restart — confirmed 2026-12-23: `docker compose restart
  mcp` twice in the same session, and both times the tools (`mcp__redmineflux-local__*`) came back on their own
  within a few seconds, no `ECONNREFUSED`, no reload needed. Also, the connector is fixed to a single API key
  (currently the local stack's **Administrator**), who bypasses every Redmine permission check — so this
  connector alone can never be used to test permission-denial paths. Confirm who it authenticates as with
  `redmineflux_core_get_current_user` before relying on it for a permission test; use direct REST calls with
  each fixture user's own key instead (same dual-verification method used throughout this plugin's suites).
- **The `redmineflux-mcp` repo's `tests/` directory is not shipped in the built `mcp` Docker image** (only
  `src/` and `pyproject.toml` are) — to run the dev's own unit suite inside the container, `docker cp tests
  <container>:/app/tests` first, then `pip install "pytest>=8.0,<9.0" "pytest-asyncio>=0.23,<2.0"` (matching
  `pyproject.toml`'s `[project.optional-dependencies].dev` range) inside the container. Run from inside
  `tests/unit/` (the top-level `tests/` also has integration tests — `test_claude_api.py`,
  `test_role_scenarios.py` — that need a live Claude API / role-scenario setup and aren't part of the unit
  suite). Don't pass `-p no:logging` to suppress the noisy atexit "Logging error" spam at the end of the run —
  that plugin also provides the `caplog` fixture, so disabling it makes unrelated tests error with "fixture
  'caplog' not found". A container with its own `REDMINEFLUX_READ_ONLY`/`REDMINEFLUX_TRANSPORT` env vars set
  (as this stack's `docker-compose.yml` does) will fail `test_config.py`'s "default value when unset" tests —
  confirmed as a test-environment artifact (`patch.dict(..., clear=False)` lets the container's real env leak
  through), not a product bug.
- **This local disposable stack's `admin` web password is no longer `admin`/`admin`** (changed by an earlier
  session) — API-key-based tool calls are unaffected, but a Playwright/browser UI check needs a real login. Fix:
  `docker compose exec -e SECRET_KEY_BASE=<from .env> redmine rails runner 'u=User.find_by(login:"admin");
  u.password=u.password_confirmation="<new-password>"; u.must_change_passwd=false; u.save!'` — safe on this
  disposable local stack only, never do this on a shared or production instance.
- **Shift Management plugin (#133496): 3 confirmed bugs from the 2026-12-23 execution pass**, all `bugs/open/`:
  `BUG-MCP-009` (every permission refusal across all 16 gated controllers is a bare `{"error":"Forbidden"}`,
  never naming the actual missing permission — `require_permission(perm)` discards `perm` before calling
  `render_forbidden`); `BUG-MCP-010` (`assign_shift`/`add_team_members` silently create an orphan record for a
  nonexistent user id instead of refusing it per-id — `belongs_to :user` has no existence validation enforced,
  confirmed in two separate models); `BUG-MCP-011` (`delete_holiday_schema` has no in-use guard at all, unlike
  every sibling delete-while-referenced guard in this plugin — can silently wipe every effective holiday for
  the whole org if the deleted schema was the active one). Two things that looked like bugs turned out not to
  be, on reading the source: `get_dashboard` is deliberately ungated (matches the web UI's own "the dashboard
  must never dead-end a user with no permissions" redirect design, documented in
  `shift_dashboard_controller.rb`'s own comment); and `request_shift_change`'s "active shift assignment" check
  is against **today's date**, not the request's `from_date` — read the tool's own doc literally ("needs a
  current shift assignment") rather than assuming it means "covering the requested date."
- **`redmineflux_platform_create_leave` (ticket #130154) is completely broken on the
  `C:\redmine v6 - platform` real-dump stack as of 2026-12-10** — every attempt, for every user and every leave
  type, fails with a 500 due to `rf_leaves.leave_type` (a separate, legacy, NOT NULL string column from the
  correctly-populated `leave_type_id`) never being set. Confirmed independently through the Platform's own web
  UI (`/redmineflux_platform/list/leaves/new`), so this is NOT an MCP-tool bug — filed as `BUG-MCP-008`. Blocks
  any TC needing a live leave request (approve/reject/cancel/visibility/band-gating) until fixed upstream.
- **A new MCP tool group's tools may not appear in an already-open Claude Code session even after the
  connector itself is reachable and the `mcp` service has restarted** — adding a brand-new connector entry to
  `.mcp.json` mid-session needed one full client reconnect before `mcp__redmineflux-platform-local__*` tools
  became callable (2026-12-10, ticket #130154 setup). By contrast, restarting the *same already-connected*
  service with a changed env var (`REDMINEFLUX_LEGACY_TOOLS=true`) did NOT need a reconnect — the legacy tools
  simply appeared via ToolSearch once the container was back up. The distinction seems to be "brand-new
  connector" vs. "existing connector, server restarted."
- **`redmineflux_platform_create_contact_link`'s real parameter names are `organization_id`/`contact_id`/
  `role_type`/`is_primary`**, not the more generic-sounding `linkable_type`/`linkable_id`/`relationship` a
  first guess might reach for — the tool's own Pydantic validation error on a wrong first call names the real
  schema clearly, so this is a one-retry fix, not a silent misbehavior.
- **`redmineflux_platform_activate_holiday_scheme` is correctly documented as destructive across the whole
  real-dump environment** ("switches off the previously active scheme... changes working-day counts in every
  app") — deliberately not exercised against this real-dump stack's actual `[ACTIVE]` scheme during TC-MCP-095;
  tested everything else (create/clone/add holiday/list/delete) on fully disposable, never-activated scheme
  copies instead. Activate/deactivate itself remains unverified live on this environment.
- **Helpdesk SLA "breached" status has two independent code paths that can disagree if Sidekiq isn't running.**
  `redmineflux_helpdesk_dashboard`'s per-ticket badge reads `RfIssueSlaStatus#sla_health_status`, which checks
  the live deadline (`seconds_remaining <= 0`) in addition to the `response_breached`/`resolution_breached` DB
  columns. `get_sla_status`, `sla_analytics`, and `list_tickets(sla=...)` read *only* those DB columns. The
  columns are set *exclusively* by `Helpdesk::SlaMonitorWorker`, a Sidekiq job scheduled every 2 minutes
  (`config/sidekiq.yml`) — never by any request-time code. **`C:\crux-redmine`'s `docker-compose.yml` has no
  Sidekiq service at all**, so on this stack those columns never get set, and a ticket whose deadline has
  passed will show "breached" on `dashboard` but "not breached" on every other SLA tool — looks exactly like a
  bug (filed once as BUG-MCP-006 — no, BUG-MCP-007 — then closed as not-a-bug after independently starting
  Sidekiq and confirming it resolves within one 2-minute cycle). **Before concluding dashboard-vs-other-tool SLA
  figures disagree, start Sidekiq manually first** (`bundle exec sidekiq -r ./config/environment.rb -q helpdesk
  -q helpdesk_emails -q mailers -q default`, run from `/usr/src/redmine` inside the `redmine` container — note
  `config/sidekiq.yml` lives under the *plugin's* own `config/`, not the app root's, but Sidekiq still finds and
  loads it automatically once the Rails app boots) and wait ~2 minutes before treating a mismatch as real.
- **A helpdesk customer's organization can only be set at `create_customer` time; no MCP tool can change it
  afterward.** `update_customer` doesn't expose `rf_organization_id` at all, and `update_project_customer`'s own
  `rf_organization_id` parameter is silently ignored by design — `apply_package_aware_attrs` always re-derives
  the organization from the *customer's own* `rf_organization_id` field (per a `BUG-HLP-064/065` fix already on
  this branch, confirmed via source read, not a regression). If an existing customer's org needs changing for a
  fixture, there is currently no MCP path — only the native UI, or re-creating the customer.
- **Testcase milestones can only be linked to a run via `ci_bootstrap_run`'s own `milestone` parameter** — plain
  `create_run`/`update_run` have no `milestone_id` field at all (checked both schemas). Milestone report/
  burndown numbers are otherwise correct once a CI-bootstrapped run exists.
- **Any time-logging call on an instance that also has `redmineflux_budget_and_audit` installed requires the
  target issue to have a native Redmine Issue Category AND an approved-hours budget for that (project,
  category) pair** — otherwise every time-logging tool (`core_log_time`, `add_conversation` with `log_hours`,
  the native Log Time form, raw `/time_entries.json`) fails with `"Category can not be blank"`. Root-caused via
  Rails console to `budget_and_audit`'s own `TimeEntry` patch (`check_approved_hour`); completely unrelated to
  Helpdesk or Testcase Management. Fix: `redmineflux_core_update_issue(issue_id, category_id=...)` then
  `redmineflux_budget_audit_set_budget(project_id, category_id, hours, comment)` before logging any time.
  `core_log_time`'s own docstring already documents this exact error and recovery steps — read it before
  re-diagnosing from scratch.
- **Helpdesk's `require_admin_or_manage_helpdesk`-style permission gates (Reports, and likely others sharing the
  pattern) check `allowed_to?(..., nil, global: true)`** — true if the user holds that permission on ANY
  project, not just the one the request concerns. This is intentional, pre-existing design (own code comment
  cites `BUG-HLP-057`: an earlier version of this check didn't recognize `export_helpdesk_reports` as its own
  permission at all), not a new defect — but it means a "zero helpdesk permission" test fixture is only valid
  if that user ALSO has zero elevated role on every OTHER project on the instance. Before trusting such a
  fixture, dump the user's full cross-project membership list (not just their role on the project under test).
  The Helpdesk Settings admin-only gate, by contrast, genuinely checks `User.current.admin?` with no global-role
  shortcut — confirmed both Manager and Reporter roles refused identically there.
- **`add_project_customer`'s own error message can be misleading.** "Warning: No project-customer records were
  created. One or more customer IDs may not exist or may already be linked to this project." is shown even when
  the *real* reason is a different missing required field (e.g. `rf_support_level_id`) — the raw REST endpoint's
  own JSON response (`{"errors":[{"customer_id":N,"errors":["Rf support level Support Level is required"]}]}`)
  has the actual reason; the MCP tool's generic summary doesn't surface it.
- **`get_run_testcases`'s formatted text output doesn't surface the per-result assignee field**, even though
  `reassign_run_testcases` correctly sets it and the raw REST response (`GET /testcase_mcp/projects/:id/runs/
  :id/testcases.json`) shows it plainly under each result's `assignee` key. A presentation gap in one tool's
  text formatting, not a data-correctness issue — check the raw REST response before concluding a reassignment
  "didn't take."

## Confirmed Working

- **Ticket #130154 (Redmineflux MCP Server: align all tools with the Redmineflux Platform), 8/9 TCs confirmed,
  2026-12-10.** See `testcases/MCP_PLATFORM_TOOL_ALIGNMENT.md` (TC-MCP-091–099). The new `redmineflux_platform_*`
  tool group (90 tools) loads correctly and independently of which consumer plugins are installed; all 6
  installed consumer plugins (timesheet, workload, crm, helpdesk, invoice — shift_management needs no alias at
  all) correctly defer to it rather than duplicating shared records, with their own legacy tools genuinely
  working as thin aliases when `REDMINEFLUX_LEGACY_TOOLS=true` (verified 5/5 sampled, none 404'd). Full CRUD
  confirmed working for teams/members/departments, organizations/contacts/contact-links, holiday schemes/
  holidays/working-day checks, audit events (admin-only, 403 for non-admin confirmed via direct REST call) and
  Platform settings (inheritance-from-Workload provenance detail matches the web UI exactly). Only leave
  request creation itself is broken (BUG-MCP-008 above), blocking that one TC's remaining steps.
- **#129311 (Testcase Management tool coverage, 66→100 tools) and #129322 (Helpdesk tool coverage, 77→87
  tools) — both fully confirmed, 2026-11-24.** See `testcases/MCP_TESTCASE_MANAGEMENT_TOOL_COVERAGE.md`
  (18/18 PASS) and `testcases/MCP_HELPDESK_TOOL_COVERAGE_V2.md` (17/17 PASS — the initial BUG-MCP-007 finding
  was root-caused to a missing Sidekiq worker and closed as not-a-bug, see below). Tool counts
  live-verified exact against each ticket's own acceptance criterion.
- Milestone full lifecycle (create/rename/close/reopen/delete), exploratory sessions (full lifecycle +
  closed-session lock), Run Comparison, Automation Dashboard, Most Failed/Slow/Flaky, Quality HQ, Testcase
  Activity, requirements (full CRUD + publish + the cross-project link-skip rule), requirement templates
  (admin-only), run reassignment, defect linking, CI bootstrap/ingest, read-only mode blocking every new write
  tool in both plugins.
- Support package assignment + `apply_to_customers` (including correctly skipping a hand-overridden customer's
  SLA), prepaid budget history, support-level pre-assignment check, KB attachment upload, ticket Product field
  (incl. inactive-product refusal), `list_tickets`'s 16 filters, `add_conversation`/`core_log_time`'s support
  package field (DB-verified), customer CSV import with per-row success/fail reporting, Helpdesk Settings
  admin-only enforcement.

## Recurring Issues

- (none open currently — BUG-MCP-007, the Helpdesk `dashboard` SLA-badge "mismatch," was closed 2026-11-24 as
  not-a-bug; see the Sidekiq-dependency Known Quirk above. BUG-MCP-008, leave-request creation 500 on
  `rf_leaves.leave_type`, was closed 2026-12-10 as not-a-bug — see below.)

## ⚠️ A developer's "this is a test-environment artifact" challenge deserves escalating rigor, not just one counter-test

`BUG-MCP-008` (leave-request creation 500) was challenged by the developer as an artifact of the real-dump
stack's unusual history. A first counter-test (genuine upgrade path, real Shift Management data) still left a
narrower "but it's real on upgrades-from-an-older-schema" claim standing. A second, sharper developer challenge
(44 leaves created with zero errors on their own never-had-Platform instance) prompted a third, more decisive
test: seeding a genuine Workload-native leave replicating the real dump's exact unmapped-row shape before the
upgrade — still zero errors. The finding that actually settled it was reading the model source
(`RfLeave::LEAVE_TYPES` in both `redmineflux_workload` and `redmineflux_shift_management`): neither plugin's
standard "apply leave" UI can *ever* submit an unmapped `leave_type` value, so the disputed data shape is
unreachable through any real customer usage. **Lesson: when a counter-test still leaves a narrower claim
standing, check whether the model/validation layer itself can ever produce the disputed data shape at all,
before accepting that narrower claim as final.** Closed 2026-12-10 as NOT A BUG, cross-referenced in
`plugins/redmineflux_platform_qa/docs/PLATFORM_MEMORY.md` (fuller writeup lives there, same root cause as
`BUG-PLT-061`).

## Environment Notes

- Vendor KB source: https://www.redmineflux.com/knowledge-base/plugins/redmineflux-mcp/
- KB ingested 2026-09-15. Re-check the KB for revisions before each new cycle; the vendor revises these pages.
- `C:\crux-redmine` has `redmineflux_testcase_management`, `redmineflux_helpdesk`, and
  `redmineflux_budget_and_audit` ALL installed together — any single-plugin test can trip over another
  plugin's precondition (category/budget for time-logging, TimelogController's strict param allow-list for
  support packages) even when the finding has nothing to do with the plugin actually under test. Check which
  plugin a validation error actually originates from (grep the message text across `plugins/*/app`,
  `plugins/*/lib`) before assuming it belongs to the plugin you're testing.

## ⚠️ As of 2026-12-11, the production and local-dev MCP connectors are on different versions for ticket #130154 — check which one before trusting a duplicate-tool claim

The `redmineflux-platform-local` connector (dev server behind `C:\redmine v6 - platform`, localhost:3013) runs
the dev's `feature/platform-tools` branch: the Platform tool group, plus every old shared-record tool in
Timesheet/Invoice/CRM/Helpdesk/Workload either removed or turned into a documented thin alias of a
`redmineflux_platform_*` tool. The production `redmineflux` connector (`flux.zehntech.com`) is still on the
**old, pre-#130154** tool set — confirmed directly: `redmineflux_workload_holiday_create`, `_leave_action`,
`_member_add/update/remove`, `_create_team_or_skill` and similar duplicate tools are still live there, with no
Platform-forwarding docstring at all. This is expected while the branch sits "In QA"/unmerged (dev's own
journal on #130154: "Remaining: Review, then commit and push") — **not** a regression or an incomplete fix.
**Lesson: before testing or reporting on anything #130154-related (a duplicate tool, a Platform tool, a
legacy-alias claim), confirm which connector is in play** — `redmineflux-platform-local` for the actual branch
implementation, `redmineflux` for current production/released behavior — since they give different,
both-correct answers until the branch ships. Full audit: `testcases/MCP_TOOL_DUPLICATE_AUDIT.md` (TC-MCP-100–106).

**Reusable audit technique** (used for the above, worth repeating for any future tool-set audit): for each
plugin's keyword set (e.g. "timesheet team", "crm contact company", "shift_management team department holiday
leave band"), run `ToolSearch` with `"+<connector> <keywords>"` to list that plugin's live tool group, then read
each tool's own docstring for forwarding/alias language ("use redmineflux_platform_X instead", "still works and
does the same as...") rather than guessing from the tool name alone — the docstrings turned out to state the
forwarding behavior explicitly and were the fastest way to confirm a tool was a genuine alias vs. a leftover
duplicate vs. fully removed (a direct `select:<tool_name>` lookup returning "No matching deferred tools found"
is the clean signal for full removal, as with `redmineflux_invoice_list_customers`).
