# Handoff — Redmineflux MCP Server

## Last Session

- Date: 2026-12-23
- Redmine Version: 6.0-bookworm (local Docker, `C:\crux-redmine`, moved to `localhost:3021` this session)
- Environment: `C:\crux-redmine` (MCP `localhost:8082/mcp`, admin API key
  `a47f42bc539c5bfe3a10cc392838fa5c8d2e7a35`)

> Sessions between 2026-11-20 and 2026-11-24 (SDK2/OAuth suite completion, the Nuitka-binary coverage suite,
> BUG-MCP-004/005/006) were tracked in detail across `TIME_LOG.md` and this plugin's bug files; see
> `MCP_SDK2_OAUTH_SIGNIN.md` and `MCP_NUITKA_BINARY_COVERAGE.md` for that work's own status. This section
> always reflects only the most recent session — see Run History below for the full log.

## Completed This Session (2026-12-23)

- Pulled production ticket **#133496** ("MCP Server: Shift Management plugin integration") — new
  `redmineflux_shift_management_*` MCP tool group (88 tools) over new `/shift_management/api/v1` endpoints on
  the Shift Management plugin side (rsm-179). User had already pulled both repos onto `C:\crux-redmine`
  (`plugins/redmineflux_shift_management`, `services/redmineflux-mcp`) before this session started.
- Brought the `C:\crux-redmine` stack up (`docker compose up -d --build`). Default `REDMINE_PORT=3015` was
  occupied by an unrelated leftover stack (`redmine6platform-funcretest`, a different session's container, left
  untouched) — moved this stack's `.env` to `REDMINE_PORT=3021` instead (documented in `.env` itself); no other
  port or service in the compose file changed.
- **Confirmed tool registration live**, pre-fixture: `docker compose logs mcp` shows `Loaded plugin:
  shift_management — 88 tools`, matching the implementation spec
  (`services/redmineflux-mcp/backlogs/specification/RMCP-062-spec-shift-management-tools.md`) exactly. Also
  confirmed the plugin's own discovery endpoint (`GET /shift_management/api/v1`) returns the required
  top-level `plugin` key, not just a bare 200.
- Read `init.rb`'s permission block: all 16 Shift Management permissions are **global** (not project-scoped),
  assignable to any role without project membership; `apply_leave` and `request_shift_change` are
  deliberately ungated for every authenticated user (rsm-071/rsm-076).
- **Wrote `MCP_SHIFT_MANAGEMENT_TOOL_COVERAGE.md`** (TC-MCP-107–128, 22 TCs covering all 88 tools, grouped by
  capability area — same density convention as the Helpdesk/Testcase Management tool-coverage suites), plus a
  Fixtures-needed list. **Not yet executed** — the `redmineflux-local` MCP connector was still `ECONNREFUSED`
  at session start (stack wasn't up yet) and never reconnected mid-session; execution needs a session that
  starts with the stack already running, or can proceed via direct REST calls against
  `/shift_management/api/v1` the same way prior sessions dual-verified tool results.
- **Fixtures built and verified live** (via REST, since role/user creation isn't exposed through the MCP tool
  layer): project **"Crux Shift Management Agent Test Project" (id=22)**; 3 new global-permission roles —
  **SM Full Access (id=12,** all 16 permissions**), SM Leave Approver (id=13,** `view_leave`+`approve_leave`**),
  SM Shift Manager (id=14,** `manage_shifts`**)**; 5 new users — `sm.full.access` (34), `sm.leave.approver`
  (35), `sm.shift.manager` (36), `sm.team.lead` (37), `sm.team.member` (38) — the first 3 are project-22
  members with their matching role, the lead/member pair hold **zero** project memberships and **zero**
  Shift Management permissions on purpose (proves the ungated `apply_leave`/`request_shift_change` paths and
  the team-lead-based, not-permission-based, approval path). Reused `zeropermtest` (id 28, pre-existing clean
  fixture) for the zero-permission / unrelated-non-approver negative path.
  Disposable data: Department "QA Fixture Department" (1); Team "QA Fixture Team" (10, lead=sm.team.lead,
  member=sm.team.member); Shift "QA Fixture Morning Shift" (1, 09:00–17:00) assigned to sm.team.member
  (assignment id 1, 2026-12-24–2027-01-24); 2 Leave Types — "QA Fixture Annual Leave" (1, **in-band**) and
  "QA Fixture Sick Leave" (2, **deliberately out-of-band**, for TC-MCP-118's gating negative check); Leave
  Policy Band "QA Fixture Band" (1, allows only leave type 1, 10 days/year) assigned to sm.team.member (this
  auto-created their Leave Balance, confirmed via `list_leave_balances` — 10.0 available, no separate
  `create_leave_balance` call needed/possible once a band is assigned); Holiday "QA Fixture Holiday" (1,
  2027-01-01) linked to Holiday Schema "QA Fixture Holiday Schema" (1).
  **API quirks found while building these** (also logged to `MCP_MEMORY.md`): role creation is **not**
  exposed over Redmine's REST API (403, HTML-only controller) — used `rails runner` instead (needs
  `-e SECRET_KEY_BASE=...` passed explicitly to `docker compose exec`, since the official image's entrypoint
  only exports it inside its own `rails server` process, not to a fresh `exec` session). Several
  Shift Management endpoints mix top-level and nested-resource param shapes inconsistently: `shift_assignments`
  create takes `user_ids` top-level but `shift_id`/`effective_from`/`effective_to` nested under
  `shift_assignment`; `team_members`/`user_band_assignments` take `user_id(s)`/`band_id` top-level with **no**
  wrapper object at all; `holidays` uses `holiday_date` (not `date`) and takes `schema_id` directly on the
  holiday. None of this is a bug — it's just what the TCs' actual request bodies need to look like.

- **Session resumed (same date, after a session restart): `redmineflux-local` connector came up correctly**
  once the Claude Code session was restarted with the `C:\crux-redmine` stack already running (the connector
  only connects at session start — this was the fix the earlier entry predicted would be needed). `ToolSearch`
  confirmed exactly 88 `redmineflux_shift_management_*` tools, satisfying TC-MCP-107(c).
- **Executed all 22 TCs (TC-MCP-107-128) against the fixtures above.** The connector authenticates as a single
  fixed API key (Redmine Administrator, who bypasses every permission check), so CRUD mechanics/validation/
  error-handling were exercised through the real MCP tools, while every permission-gating assertion was
  verified by direct REST call with each fixture user's own key - same dual-verification method. **Result:
  19/22 PASS, 3 FAIL.** Full per-TC detail (including two design notes that were investigated and confirmed
  not bugs - `get_dashboard`'s intentional non-gating, and `request_shift_change`'s "today", not
  requested-date, assignment check) is in `MCP_SHIFT_MANAGEMENT_TOOL_COVERAGE.md`'s own Result fields.
- **Filed 3 new bugs**, all `bugs/open/`:
  - **BUG-MCP-009** - every Shift Management API permission refusal returns a bare `{"error":"Forbidden"}`
    (or, through the MCP layer's own generic fallback, "ask your Redmineflux administrator...") , never naming
    the actual missing permission - `require_permission(perm)` receives the specific permission but discards it
    before calling `render_forbidden`. Confirmed uniform across all 16 of the plugin's gated controllers.
    Directly contradicts #133496's own acceptance criterion ("permission refusal messages name what's
    missing").
  - **BUG-MCP-010** - `assign_shift` and `add_team_members` (bulk-add tools) silently create an orphan record
    for a nonexistent user id instead of refusing it per-id as their own documented "per-person status"
    behavior promises - confirmed in two separate controllers/models, same missing-existence-validation root
    cause (`belongs_to :user` with no enforced existence check).
  - **BUG-MCP-011** - `delete_holiday_schema` is never refused even while holidays reference it, unlike every
    sibling "delete while referenced" guard elsewhere in the plugin (shifts, leave types, policy bands,
    departments - all independently confirmed working). Deleting the active schema silently orphaned a
    holiday and made `list_effective_holidays` report zero holidays for the org with no warning.
- **Reported to production same day, per explicit user approval** (user specified the full flow: testcases →
  suite → run → report_defect, same pattern as `BUG-MCP-008`'s report): created 1 aggregate testcase (#134214)
  + 22 per-TC testcases (#134215-#134236, TC-MCP-107-128) in suite "MCP" (#308); created Run #762 "Shift
  Management MCP Tool Coverage — 2026-12-23" (environment "Docker + Redmine 6 + Chrome + Default theme",
  assignee **Sourabh Singh**); recorded 19 Passed results via one bulk call; filed 3 defects via
  `report_defect` (never `bulk_create_status_results` for the defect-linking part — see §4.3d's documented
  incident) — **#134237 (BUG-MCP-009, Medium)**, **#134238 (BUG-MCP-010, Medium — linked to both TC-MCP-111 and
  TC-MCP-121, same root cause)**, **#134239 (BUG-MCP-011, raised to High for the production Priority/Severity
  mapping given its org-wide silent-data-loss impact)**; all 3 assigned to **Prashant Chaurasia**, with Defect
  Type/Severity/priority custom fields set via a follow-up `update_issue` call each (`report_defect` doesn't set
  custom fields). All 3 also linked to the aggregate testcase #134214 (3 Failed result rows, one per defect).
  Verified end-to-end via `get_run_testcases`: 19 Passed / 4 Failed (aggregate + TC-111/120/121), matching the
  local suite file exactly. Local bug files and `bugs/_index.md` updated with the production issue IDs.
- **Fixtures left in place** (not yet torn down) in case a future session needs to re-verify any of the 3 bugs
  once a fix lands; tear-down is the next session's first housekeeping step once that's no longer needed.

## Completed Prior Session (2026-12-10)

- Stood up a new dedicated local MCP server for ticket **#130154** ("Redmineflux MCP Server: align all tools
  with the Redmineflux Platform"), on the same real-dump stack used for `PLATFORM_DATA_MIGRATION_INTEGRITY.md`
  (`C:\redmine v6 - platform`, `localhost:3013`). Built from `redmineflux-mcp` repo, branch
  `feature/platform-tools`, commit `135daa1`. Fixed a misplaced checkout (`plugins/redmineflux-mcp` →
  `services/redmineflux-mcp` — it is a standalone Python service, not a Redmine plugin). Exposed at
  `http://localhost:8084/mcp`, registered as the `redmineflux-platform-local` MCP connector.
- Wrote and **fully executed** a new suite, `MCP_PLATFORM_TOOL_ALIGNMENT.md` (TC-MCP-091–099), covering every
  claim in #130154's own description: the new `redmineflux_platform_*` tool group (90 tools), the 6 installed
  consumer plugins' own tools correctly deferring (not duplicating) shared records, full CRUD on teams/
  departments, organizations/contacts/contact-links, holiday schemes/holidays/working-day checks, leave types/
  bands/band-assignments/requests, audit events (admin-only) and Platform settings, legacy-tool-alias behavior
  (`REDMINEFLUX_LEGACY_TOOLS=true`), and install-matrix independence.
- Result: **8/9 PASS**, 1 **BLOCKED**. Found and filed **BUG-MCP-008**: creating ANY leave request (any user,
  any type) fails with a 500 — `rf_leaves.leave_type` NOT NULL constraint violation, reproduced identically
  through both the MCP tool and the Platform's own web UI, so this is a genuine Platform plugin bug, not an
  MCP-layer defect. Blocks TC-MCP-096's remaining steps (approve/reject/cancel, visibility, band-gating) until
  fixed. Not yet reported to production.
- All disposable test fixtures (team, department, organization, contact, contact link, 2 holiday schemes, 1
  holiday, 1 leave type, 1 leave band, 1 band assignment, 1 non-admin fixture user, 1 temporary API token)
  were created and cleaned up live; nothing was left in the real-dump environment beyond the expected new
  audit-trail entries those operations themselves generated.
- TC-MCP-099 (install-matrix) was confirmed by architecture/code reasoning rather than a second live stack —
  an explicit user decision (asked via AskUserQuestion) given the strong existing startup-log evidence from
  TC-MCP-091/092 and the lower priority of spinning up a second disposable Redmine instance for this one check.

## Completed Prior Session (2026-11-24)

- Read production **#129311** (Testcase Management tool coverage, 66→100 tools) and **#129322** (Helpdesk tool
  coverage, 77→87 tools), both "Implemented and ready/released for QA".
- Pulled `redmineflux_testcase_management` (master, rtc-048) and `redmineflux_helpdesk` (master, HD-13) onto
  `C:\crux-redmine`'s `plugins/`; confirmed `redmineflux-mcp` (already 1.1.16) already includes every commit
  both tickets name (`git merge-base --is-ancestor`), so no mcp pull was needed this time.
- Restarted `redmine` + `mcp`; one new core migration ran clean, both plugins re-detected cleanly, both tool
  counts (100 testcase, 87 helpdesk) matched each ticket's acceptance criterion exactly.
- Wrote and **fully executed** two new suites: `MCP_TESTCASE_MANAGEMENT_TOOL_COVERAGE.md` (TC-MCP-056–073,
  18/18 PASS) and `MCP_HELPDESK_TOOL_COVERAGE_V2.md` (TC-MCP-074–090, 17/17 PASS after reclassification — see
  below). Built all fixtures live: Enable Milestones (plugin setting), a limited-member/non-member/private-project
  trio for the Testcase Management permission TCs, and an org+global-SLA+support-package+products+customer+
  KB-attachment set for Helpdesk, plus an Issue Category + approved-hours budget needed only because
  `redmineflux_budget_and_audit` is also installed on this instance.
- Found, reported, then **closed as not-a-bug BUG-MCP-007**: the new Helpdesk `dashboard` tool's per-ticket
  "SLA breached" badge initially looked like it disagreed with its own aggregate counter and with
  `get_sla_status`/`sla_analytics`/`list_tickets(sla=...)`. Reported to production (#129351), developer
  responded that this was a missing-Sidekiq-worker environment issue, not a code defect. **Independently
  re-verified this claim in full** (not taken on faith) by manually starting `Helpdesk::SlaMonitorWorker`'s
  Sidekiq process against the same stack/DB and confirming all 4 tools converged exactly after one 2-minute
  cron cycle. Closed #129351 (Done/closed-category; "Won't Fix" was attempted first but refused by this
  account's workflow permissions on the Bug tracker). Full before/after evidence in
  `bugs/closed/BUG-MCP-007.md` and as a Known Quirk in `MCP_MEMORY.md`.
- Investigated and ruled out two further apparent bugs as pre-existing, documented, non-regression behavior
  (not filed): a permission-check "bypass" that was actually a fixture user's own incidental cross-project role
  (Helpdesk's Reports gate is intentionally global, not project-scoped, per its own `BUG-HLP-057` comment),
  and `update_project_customer`'s silently-ignored `rf_organization_id` param (organization now lives on the
  customer record only, per `BUG-HLP-064/065`, already fixed before this session).

## In Progress

- **`MCP_SHIFT_MANAGEMENT_TOOL_COVERAGE.md` (TC-MCP-107-128) is fully executed and, as of the same-day retest
  pass, all 22 TCs PASS and all 8 of #133496's own acceptance criteria PASS (8/8)** — BUG-MCP-009/010/011 were
  retested after a plugin `master` pull (commit `39a73d8`) and confirmed fixed, all 3 moved to `bugs/closed/`,
  and production issues #134237/#134238/#134239 synced to Done/100%. Run #762 is now **23/23 Passed** — the
  aggregate testcase's (#134214) own sync call was blocked twice by the auto-mode classifier, but the user
  explicitly approved it in a follow-up message and it then went through cleanly. Fixtures (project 22, roles
  12-14, users 34-38, department/team/shift/shift-change-request/leave-type/band/holiday rows, plus this retest
  pass's own throwaway shift/team/schema/holiday) have all been built and torn down within the same session —
  nothing is left in place. **This plugin is at 0 open bugs.**
- `MCP_PLATFORM_TOOL_ALIGNMENT.md` TC-MCP-096 is BLOCKED (not complete) pending a fix for `BUG-MCP-008`; once
  fixed, re-run its remaining steps (approve/reject/cancel, visibility, band-gating) and update the suite file
  and this handoff.
- TC-MCP-099's install-matrix confirmation is architecture-based only (see suite file) — a second, lighter
  disposable Platform-only stack would upgrade it to a live confirmation if ever prioritized.

## Blockers

- ~~`BUG-MCP-008` (open) blocks TC-MCP-096 completion~~ — **superseded 2026-12-10: closed same day as NOT A
  BUG, see addendum below. TC-MCP-096 is no longer blocked by a real defect; it can be retested as a normal
  fixture rebuild whenever next picked up.**
- None blocking for the new Shift Management suite — it is fully executed and reported to production (Run
  #762, defects #134237/#134238/#134239, all open pending a developer fix).

## Next Session Start Point

- **Shift Management (#133496): BUG-MCP-009/010/011 reported to production (Run #762, defects
  #134237/#134238/#134239) — watch for developer response, then retest and tear down this session's disposable
  fixtures.** See this file's 2026-12-23 "Completed This Session" entry and
  `MCP_SHIFT_MANAGEMENT_TOOL_COVERAGE.md`'s per-TC Result fields for full detail on all 3 bugs and the 19 PASS
  TCs.
- `BUG-MCP-008` reported to production same day: aggregate testcase #131625 plus one production testcase per
  local TC (TC-MCP-091…099 → #131627…#131635), all in suite "MCP" #308 / Run #726 (open, assigned Sourabh
  Singh), defect #131626 (assigned Prashant Chaurasia). #131625 and #131632 (TC-MCP-096) are marked Blocked;
  the other 8 are Passed.
- **Superseded same day: `BUG-MCP-008` (and its related `BUG-PLT-061`/#131569) were challenged by the
  developer as test-environment artifacts, re-tested three independent times on disposable fresh/upgrade
  Docker stacks (all zero errors), and closed as NOT A BUG — see addendum below. No dev fix is needed.**
- **Superseded 2026-12-11: TC-MCP-096 retested, PASS.** The real-dump stack's one genuinely unmapped legacy
  row was repaired (same as migration 026 would do on a clean upgrade — no code change), fresh fixtures built,
  and all 4 remaining steps (file+visibility, approve/reject/cancel+authorization, calculate-days, band
  gating) retested and confirmed PASS. See this file's Run History (2026-12-11 row) and
  `MCP_PLATFORM_TOOL_ALIGNMENT.md`'s own updated TC-MCP-096 entry for full detail. **Production sync done
  2026-12-11, per explicit user approval: testcase #131632 (TC-MCP-096) and the aggregate #131625 both updated
  to Passed (#131625 needed a second Passed result filed — an older Blocked result happened to carry a higher
  internal result-ID, so the run matrix kept surfacing it as current; re-filing with a fresh result fixed it).
  Run #726 now 10/10 Passed and closed to Done (`update_run(state=3)`, confirmed via `get_run`: State 3,
  Closed: True).**
- Two non-bug tool-gap notes worth raising with the developer if a future round touches these tools again:
  (1) a *non-CI* run has no MCP path to link to a testcase milestone — only `ci_bootstrap_run`'s own
  `milestone` parameter can set one; (2) `get_run_testcases`'s formatted output doesn't surface the per-result
  assignee field `reassign_run_testcases` correctly sets (confirmed present in the raw REST response).
- If a future session needs to test SLA-breach-dependent tools on `C:\crux-redmine`, start Sidekiq first (see
  `MCP_MEMORY.md`'s Known Quirks) — this stack has no Sidekiq service in `docker-compose.yml` by default.
- The ~45 of 68 DevOps tools not yet directly exercised (per `MCP_DEVOPS_TOOL_COVERAGE.md`) remain a separate,
  lower-priority next-pass target.

## Open Bugs Found

- **BUG-MCP-009** (open, Medium) — Shift Management API permission refusals never name the missing permission
  (bare `{"error":"Forbidden"}` plugin-wide, plus a generic MCP-layer fallback that's no better). Reported to
  production as #134237 (Run #762), assigned Prashant Chaurasia.
- **BUG-MCP-010** (open, Medium) — `assign_shift`/`add_team_members` silently create orphan records for
  nonexistent user ids instead of refusing them per-id. Reported to production as #134238 (Run #762, linked to
  both TC-MCP-111 and TC-MCP-121), assigned Prashant Chaurasia.
- **BUG-MCP-011** (open, High) — `delete_holiday_schema` has no in-use guard; can silently wipe every
  effective holiday for the org. Reported to production as #134239 (Run #762), assigned Prashant Chaurasia.
- ~~**BUG-MCP-008** (open, High)~~ — **closed 2026-12-10 as NOT A BUG, test-environment artifact.**

**Addendum (2026-12-10, continued) — developer challenge, three-stage re-test, closed as NOT A BUG.** The
developer pushed back on both this bug and `BUG-PLT-061`, arguing the real-dump stack's `rf_leaves.leave_type`
column was a leftover from an environment that already had Platform installed before the dump was taken, and
pointing to their own Redmine 7 instance (never had Platform) where 44 leaves were created with zero errors.
Per the developer's and user's explicit instructions, ran three independent tests on disposable Docker stacks
(`C:\redmine-platform-fresh-test`, fully torn down via `docker compose down -v` after): (1) pure fresh install
with hand-seeded legacy leave-application rows — zero errors; (2) genuine upgrade path, all 6 consumer plugins
on real `master`, 2 real Shift Management leave applications filed through the actual UI, then switched to
`feature/plt-shared-entities` + Platform added — zero errors; (3) same as #2 but also seeding a genuine
Workload-native leave (`'planned'`) replicating the real dump's exact unmapped-row shape before the upgrade —
zero errors. Decisive finding: neither Workload's nor Shift Management's standard UI can ever submit an
unmapped `leave_type` value (both only ever use the 5 hardcoded codes migration 025 seeds), so this 500 cannot
occur on any genuine install or upgrade. Both `BUG-MCP-008` (#131626) and `BUG-PLT-061` (#131569) closed same
day as NOT A BUG — production journal comment posted, status set to Done (Won't Fix silently blocked by this
account's workflow permissions, same as `BUG-MCP-007`), done_ratio 100% confirmed via re-fetch on both. Local
file moved `bugs/open/` → `bugs/closed/`, `bugs/_index.md` updated. Full three-stage writeup in the closed
`BUG-MCP-008.md`'s "Root cause — NOT A BUG" section (cross-references the fuller version in
`plugins/redmineflux_platform_qa/bugs/closed/BUG-PLT-061.md`).

## Run History

> One row per test run / regression pass.

| Date | Redmine Version | Environment | Tested By | Summary |
|------|-----------------|-------------|-----------|---------|
| 2026-12-10 | Real production-dump upgrade-path build | `C:\redmine v6 - platform` (localhost:3013) + new `redmineflux-platform-local` MCP connector (localhost:8084) | Claude (guided by Sourabh Singh) | Stood up a new local MCP server for ticket #130154 (redmineflux-mcp, branch `feature/platform-tools`, commit `135daa1`), fixed a misplaced `plugins/`→`services/` checkout location, generated credentials via `rails runner` (admin password reset + API key gen, same SECRET_KEY_BASE gotcha as before). Wrote and fully executed `MCP_PLATFORM_TOOL_ALIGNMENT.md` (TC-MCP-091–099): 8/9 PASS, 1 BLOCKED. Filed **BUG-MCP-008** (leave-request creation 500, `rf_leaves.leave_type` NOT NULL violation, confirmed via both the MCP tool and the Platform's own web UI — a genuine app bug; cross-referenced with the related `BUG-PLT-061`/#131569, same root cause, different code path). All disposable fixtures created and cleaned up; real-dump data (teams, holiday schemes, organizations, leave requests) left untouched throughout. TC-MCP-099 confirmed by architecture/log reasoning per explicit user decision rather than a second live stack. Reported BUG-MCP-008 to production: aggregate testcase #131625 plus one production testcase per local TC (TC-MCP-091–099 → #131627–#131635), all in suite "MCP" #308 / Run #726 (open, assigned Sourabh Singh), defect #131626 (assigned Prashant Chaurasia). #131625 and #131632 (TC-MCP-096) marked Blocked; the other 8 Passed. |
| 2026-12-10 | Real production-dump upgrade-path build | `C:\redmine v6 - platform` (localhost:3013) + disposable Docker stacks (`C:\redmine-platform-fresh-test`) | Claude (guided by Sourabh Singh) | Developer challenged BUG-MCP-008/BUG-PLT-061 as test-environment artifacts; ran 3 independent empirical re-tests on disposable fresh/upgrade stacks (fresh install, clean upgrade, full realistic upgrade with a genuine Workload-native leave) — all zero errors, confirming neither plugin's UI can produce the unmapped leave_type value needed to trigger either bug. Both bugs closed same day as NOT A BUG; production #131569/#131626 synced Done/100%; local files moved to bugs/closed/. |
| 2026-09-15 | — | — | Claude | Authoring only — test cases written from the vendor KB, nothing executed. |
| 2026-11-19 | 6.0-bookworm (local Docker, localhost:3015) | Local (`C:\crux-redmine`) + production `ztflux` | Claude (guided by Sourabh Singh) | Wrote and executed `MCP_DEVOPS_TOOL_COVERAGE.md` directly at the MCP tool layer (no chat) per ticket #128756's own acceptance criteria — tool registration (0→68), permission-denial messaging, read-only mode blocking, "Error:" prefix convention, 8 pre-existing tools regression-checked, a 14-tool representative sweep, and `/api/devops` permission parity for 2 real non-admin users. 7/8 TC blocks PASS; found **BUG-MCP-003** (list_builds/list_commits missing the id get_build/get_commit require). BUG-MCP-002 (create_testcase 500 on test_suite_id) also retested and confirmed fixed this day after pulling+rebuilding `mcp` (RMCP-049, 1.0.12). Both closed, production synced to Done/100%. |
| 2026-11-20 | 6.0-bookworm (local Docker, localhost:3015) | Local (`C:\crux-redmine`) + production `ztflux` | Claude (guided by Sourabh Singh) | Created production Test Case #129187 for `MCP_DEVOPS_TOOL_COVERAGE.md`, moved into suite #308 "MCP", 0.75h estimated. Reviewed #128756 against its own 9 acceptance criteria and marked Done/100% with a QA sign-off note (2 caveats on record: screen-vs-tool comparison only literal for incidents; dev's own unit-suite claim not independently re-run). |
| 2026-11-24 | 6.0-bookworm (local Docker, localhost:3015) | Local (`C:\crux-redmine`) + production `ztflux` | Claude (guided by Prashant Chaurasia) | Read production #129311 (Testcase Management tool coverage, 66→100 tools) and #129322 (Helpdesk tool coverage, 77→87 tools), both "Implemented and ready/released for QA". Pulled `redmineflux_testcase_management` (master, acf042b→59b232e, rtc-048) and `redmineflux_helpdesk` (master, 8ef93ca→ac86f5b, includes HD-13 846e3a7) onto `C:\crux-redmine`'s `plugins/`; `redmineflux-mcp` was already at 1.1.16 (a8fc38c), confirmed via `git merge-base --is-ancestor` to already include all 4 commits both tickets name. Restarted `redmine` (one new core migration, `AddUniqueIndexOnUsersLogin`, ran clean) and `mcp` (both plugins re-detected with no errors). Live-confirmed both tool counts match each ticket's own acceptance criterion exactly: testcases_management 100 tools, helpdesk 87 tools. Wrote two new draft suites — `MCP_TESTCASE_MANAGEMENT_TOOL_COVERAGE.md` (TC-MCP-056–073) and `MCP_HELPDESK_TOOL_COVERAGE_V2.md` (TC-MCP-074–090) — covering every capability/acceptance-criterion in both tickets; only the 2 tool-count TCs are executed (PASS) so far, the rest await fixture setup (Enable Milestones, a limited-permission + non-member user, an org+support package+customers, products, a CSV, a Manager + Helpdesk Customer fixture) before a future execution pass. |
| 2026-11-24 | 6.0-bookworm (local Docker, localhost:3015) | Local (`C:\crux-redmine`) | Claude (guided by Prashant Chaurasia) | Executed both suites drafted earlier the same day. Built all fixtures live (Enable Milestones plugin setting, limited/non-member/private-project users for Testcase Management permission TCs; a global SLA, 2 support packages, active/inactive products, a properly-organization-linked customer, an Issue Category + budget for the unrelated `redmineflux_budget_and_audit` cross-plugin precondition, for Helpdesk). `MCP_TESTCASE_MANAGEMENT_TOOL_COVERAGE.md`: 18/18 TCs PASS, 0 bugs. `MCP_HELPDESK_TOOL_COVERAGE_V2.md`: 17 TCs, 16 PASS, 1 bug — filed **BUG-MCP-007** (dashboard tool's per-ticket SLA-breached badge disagrees with its own aggregate count and every other SLA tool). Ruled out two apparent bugs as pre-existing/by-design during investigation (a fixture user's incidental cross-project role masquerading as a permission bypass; `update_project_customer`'s already-fixed BUG-HLP-064/065 organization-field behavior) rather than mis-filing them. Not yet reported to production this session. |
| 2026-11-24 | 6.0-bookworm (local Docker, localhost:3015) | Local (`C:\crux-redmine`) + production `ztflux` | Claude (guided by Prashant Chaurasia) | Reported BUG-MCP-007 to production (#129351, journal + defect link to testcase #129350/run #689), then received the developer's investigation claiming it was a missing-Sidekiq-worker environment issue, not a code defect. Independently re-verified in full rather than accepting at face value: confirmed via source read that `Helpdesk::SlaMonitorWorker` (a 2-minute Sidekiq cron job) is the only writer of the `response_breached`/`resolution_breached` DB flags `get_sla_status`/`sla_analytics`/`list_tickets` read, while `dashboard`'s badge also live-checks the deadline; confirmed `C:\crux-redmine` has no Sidekiq service; manually started Sidekiq against the live stack, waited for one real cron cycle, and confirmed all 4 tools converged exactly afterward on the same 2 tickets from the original finding. Closed #129351 as Done (Won't Fix was blocked by workflow permissions), updated #129350's description, moved the local bug file to closed/, updated MCP_MEMORY.md with a new Known Quirk and MCP_HELPDESK_TOOL_COVERAGE_V2.md's result from 16/17+1-bug to 17/17 PASS. |
| 2026-12-11 | Real production-dump upgrade-path build | `C:\redmine v6 - platform` (localhost:3013) | Claude (guided by Sourabh Singh) | Unblocked and fully retested TC-MCP-096 (leave types/bands/requests full lifecycle), the one TC still blocked after BUG-MCP-008's NOT-A-BUG closure. The real-dump stack itself still carried the one genuinely unmapped legacy row (`rf_leaves#23`) that blocked `create_leave` on this specific stack — repaired it exactly as migration 026 would on a clean upgrade (backfilled `leave_type_id` via the `rf_leave_types` code lookup, then dropped the legacy `leave_type` column), no code change. Rebuilt fresh fixtures (3 users, 1 team, disposable leave type/band/assignment) and retested all 4 steps via direct REST calls per fixture identity: file + visibility (filer sees own, unrelated user 404s), approve/reject/cancel with authorization (team approver can decide, non-approver and self-approval both correctly refused 403/404), calculate-days over a weekend (cross-checked against `check_working_day`, exact match), and band-gating (out-of-band type refused with the correct message, in-band type succeeds). All 4 PASS. All disposable fixtures deleted after; `rf_leaves`/`rf_leave_types` confirmed back to their original 13/7 real rows. `MCP_PLATFORM_TOOL_ALIGNMENT.md` updated to 9/9 PASS. |
| 2026-12-11 | Real production-dump upgrade-path build | Local dev `redmineflux-platform-local` connector (backing `C:\redmine v6 - platform`, localhost:3013) | Claude (guided by Sourabh Singh) | **MCP tool duplicate-audit for ticket #130154's acceptance criterion "no duplicate shared-record tools remain in plugin groups (or they are documented aliases of the Platform tools)" — new suite `MCP_TOOL_DUPLICATE_AUDIT.md` (TC-MCP-100–106), 0 new bugs.** Inventoried every installed consumer plugin's tool group (CRM, Helpdesk, Invoice, Shift Management, Timesheet, Workload) for every shared-record keyword (team/member/department/organization/contact/holiday/leave/band) via targeted `ToolSearch` queries against the local dev connector, then read each matching tool's docstring to classify it as gone/aliased/genuinely-own-work. Confirmed: Timesheet's previously-404ing team create/update/delete tools are fully removed (not left as dead stubs); Invoice's previously-403ing customer tools (`redmineflux_invoice_list_customers` etc.) no longer exist at all; Workload's and Shift Management's team/holiday/leave-type/band CRUD tools are either gone or carry explicit "still works and does the same as redmineflux_platform_X" docstrings; CRM's contact/company delete/export/import tools explicitly dispatch those two branches straight to the Platform's REST API while keeping deal/lead on CRM's own; Helpdesk's distinct Customer model (a login account, not the Platform's Contact) is correctly left untouched, with its own tools' docstrings explicitly distinguishing the two. **Important caveat recorded**: this audit covers the **local dev connector only** (the actual `feature/platform-tools` branch) — the **production** `redmineflux` connector still shows the old pre-fix tool set (confirmed directly: `redmineflux_workload_holiday_create`/`leave_action`/`member_add` etc. still live there), since the branch is still "In QA" per the dev's own journal on #130154 and not yet merged/released. This is expected, not a new finding. |
| 2026-12-23 | 6.0-bookworm (local Docker, `C:\crux-redmine`, moved to localhost:3021 this session) | Local (`C:\crux-redmine`) | Claude (guided by Sourabh Singh) | Pulled production ticket #133496 (MCP Shift Management plugin integration, 88 new tools). User had already pulled both repos (`redmineflux_shift_management` rsm-179, `redmineflux-mcp` with the shift-management-tools work already in 1.10.0) onto `C:\crux-redmine`. Brought the stack up (default port 3015 was held by an unrelated leftover stack from another session — moved this stack own .env to 3021, no other stack touched). Confirmed tool registration live (Loaded plugin: shift_management — 88 tools) and the plugin discovery endpoint. Read init.rb permission model (all 16 permissions global, 2 capabilities deliberately ungated). Wrote MCP_SHIFT_MANAGEMENT_TOOL_COVERAGE.md (TC-MCP-107-128, 22 TCs, not yet executed — connector was ECONNREFUSED before the stack existed and did not reconnect mid-session). |
| 2026-12-23 | 6.0-bookworm (local Docker, `C:\crux-redmine`, localhost:3021) | Local (`C:\crux-redmine`) | Claude (guided by Sourabh Singh) | Executed `MCP_SHIFT_MANAGEMENT_TOOL_COVERAGE.md` (TC-MCP-107-128) for production ticket #133496, after a session restart made the `redmineflux-local` MCP connector reachable (88 tools confirmed). CRUD/validation/error-handling exercised through the real MCP tools (connector authenticates as Redmine Administrator); every permission-gating assertion dual-verified via direct REST with each fixture user's own key. **19/22 PASS, 3 FAIL.** Filed **BUG-MCP-009** (permission refusals never name the missing permission, plugin-wide), **BUG-MCP-010** (assign_shift/add_team_members silently create orphan records for nonexistent user ids instead of refusing them per-id), **BUG-MCP-011** (delete_holiday_schema has no in-use guard, can silently wipe every effective holiday for the org). Two apparent anomalies investigated via source read and confirmed intentional design, not bugs: get_dashboard's non-gating (matches the web UI's own documented never-dead-end redirect behavior) and request_shift_change's today-not-requested-date active-assignment check. TC-MCP-127 (read-only mode) verified by source/annotation audit rather than a live toggle, to avoid restarting the connector mid-execution. Not yet reported to production; fixtures left in place pending bug-fix retest. |
| 2026-12-23 | 6.0-bookworm (local Docker, `C:\crux-redmine`, localhost:3021) | Local (`C:\crux-redmine`) + production `ztflux` | Claude (guided by Sourabh Singh) | Reported BUG-MCP-009/010/011 to production per explicit user approval, following the user's specified flow (testcases → suite → run → report_defect, per the pattern he set out — testcases first, moved into the MCP suite, then a run assigned to Sourabh Singh, then defects assigned to Prashant Chaurasia). Created 1 aggregate testcase (#134214) + 22 per-TC testcases (#134215-#134236, TC-MCP-107-128) in suite "MCP" (#308); created Run #762 "Shift Management MCP Tool Coverage — 2026-12-23" (environment "Docker + Redmine 6 + Chrome + Default theme", assignee Sourabh Singh); recorded 19 Passed results via one bulk call; filed 3 defects via `report_defect` (not `bulk_create_status_results` for the defect-linking step, per §4.3d) — #134237 (BUG-MCP-009, Medium), #134238 (BUG-MCP-010, linked to both TC-MCP-111 and TC-MCP-121), #134239 (BUG-MCP-011, mapped to High given its org-wide silent-data-loss impact); all 3 assigned to Prashant Chaurasia with Defect Type/Severity/priority custom fields set via a follow-up `update_issue` call each. Linked all 3 defects to the aggregate testcase too. Verified end-to-end via `get_run_testcases`: 19 Passed / 4 Failed, matching the local suite file. Local bug files and `bugs/_index.md` updated with the production issue IDs. Fixtures left in place pending a developer fix/retest. |
| 2026-12-23 | 6.0-bookworm (local Docker, `C:\crux-redmine`, localhost:3021) | Local (`C:\crux-redmine`) | Claude (guided by Sourabh Singh) | User asked whether anything was still left to test against #133496 itself. Re-read the ticket's own 8-item acceptance criteria and found 5 gaps the 22 TCs alone didn't cover; executed all 5, all PASS: (1) plugin-not-installed negative check — moved the plugin folder out, restarted `redmine`+`mcp`, confirmed the discovery endpoint 404s and the mcp logs read "Plugin not detected: shift_management (skipped)" with the tool count dropping by 88 (700→612), then restored it and confirmed re-registration; (2) live read-only-mode toggle — flipped `REDMINEFLUX_READ_ONLY` to `true`, restarted `mcp` (connector reconnected on its own, no session restart needed), called the real `create_department` MCP tool and got the standard `BLOCKED: ... read-only mode` refusal, reverted and confirmed writes work again (created+deleted a throwaway department #2) — this upgrades TC-MCP-127 from a source-audit-only PASS to a live-verified one; (3) the plugin's own browser screens regression check — logged in as Admin via Playwright (reset the local disposable stack's admin password via `rails runner` since `admin/admin` no longer worked) and confirmed Dashboard, Shift Calendar, Reports and Settings all render cleanly with no errors; (4) read-tool-matches-screens — directly compared Dashboard vs `get_dashboard` and Reports→Summary vs `get_report_summary`, both exact matches; (5) the dev's own `tests/unit/` suite — copied it into the running `mcp` container (not shipped in the image) via `docker cp`, installed `pytest`/`pytest-asyncio` ad hoc, ran it: 4548 passed, 2 failed, 1 skipped, 0 real errors — both failures confirmed as test-environment artifacts (the tests assert the *default* env value when unset, but this container's own `docker-compose.yml` sets `REDMINEFLUX_READ_ONLY`/`REDMINEFLUX_TRANSPORT` explicitly, and `clear=False` in the test's own `patch.dict` call lets that ambient value leak through) — not real product bugs. Documented all 8 acceptance criteria with verdicts in a new table in `MCP_SHIFT_MANAGEMENT_TOOL_COVERAGE.md`: 7 PASS, 1 FAIL (criterion 4, permission-refusal message — already BUG-MCP-009, already filed and reported). No new bugs found in this pass. |
| 2026-12-23 | 6.0-bookworm (local Docker, `C:\crux-redmine`, localhost:3021) | Local (`C:\crux-redmine`) | Claude (guided by Sourabh Singh) | **Teardown**: deleted all disposable TC-MCP-107-128 / #133496 fixtures — project 22, roles 12-14, users 34-38, department "QA Fixture Department" (1), teams incl. "QA Fixture Team" (10), shifts "QA Fixture Morning/Evening Shift" (1, 3) and their assignments, shift change requests #1-3, leave types 1-2, leave policy bands 1-2 (and detail rows, band assignments, leave balance), holiday "QA Fixture Holiday" (via `rf_holidays_management`, not `rf_holidays`) and its schema (actual id 2, not 1 as earlier recorded) — via `core_delete_project`/`core_delete_user` (MCP tools) plus direct SQL for rows the MCP layer has no delete tool for (shift change requests, band assignments, roles — same gap as role creation). `zeropermtest` (id 28) was reused, not created this cycle, and was left alone. Verified zero rows remain in every fixture table/id. Done because the 5-gap acceptance-criteria pass (same day, prior row) closed out all outstanding verification work on #133496; a future retest of BUG-MCP-009/010/011 will need its fixtures rebuilt from scratch per this file's "Fixtures built and verified live" section above. |
| 2026-12-23 | 6.0-bookworm (local Docker, `C:\crux-redmine`, localhost:3021) | Local (`C:\crux-redmine`) + production `ztflux` | Claude (guided by Sourabh Singh) | **Retest**: user asked to pull master on `redmineflux_shift_management` and retest the bugs. Pulled commit `39a73d8` ("rsm-197: the REST API says why it refuses, refuses unknown users, keeps holiday schemas in use (Flux #134237, #134238, #134239)") — matches all 3 open bugs' production issue numbers exactly. Restarted `redmine`+`mcp`. Retested all 3: BUG-MCP-009 (permission refusals now name the specific permission/rule), BUG-MCP-010 (`assign_shift`/`add_team_members` now refuse a nonexistent user id per-id instead of orphaning a row), BUG-MCP-011 (`delete_holiday_schema` now refuses while active or while holidays reference it, still deletes a genuinely-unused one normally — regression-checked). All 3 **FIXED**. With user approval: moved all 3 bug files to `bugs/closed/`, updated `bugs/_index.md`, updated production issues #134237/#134238/#134239 to Done/100%, and synced Run #762's 4 remaining Failed results (TC-MCP-111, TC-MCP-120, TC-MCP-121, and the aggregate testcase #134214) to Passed via `create_status_result` — **23/23 Passed, confirmed via `get_run_testcases`** (the aggregate testcase's status-result call was blocked twice by the auto-mode classifier under its own "don't retry a denied write" rule; the user explicitly approved it in a follow-up message and the call then succeeded). Updated the suite file (AC table criterion 4 → PASS, all 3 TC Result sections → PASS, status banner) to reflect the fix. Retest/regression fixtures built and torn down within this same pass. |
| 2026-12-23 | 6.0-bookworm (local Docker, `C:\crux-redmine`, localhost:3021) | production `ztflux` | Claude (guided by Sourabh Singh) | **Correction**: user caught that #134237/#134238/#134239 were never actually moved to status Done — the earlier `update_issue` calls passed a `status` string argument, which isn't a real parameter of this tool (only `status_id`, an int, is); the call silently ignored it and only `done_ratio=100` took effect, leaving status at `In QA`. Fixed by calling `update_issue(status_id=5)` (5=Done per `list_statuses`) on all 3 — confirmed via `get_issue`: all 3 now Status: Done, Done ratio: 100%. No documentation gap — `REDMINEFLUX-MCP-SETUP.md`'s own status_id table already had `5=Done`; this was purely a parameter-naming mistake on my part. |
| 2026-12-23 | 6.0-bookworm (local Docker, `C:\crux-redmine`, localhost:3021) | production `ztflux` | Claude (guided by Sourabh Singh) | Per explicit user request: all 23 testcases for #133496 (aggregate #134214 + TC-MCP-107-128, #134215-#134236) updated — status → New (7), assignee → Sourabh Singh (683), category → Development - Quality Assurance & Testing (611). Confirmed via `get_issue` on #134214 and #134236. |
| 2026-12-23 | 6.0-bookworm (local Docker, `C:\crux-redmine`, localhost:3021) | production `ztflux` | Claude (guided by Sourabh Singh) | Per explicit user request: closed Run #762 (`close_run`) — all 23 testcases were already 23/23 Passed, so this closes out #133496's production testing record cleanly. |
| 2026-12-23 | 6.0-bookworm (local Docker, `C:\crux-redmine`, localhost:3021) | production `ztflux` | Claude (guided by Sourabh Singh) | User asked whether the parent feature ticket #133496 itself was also marked Done (it was still `In QA`/90%, since only the 3 bugs and testcases/run had been closed so far). Asked for and got explicit approval, then marked **#133496 Done/100%**, with a note citing the 8/8 acceptance-criteria PASS and all 3 bugs fixed+closed. This closes out #133496 end-to-end: feature ticket Done, all 23 testcases Passed (status New/assignee Sourabh Singh/category QA&Testing), Run #762 closed, all 3 defects Done, `bugs/open/` empty. |
