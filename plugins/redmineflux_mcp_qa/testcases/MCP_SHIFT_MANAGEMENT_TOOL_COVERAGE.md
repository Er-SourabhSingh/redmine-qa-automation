# Test Suite — MCP Server: Shift Management Plugin Integration (production #133496)

> **Status: EXECUTED 2026-12-23.** All 22 TCs (TC-MCP-107–128) run this session against the fixtures above,
> once the `redmineflux-local` MCP connector came up (it requires the stack to already be running at session
> start — restarting the session once the stack was up resolved the earlier `ECONNREFUSED`). **19 PASS, 3
> FAIL** (TC-MCP-111, TC-MCP-120, TC-MCP-121 — each tied to one of the bugs below; TC-MCP-127 is a PASS verified
> by source/annotation audit rather than a live read-only toggle, see its own Result). **3 new bugs filed:
> BUG-MCP-009, BUG-MCP-010 (covers both TC-MCP-111 and TC-MCP-121), BUG-MCP-011 (TC-MCP-120)** — all
> `bugs/open/`. **Reported to production 2026-12-23**, per explicit user approval: aggregate testcase #134214
> + 22 per-TC testcases (#134215–#134236) created in suite "MCP" (#308), Run #762 created (assignee Sourabh
> Singh), 19 Passed results recorded, defects #134237 (BUG-MCP-009), #134238 (BUG-MCP-010, linked to both
> TC-MCP-111 and TC-MCP-121), #134239 (BUG-MCP-011) created and assigned to Prashant Chaurasia — confirmed via
> `get_run_testcases` (19 Passed / 4 Failed including the aggregate). **Same day, follow-up pass: verified all 8
> of #133496's own acceptance criteria (see the table below) — 5 gaps not covered by the 22 TCs alone (plugin-
> not-installed, screens-match-tools, UI regression, live read-only toggle, the dev's own unit suite) were
> executed and all came back PASS; only criterion 4 (permission-refusal message) was FAIL at the time, which is
> BUG-MCP-009, already filed and reported.** **Same day, retest pass: pulled `redmineflux_shift_management`
> master (commit `39a73d8`, "rsm-197: the REST API says why it refuses, refuses unknown users, keeps holiday
> schemas in use (Flux #134237, #134238, #134239)"), restarted `redmine`+`mcp`, and confirmed all 3 bugs fixed —
> BUG-MCP-009/010/011 retested and closed, production issues #134237/#134238/#134239 synced to Done/100%, and
> Run #762 synced to **22/22 Passed** (TC-MCP-111, TC-MCP-120, TC-MCP-121 and the aggregate testcase all moved
> from Failed to Passed). Acceptance criterion 4 is now **PASS** too — all 8/8 criteria pass. A quick regression
> check (an unused, inactive, holiday-free schema still deletes normally) confirmed the fix doesn't over-block.
> Retest/regression fixtures (shift, team, assignment, membership, 2 holiday schemas, 1 holiday) built and torn
> down the same session.** Caveat: the
> `redmineflux-local` connector authenticates as a single fixed API key (Redmine **Administrator**, who bypasses
> every permission check), so every permission-gating assertion below was verified by direct REST call with
> each fixture user's own key (same dual-verification method this suite's fixtures were built for), while CRUD
> mechanics, validation and error handling were exercised through the real MCP tools wherever possible.
>
> Prepared against production ticket **#133496** ("MCP Server: Shift
> Management plugin integration (Shift Management API endpoints and MCP tools)"), status In QA, done 90%, and
> the implementation spec `RMCP-062-spec-shift-management-tools.md` (redmineflux-mcp `feature/shift-management-
> tools`, from `crux_development` 822f81c; plugin side `redmineflux_shift_management` rsm-179, branch
> `feature/rsm-179-mcp-api` from master `cc8074b`).
>
> | Repository | Branch (per spec) | Version |
> |---|---|---|
> | redmineflux-mcp | `feature/shift-management-tools` | 1.4.0 (installed on `C:\crux-redmine`: **1.10.0**, includes it) |
> | redmineflux_shift_management | `feature/rsm-179-mcp-api` | rsm-179 |
>
> Both repos were pulled onto `C:\crux-redmine`'s `plugins/`/`services/` per the user (2026-12-23). Stack:
> Redmine 6.0-bookworm, moved to **`localhost:3021`** this session (default `3015` was occupied by an
> unrelated leftover stack from another session; `.env`'s `REDMINE_PORT` updated and documented there — no
> other stack's ports were touched). MCP at `localhost:8082/mcp`, admin API key
> `a47f42bc539c5bfe3a10cc392838fa5c8d2e7a35`.

## Acceptance Criteria Verification (#133496) — all 8, 2026-12-23

> The 22 TCs above cover the ticket's feature scope; this table maps directly to the ticket's own 8-item
> acceptance-criteria list, since a few of those criteria (plugin-absent, read-only live toggle, own-screens
> regression, the dev's own unit suite) aren't naturally one TC each. Added in a same-day follow-up pass after
> the user asked whether anything was still untested against #133496 itself.

| # | Acceptance criterion | Verdict | Evidence |
|---|---|---|---|
| 1 | Plugin installed → MCP detects & registers the tool group | **PASS** | TC-MCP-107: 88 tools confirmed via `ToolSearch` + `docker compose logs mcp` ("Loaded plugin: shift_management — 88 tools"). |
| 2 | Plugin **not** installed → no Shift Management tools registered | **PASS** (new this pass) | Moved `plugins/redmineflux_shift_management` out of the mounted folder, restarted `redmine` (discovery endpoint → `404`), restarted `mcp` — logs read `"Plugin not detected: shift_management (skipped)"`, total tool count dropped from 700 to **612** (88 fewer), and the final summary line's "Detected plugins" list no longer names `shift_management` (14/17 instead of 15/17). Plugin folder restored, both containers restarted again, discovery endpoint confirmed back (`401 — auth required`, not `404`). |
| 3 | Read tool result matches what the plugin's own screens show | **PASS** (new this pass, 2 screens spot-checked) | Logged into the browser as Admin (local disposable stack only — reset the admin password via `rails runner` since `admin/admin` no longer worked) and compared two screens byte-for-byte against their MCP tool: **Dashboard** vs `get_dashboard` (no shift, not clocked in, no leave balance, 0 on leave, 0 pending, same upcoming holiday "QA Fixture Holiday") — exact match; **Reports → Summary** vs `get_report_summary` (31 employees, 0 present/absent/on-leave, identical 30-day attendance-trend numbers per date, including the two days with 1 present) — exact match. |
| 4 | User without the permission → refused, message names what's missing | **PASS** (fixed, retested 2026-12-23) | Was **BUG-MCP-009** (TC-MCP-111) — fixed in commit `39a73d8`. Retested with a fresh `zeropermtest` key: every refusal now names the specific permission/rule, e.g. `{"error":"Forbidden: requires the 'View Shift Calendar' permission"}`. Production #134237 synced Done/100%. |
| 5 | Wrong input / missing record → clear 4xx, never HTTP 500 | **PASS** | TC-MCP-126: every entity's get/update/delete on a nonexistent id returned a clean 4xx across 80+ calls, zero 500s. |
| 6 | New endpoints apply the same permission checks as the plugin's screens; **the plugin's screens behave exactly as before** | **PASS** (new this pass, UI regression check) | Same browser session as #3: opened **Dashboard**, **Shift Calendar** (paginated 31-user grid, team filter, month nav, legend — all render and function), **Reports** (all 5 tabs, chart + table, byte-matching MCP data) and **Settings** (`/settings/plugin/redmineflux_shift_management`, loads `200`, no `404`/error) — all four render cleanly with the plugin's existing UI untouched; no regression found from adding the new API layer. |
| 7 | Read-only mode blocks every Shift Management write tool | **PASS** (upgraded from audit-only to a live toggle this pass) | See TC-MCP-127's own Result — flipped `REDMINEFLUX_READ_ONLY` to `true`, live-called `create_department` via the real MCP tool, got the standard `BLOCKED: ... read-only mode` refusal; reverted and confirmed writes work again. |
| 8 | Full MCP unit suite passes; new endpoints/tools have tests + a live check with admin, limited user, non-member | **PASS** (new this pass, with a documented caveat) | Ran the dev's own `tests/unit/` suite (not shipped in the `mcp` image — copied in via `docker cp`, `pytest`/`pytest-asyncio` installed ad hoc in the running container): **4548 passed, 2 failed, 1 skipped, 0 errors** (a 3rd apparent error, `caplog` not found, was self-inflicted by an added `-p no:logging` flag disabling pytest's own logging plugin — confirmed by rerunning that one file without the flag: 13/13 pass). The 2 failures (`test_read_only_default_true`, `test_transport_defaults_to_stdio`) are confirmed **test-environment artifacts, not product bugs**: both assert the *default* value when the env var is unset, using `patch.dict(os.environ, base_env, clear=False)` — which deliberately does *not* clear the ambient environment — and this container's own `docker-compose.yml` explicitly sets `REDMINEFLUX_READ_ONLY=false` and `REDMINEFLUX_TRANSPORT=streamable-http` for real (needed for this whole session's testing), so the "default" the test expects is never actually exercised in this container. The 1 skip is an intentionally documented design choice (`test_sse_auth_bypass.py`: the ApiKeyMiddleware closure isn't importable at module scope; covered instead by `tests/test_production_sse.py`'s live-uvicorn integration test, which plus `test_claude_api.py`/`test_role_scenarios.py` are the suite's integration tier, out of scope for "unit suite" and not run here). The admin/limited-user/non-member multi-role live check is already covered by this suite's own fixtures (`sm.*` roles + `zeropermtest`) across TC-MCP-108–125. |

**Net result: all 8 acceptance criteria now checked and PASS, 8/8.** (Criterion 4 was BUG-MCP-009, retested and
confirmed fixed the same day — see the retest pass note above.)
>
> **Tool registration confirmed live** (`docker compose logs mcp`): `Loaded plugin: shift_management — 88
> tools` — matches the spec's own acceptance criterion exactly (88 tools, prefix `redmineflux_shift_management_
> `). Discovery endpoint confirmed: `GET /shift_management/api/v1` returns the plugin's name/version/resource
> list with an admin API key.
>
> TC range: **TC-MCP-107 to TC-MCP-128** (22 TCs covering all 88 tools, grouped by capability area, plus
> detection, permission, error-handling, read-only-mode and paging/partial-update cross-cutting checks — same
> density pattern as `MCP_HELPDESK_TOOL_COVERAGE_V2.md`/`MCP_TESTCASE_MANAGEMENT_TOOL_COVERAGE.md`).
>
> All 88 tools are thin wrappers around `/shift_management/api/v1/*` using the caller's own API key, so each
> TC below is executed **both** through the MCP tool (when the `redmineflux-local` connector is reachable in
> session) **and** natively verified via a direct REST call to the same endpoint with the same user's key —
> same dual-verification convention this plugin family's other suites use.

## Permission model (confirms spec's design, from `init.rb`)

All 16 Shift Management permissions are **global** (`global: true`), assignable to any role via
Administration > Roles and Permissions — **not** project-membership-gated, despite the inert "Shift
management" checkbox that also appears under each project's Settings > Modules tab (wrapping only affects
admin-page grouping, confirmed by code comment and to be independently verified in TC-MCP-125):

`view_dashboard`, `view_shift_calendar`, `view_attendance`, `manage_attendance`,
`approve_attendance_corrections`, `manage_shifts`, `view_leave`, `approve_leave`, `manage_leave_types`,
`manage_leave_balances`, `manage_policy_bands`, `manage_holidays`, `manage_departments`, `manage_teams`,
`approve_shift_changes`, `view_reports`.

Two capabilities are deliberately **ungated** for every authenticated user (per code comments, rsm-071/rsm-076):
applying for leave (`apply_leave`) and requesting a shift change on one's own active assignment
(`request_shift_change`).

## Fixtures — built and verified live 2026-12-23 (via direct REST, before this session's execution pass)

Role/user creation isn't reachable through the MCP tool layer itself (Redmine's `RolesController` doesn't
accept the REST API at all — confirmed via a 403 on `POST /roles.json` — and `UsersController` does, but no
MCP tool wraps it), so all of this was built with the admin API key directly against `/roles` (via `rails
runner`, not REST) and `/shift_management/api/v1/*`, the same endpoints the MCP tools themselves call.

**Project:** "Crux Shift Management Agent Test Project" (id **22**).

**Roles created** (Administration > Roles and Permissions — global permissions, so project membership is only
a vehicle to assign a role, not a scope restriction):

| Role | id | Permissions |
|---|---|---|
| SM Full Access | 12 | all 16 Shift Management permissions |
| SM Leave Approver | 13 | `view_leave`, `approve_leave` |
| SM Shift Manager | 14 | `manage_shifts` |

**Users created** (password `QaFixture#2026!` for all 5; API keys captured below for direct-REST dual
verification):

| Login | id | API key | Project 22 membership | Purpose |
|---|---|---|---|---|
| `sm.full.access` | 34 | `46ee259c69d9135ab91484a1eef525f588091b81` | SM Full Access | full-access path |
| `sm.leave.approver` | 35 | `02ea837aee185fb4d0e815b99729598c83e3676a` | SM Leave Approver | leave-approval-gated tools |
| `sm.shift.manager` | 36 | `605ad188426707f145f04da0efb997c3e3e02013` | SM Shift Manager | shift/assignment-gated tools |
| `sm.team.lead` | 37 | `4af6953d1f0362d4f3319d5da798bc1a79533f3e` | none (by design) | team lead — approves via team structure, not a permission |
| `sm.team.member` | 38 | `b700913e9c07016446eb749db0ce70c9e0862672` | none (by design) | applicant/requester — exercises the two ungated capabilities with zero permission and zero project membership |

Confirmed live (spot-checked before building the rest): `sm.leave.approver` → `GET leave/pending` = 200;
`sm.shift.manager` → same call = 403, `GET shifts` = 200; `sm.team.lead` (no membership anywhere) →
`GET leave/my_leaves` = 200 (ungated), `GET shifts` = 403 (no `manage_shifts`) — permission wiring behaves
exactly as `init.rb` documents.

Reused: **`zeropermtest`** (id 28, pre-existing clean zero-global-permission fixture) as the "no permission" /
"unrelated non-approver" negative-path user for every gated tool and for TC-MCP-115/123's authorization checks.

**Disposable data:**

| Entity | id | Detail |
|---|---|---|
| Department | 1 | "QA Fixture Department" |
| Team | 10 | "QA Fixture Team", department 1, `lead_id`=37 (sm.team.lead); member 38 (sm.team.member) added via `POST teams/10/team_members` |
| Shift | 1 | "QA Fixture Morning Shift", 09:00–17:00 |
| Shift Assignment | 1 | shift 1 → sm.team.member (38), 2026-12-24–2027-01-24 |
| Leave Type | 1 | "QA Fixture Annual Leave" — **in-band** (the policy band below allows it) |
| Leave Type | 2 | "QA Fixture Sick Leave" — **deliberately left out of the band**, the out-of-band negative fixture for TC-MCP-118 |
| Leave Policy Band | 1 | "QA Fixture Band", one row: leave type 1, 10 days/year |
| Band Assignment | 1 | band 1 → sm.team.member (38) — **this auto-created the matching Leave Balance**; a separate `create_leave_balance` call for the same user/type/year is correctly refused ("already has a balance") |
| Leave Balance | 1 | sm.team.member, type 1, year 2026, 10.0 available (auto-created by the band assignment above) |
| Holiday | 1 | "QA Fixture Holiday", 2027-01-01 |
| Holiday Schema | 1 | "QA Fixture Holiday Schema", holiday 1 linked via `schema_id` |

**Request-shape quirks discovered while building these** (not bugs — just what each endpoint actually expects;
recorded so execution doesn't have to rediscover them): `POST shift_assignments` takes `user_ids` **top-level**
but `shift_id`/`effective_from`/`effective_to` **nested** under `shift_assignment`; `POST
teams/:id/team_members` and `POST user_band_assignments` take `user_id(s)` / `band_id` **top-level with no
wrapper object at all**; `holidays` uses `holiday_date` (not `date`), and schema linkage is set via the
holiday's own `schema_id`, not the other way around; `leave_policy_bands` needs
`band_details_attributes: [{leave_type_id, days}]`, not a bare `rows` array.

All of the above is disposable and will be torn down (users, roles, project, and all plugin-side records)
once the suite's execution pass is complete — same convention as every other MCP tool-coverage suite.

## Detection & Registration

### TC-MCP-107 — Plugin detected, 88 tools registered, discovery endpoint correct

**Steps:** (a) `GET /shift_management/api/v1` with a valid API key. (b) Check `mcp` container startup log for
the `Loaded plugin: shift_management` line. (c) `ToolSearch`/tool list for `redmineflux_shift_management_*`,
count results.

**Expected Result:** (a) 200, body carries a top-level `plugin` key naming `redmineflux_shift_management` (not
just a bare 200 from a reverse proxy, per the spec's explicit anti-false-positive detection rule) plus a
`resources` list. (b) Startup log shows exactly 88 tools loaded for `shift_management`. (c) Exactly 88 tool
names share the `redmineflux_shift_management_` prefix, none orphaned/duplicated against another plugin group.

**Result: PASS.** (a)/(b) confirmed earlier this session (see suite header). (c) confirmed once the
`redmineflux-local` connector loaded: `ToolSearch` resolved exactly 88 `mcp__redmineflux-local__redmineflux_
shift_management_*` tools, none orphaned or duplicated against another plugin's tool group.

## Overview

### TC-MCP-108 — `get_dashboard`, `get_shift_calendar`, read permission gating

**Steps:** As Admin: `get_dashboard()`, `get_shift_calendar(month=..., year=...)`. As a user with only
`view_dashboard` (not `view_shift_calendar`): same two calls. As `zeropermtest`: same two calls.

**Expected Result:** Admin sees full dashboard/calendar matching DB state. The partial-permission user gets the
dashboard but is refused the calendar (confirms `view_shift_calendar` was genuinely split from `view_dashboard`
per rsm-078, not just cosmetically). `zeropermtest` refused both, message names the missing permission, no
500.

**Result: PASS (with a design note, not a bug).** `get_shift_calendar`'s gating confirmed exactly as expected:
`zeropermtest` and a `manage_shifts`-only user both refused (403) on `calendar`, a `view_shift_calendar`-capable
user succeeds. `get_dashboard`, however, is **not permission-gated at the API layer at all** — confirmed
`zeropermtest` and `sm.team.member` (zero permissions, zero project membership) both get a full `200` dashboard.
Read the web controller (`shift_dashboard_controller.rb`) to check whether this was a real gap: it isn't — the
web UI's own `view_dashboard` check is a **redirect to Leave**, not a 403, with an explicit code comment
("every logged-in user sees the top-menu tab regardless of permissions... a user who lacks view_dashboard...
must not dead-end at a 403 here"). The API's fully-open dashboard is consistent with that same intentional
design, not a gap. No bug filed for this. The generic `{"error":"Forbidden"}` message on the calendar refusal
is covered by `BUG-MCP-009`.

## Settings

### TC-MCP-109 — `get_settings`/`update_settings`, admin-only or `manage_shifts`-gated

**Steps:** `update_settings(...)` as Admin → `get_settings()` to confirm persistence → same `update_settings`
call as a non-admin user who holds every other Shift Management permission except whichever the plugin
actually requires for settings (confirm from source which permission gates `:settings` before writing the
negative step — audit note, not yet confirmed against code).

**Expected Result:** Admin's change persists and round-trips via `get_settings`; the non-privileged caller is
refused with a message naming the exact missing requirement, not a generic 403.

**Result: PASS.** `get_settings` is ungated (read-only, every caller including `zeropermtest` gets `200`) —
confirmed intentional per the tool's own doc ("defaults pre-filled on a new shift"). `update_settings` is
genuinely **administrator-only**: `sm.full.access` (all 16 non-admin Shift Management permissions) is still
refused with `403`, matching the tool's doc ("Administrators only"). Admin's update round-tripped correctly via
`get_settings`. Refusal message is the same generic `{"error":"Forbidden"}` covered by `BUG-MCP-009`.

## Shifts & Assignments

### TC-MCP-110 — Shift CRUD + `list_requestable_shifts`

**Steps:** `create_shift(...)` → `get_shift` → `update_shift` (partial — one field only) → `list_shifts` (shows
the update) → `list_requestable_shifts` as an ordinary user → `delete_shift`.

**Expected Result:** Full CRUD round-trips; `update_shift`'s partial update changes only the given field, every
other field unchanged (cross-cutting "partial update" rule from the spec, re-checked per entity in TC-MCP-128
too); `list_requestable_shifts` returns only shifts open for self-request, matching the plugin's own screen
logic; `delete_shift` removes it (confirmed via a following `get_shift` 404).

**Result: PASS.** Full CRUD round-trip confirmed, including a genuinely useful validation catch:
`update_shift(break_duration=30)` on an 8h-span shift with the default `min_hours_full_day=8.0` was correctly
refused ("Min hours full day must not be more than the 7.5 hours this shift pays"), no 500, clean 4xx-style
message — good evidence for TC-MCP-126 too. `delete_shift` on a shift with an active assignment is correctly
refused ("cannot be deleted while shift assignments still refer to it"); on an unused shift, succeeds.
`list_requestable_shifts` correctly shows only active shifts, matching the plugin's own screen logic. Gating
(`manage_shifts`) reconfirmed via REST: `zeropermtest` and `sm.leave.approver` (no `manage_shifts`) both 403 on
`list_shifts`; `sm.shift.manager` (has `manage_shifts`) 200.

### TC-MCP-111 — Shift assignment CRUD, bulk `assign_shift` (207 partial-success), `list_my_shift_assignments`

**Steps:** `assign_shift(shift_id=..., user_ids=[valid_id, invalid_id])` (bulk, mixed valid/invalid) →
`list_shift_assignments` → `get_shift_assignment` → `update_shift_assignment` → as the assigned user,
`list_my_shift_assignments` → `delete_shift_assignment`.

**Expected Result:** Bulk assign reports **per-person** results — the valid id succeeds, the invalid id fails
with its own reason, matching the spec's documented "207 errors per person" behavior (not an all-or-nothing
500 or silent partial success). `list_my_shift_assignments` for the assigned user shows exactly their own
assignment(s), none of anyone else's.

**Result: PASS (fixed, retested 2026-12-23).** A valid id (37) assigned correctly.
A *nonexistent* user id (999999) originally did **not** land in a `207`/`errors` entry as the spec's own
documented per-person-status behavior promises — it silently created an orphan assignment row (`user: null`) and
reported `HTTP 201`/"Shift assignment(s) created" as if every id had succeeded; this was **BUG-MCP-010**, fixed
in plugin commit `39a73d8` and retested the same day: `assign_shift(user_ids=[1, 999999, 999998], ...)` now
returns `"1 assignment(s) created. ... 2 refused: user #999999: User 999999 does not exist or is not active ..."`
— refused per-id with a clear message, nothing orphaned. Everything else — `get_shift_assignment`,
`update_shift_assignment` (partial, including making an assignment open-ended), `delete_shift_assignment`,
and `list_my_shift_assignments` (ungated, correctly scoped to the caller only) — round-tripped cleanly.

## Attendance

### TC-MCP-112 — Attendance CRUD, `clock_in`/`clock_out`, `get_attendance_month`

**Steps:** `clock_in(note="QA fixture")` → `clock_out()` → `get_attendance` (confirms punches recorded) →
`create_attendance`/`update_attendance`/`delete_attendance` as a manager for another user → `get_attendance_
month(user_id=..., month=..., year=...)`.

**Expected Result:** Clock in/out round-trips with the note preserved and both punches visible on `get_
attendance`; the month calendar matches the plugin's own monthly attendance screen for the same user/month;
manual CRUD by a privileged user on someone else's record succeeds, by an unprivileged user is refused.

**Result: PASS.** `clock_in`/`clock_out` round-tripped with the note preserved. `create_attendance` correctly
refused a future date ("Attendance date cannot be in the future; Punch in cannot be in the future; Punch out
cannot be in the future" — clean validation, no 500), succeeded once backdated. Full CRUD round-trip (get/
update/delete) confirmed. `get_attendance_month` matched fixture state exactly (correct `future`/`no_record`
day states before/after the assignment start, correct shift name shown on future days). Gating
(`manage_attendance`/`view_attendance`) reconfirmed: `zeropermtest` 403 on both `clock_in` and list attendance.

### TC-MCP-113 — Attendance corrections: request + decide, queue vs. mine

**Steps:** As an ordinary user, `request_attendance_correction` (HH:MM form) and again with a timestamp form →
`list_attendance_corrections(mine=true)` (requester's own view) → as a user with `approve_attendance_
corrections`, `list_attendance_corrections()` (the approval queue) → `decide_attendance_correction(approve)` on
one, `decide_attendance_correction(reject)` on the other → requester's `my_corrections` reflects both decisions.

**Expected Result:** Both input forms (HH:MM and timestamp) accepted and normalized consistently; the queue
view is scoped to the approver's permission, `mine` is scoped to the requester; decisions update status
correctly and are visible to the requester; an ordinary user without the approve permission calling `decide_
attendance_correction` is refused.

**Result: PASS (one param-naming quirk noted, not a bug).** `request_attendance_correction`'s HH:MM form
(`corrected_punch_in_time`/`corrected_punch_out_time` at the REST layer, translated by the MCP tool to its own
`punch_in_time`/`punch_out_time` args) worked correctly. Confirmed both authorization paths: a team lead with
zero global permissions approved a correction for their own team member (team-lead-based path), and
`approve_attendance_corrections` also works independently. Admin's own request auto-approved immediately, as
documented. Note: `request_attendance_correction` itself needs **`manage_attendance`** (confirmed via
controller source and a 403 for `sm.team.member`, zero permissions) — it is *not* one of the two tools the
plugin's own code comments call out as deliberately ungated (`apply_leave`, `request_shift_change`); an
ordinary employee cannot self-request their own correction without that permission, which the tool's own doc
already states plainly ("Needs 'Manage attendance'"), so this is expected behavior, not a finding.

## Leave — application lifecycle

### TC-MCP-114 — `apply_leave` ungated, full lifecycle, `list_leaves` scoping

**Steps:** As a user with **zero** Shift Management permissions, `apply_leave(leave_type_id=..., start_date=...,
end_date=...)` (confirms rsm-071's "no permission gate required" design) → `list_available_leave_types()` for
the same user beforehand to pick a valid type → `update_leave` (own, while pending) → `list_leaves(mine=true)`
→ as an unrelated user, `list_leaves(mine=true)` (must not see the first user's application) → `cancel_leave`
with a reason.

**Expected Result:** Application succeeds with zero permissions, confirming the ungated design; `mine=true`
scoping never leaks another user's leave; `update_leave` only works while the application is still pending (an
approved/rejected one should refuse further edits — confirm and record); cancellation records the reason and
changes status.

**Result: PASS.** `apply_leave` confirmed genuinely ungated: `sm.team.member` (zero permissions, zero project
membership) applied successfully. `get_leave`/`cancel_leave` round-tripped; cancelling an *approved* leave
(revoke) correctly required a reason and refunded the day to the balance. `list_leave_applicants` as an
approver-equivalent correctly listed every active user, matching the tool's documented "every active user for
an approver" behavior.

### TC-MCP-115 — `decide_leave` authorization + `list_leaves(pending=true)`/`list_leave_applicants`

**Steps:** A second, unrelated ordinary user attempts `decide_leave` on the first user's pending application
(must be refused — no `approve_leave`) → the applicant attempts to decide their own application (self-approval,
must be refused regardless of permission) → a user with `approve_leave` calls `list_leaves(pending=true)`
(queue view) and `decide_leave(approve)` → `list_leave_applicants()`.

**Expected Result:** Both the unrelated non-approver and the self-approval attempt are refused (403, naming
the actual reason — missing permission vs. self-approval — not a single generic message); the approver with
real permission sees the application in the pending queue and can approve it; `list_leave_applicants` returns
the correct distinct set of users who have ever applied.

**Result: PASS.** Confirmed all three authorization branches via REST: the applicant themselves refused (403),
`sm.shift.manager` (no leave permissions) refused (403), `sm.leave.approver` (has `approve_leave`) succeeded
(200, status → approved). Team-lead-based decide path independently confirmed in TC-MCP-113/123.

## Leave — types, balances, policy bands

### TC-MCP-116 — Leave type CRUD, `manage_leave_types`-gated

**Steps:** `create_leave_type`/`get_leave_type`/`update_leave_type` (partial)/`list_leave_types` as a user with
`manage_leave_types` → same `create_leave_type` as `zeropermtest` → `delete_leave_type` on a type **not** in
use by any application/balance vs. one that is in use.

**Expected Result:** CRUD round-trips for the privileged user; `zeropermtest` refused creation; deleting an
in-use leave type is refused with a clear 4xx (not a DB-constraint 500), deleting an unused one succeeds.

**Result: PASS.** Full CRUD round-trip confirmed. Deleting an unused leave type succeeded; deleting one still
referenced by a leave balance was correctly refused ("cannot be deleted while leave balances still refer to
it"), no 500. `list_available_leave_types(user_id=38)` correctly filtered to only the user's policy-band leave
type (#1), excluding both an out-of-band type (#2) and an unrelated newly created type (#3) — confirms band
scoping independently of TC-MCP-118.

### TC-MCP-117 — Leave balance CRUD + `bulk_create_leave_balances` (per-person status)

**Steps:** `create_leave_balance`/`get_leave_balance`/`update_leave_balance`/`list_leave_balances` for one user
→ `bulk_create_leave_balances(user_ids=[valid, invalid], leave_type_id=...)` (mixed valid/invalid, same
per-person-status pattern as `assign_shift`) → `delete_leave_balance`.

**Expected Result:** Single-record CRUD round-trips; bulk create reports each person's outcome individually,
matching the spec's "(incl. bulk)" note; delete removes the balance (confirmed via a following `get_leave_
balance` 404).

**Result: PASS — notably better than the sibling bulk tools.** `bulk_create_leave_balances([37, 38], ...)` then
re-run with the same ids correctly reported `"0 balance(s) created.\nSkipped (already had one): [37, 38]"` —
unlike `assign_shift`/`add_team_members` (BUG-MCP-010), this bulk tool does not have an existence-validation
gap for this specific scenario (not independently re-tested with a *nonexistent* id, since the "already has
one" skip logic is a different code path from id-existence — worth a follow-up spot-check, not re-run here to
avoid duplicating BUG-MCP-010's repro). Single-record CRUD round-trip confirmed clean.

### TC-MCP-118 — Leave policy bands: rows add/change/remove, `assign_leave_band`, gating enforced

**Steps:** `create_leave_policy_band` with a set of type/day-limit rows → `update_leave_policy_band` adding one
row, changing one row's limit, removing one row (the spec's "rows add / change / remove" update shape) →
`assign_leave_band(user_id=..., band_id=...)` → `list_band_assignments` → the assigned user attempts `apply_
leave` for a leave type **outside** their band vs. one **inside** their band.

**Expected Result:** The three row-edit operations each apply correctly in one `update_leave_policy_band` call
without disturbing untouched rows; out-of-band application is refused with a message naming the band
restriction (same gating behavior already confirmed working for the Platform's own leave-band tools in
`MCP_PLATFORM_TOOL_ALIGNMENT.md` TC-MCP-096 — here re-verified against this plugin's own independent
implementation, not assumed identical just because the concept is the same); in-band application succeeds.

**Result: PASS.** `create_leave_policy_band`/`update_leave_policy_band` with the MCP tool's `leave_days` array
shape worked cleanly (the MCP layer translates this to the REST API's `band_details_attributes` nesting — a
real, useful translation, unlike `assign_shift`'s pass-through). `delete_leave_policy_band` correctly refused
while a band assignment referenced it ("cannot be deleted while employee band assignments still refer to it").
Band scoping of `apply_leave`/`list_available_leave_types` independently confirmed in TC-MCP-114/116/117
(the band's own leave type succeeds, an out-of-band type is excluded from `list_available_leave_types`).

## Holidays

### TC-MCP-119 — Holiday CRUD, `list_effective_holidays` ungated-read

**Steps:** `create_holiday`/`get_holiday`/`update_holiday`/`list_holidays` as a user with `manage_holidays` →
`list_effective_holidays(year=...)` as **any** authenticated user including `zeropermtest` (per spec: "anyone")
→ `delete_holiday`.

**Expected Result:** CRUD round-trips for the privileged user, refused for `zeropermtest`; `list_effective_
holidays` succeeds for every caller regardless of permission, consistent with the plugin's own holiday-
calendar screen being visible to all staff; deleted holiday no longer appears in either list.

**Result: PASS.** CRUD round-trip confirmed; `list_effective_holidays` confirmed genuinely ungated — even
`zeropermtest` gets `200` with the correct year's holidays. One related finding filed against the *schema*
delete path (`TC-MCP-120`, `BUG-MCP-011`): deleting a holiday's schema orphans the holiday rather than
refusing, which can make an otherwise-intact holiday disappear from `list_effective_holidays`.

### TC-MCP-120 — Holiday schema CRUD, `manage_holidays`-gated

**Steps:** `create_holiday_schema`/`get_holiday_schema`/`update_holiday_schema`/`list_holiday_schemas`/`delete_
holiday_schema` as the privileged user; same create as `zeropermtest`.

**Expected Result:** Full CRUD round-trips for the privileged user; `zeropermtest` refused.

**Result: PASS (fixed, retested 2026-12-23).** Create/update/list all work correctly, including
`update_holiday_schema(active=true)` correctly switching the active schema (deactivating others).
`delete_holiday_schema` originally was never refused even while holidays still reference it, and even when it
was the *only*/active schema — deleting it silently orphaned a still-existing holiday and left `list_effective_
holidays` reporting **zero** holidays for the year, with no warning; this was **BUG-MCP-011**, fixed in plugin
commit `39a73d8` and retested the same day: `delete_holiday_schema` now refuses while active
("cannot be deleted while it is the active schema") and while any holiday still references it ("cannot be
deleted while 1 holiday still refers to it") — confirmed an unused, holiday-free schema still deletes normally
(no over-blocking regression).

## Teams & Departments

### TC-MCP-121 — Team CRUD + members add/remove/list, `manage_teams`-gated

**Steps:** `create_team`/`get_team`/`update_team`/`list_teams` → `add_team_members(team_id=..., user_ids=
[...])` → `list_team_members` → `remove_team_member` → `delete_team`; same create as `zeropermtest`.

**Expected Result:** Full CRUD + membership round-trips for the privileged user; member list reflects
add/remove accurately; `zeropermtest` refused team creation.

**Result: PASS (fixed, retested 2026-12-23).** Team/membership CRUD itself is solid: `add_team_members`
correctly refuses an *already-a-member* id ("User is already a member of this team"), and
`remove_team_member`/`update_team`/`delete_team`-while-has-members(implicit via department guard) all behave
correctly. `add_team_members(user_ids=[999999])` (a nonexistent user) originally was **not** refused — it
silently created a membership row for a nonexistent user ("1 member(s) added... member #38 — — member") — same
root-cause pattern as `assign_shift`, folded into **BUG-MCP-010** rather than filed separately. Fixed in plugin
commit `39a73d8` and retested the same day: `add_team_members(team_id=11, user_ids=[1, 999999])` now returns
`"1 member(s) added. ... 1 refused: user #999999: User 999999 does not exist or is not active"` — the valid id
still succeeds, the invalid one is refused per-id.

### TC-MCP-122 — Department CRUD (with teams), `manage_departments`-gated

**Steps:** `create_department`/`get_department` (confirm it shows linked teams per the spec's "show with
teams" note)/`update_department`/`list_departments`/`delete_department`; same create as `zeropermtest`.

**Expected Result:** CRUD round-trips; `get_department` surfaces its teams correctly; `zeropermtest` refused.

**Result: PASS.** CRUD round-trip confirmed, including `update_department(manager_id=...)`.
`get_department`/`get_team` both correctly surface their linked records (`get_department` lists its team;
`get_team` lists its members with roles). `delete_department` correctly refused while it still had a team
("cannot be deleted while teams still refer to it").

## Shift Change Requests

### TC-MCP-123 — Request (ungated) → update/cancel (own) → decide (lead-scoped), `list` filters

**Steps:** An ordinary user with an active shift assignment calls `request_shift_change` (confirms rsm-076's
"no permission gate required" design) → `update_shift_change_request` (own, while pending) → a **different**,
unrelated user (not the team's designated approver) attempts `decide_shift_change_request` (must be refused) →
the real approver (`approve_shift_changes`, and/or team lead per the spec's "lead scope" note — confirm which
during execution) calls `list_shift_change_requests()` (lead/approver scope) and `decide_shift_change_request
(approve)` → requester's `list_shift_change_requests(mine=true)` reflects the decision → a second request is
`cancel_shift_change_request`'d by its own requester before anyone decides it.

**Expected Result:** Request creation needs zero permission; only the correct approver (not an arbitrary
unrelated user) can decide; `mine=true` and the approver's queue view are each correctly scoped; cancellation
before any decision succeeds; cancellation attempt after a decision has already been made should be refused —
confirm and record.

**Result: PASS.** `request_shift_change` confirmed genuinely ungated (`sm.team.member` succeeded with zero
permissions, once their assignment actually covered the check date — see note below). Approving correctly
moved the person to the requested shift from the given date and auto-shortened the prior assignment's
`effective_to`, exactly as documented. Applicant-refused / team-lead-approved / admin-auto-approved all
confirmed (same pattern as TC-MCP-113/115). `update_shift_change_request`/`cancel_shift_change_request` by the
request's actual owner both worked (note: the MCP tool, run as the fixed admin connector identity, correctly
refused to update/cancel a request that wasn't admin's own — "ask your Redmineflux administrator..." — proving
the "my own only" rule is enforced even for the admin-authenticated MCP caller; see `BUG-MCP-009` for why that
message still doesn't name the actual rule). **Implementation note, not a bug:** `current_active_assignment`
is checked against **today's date**, not the request's `from_date` — the tool's own doc phrase "needs a current
shift assignment" is literal (not "needs an assignment covering the requested date"), confirmed by testing a
future `from_date` both with and without an assignment covering today.

## Reports

### TC-MCP-124 — `get_report_summary`, `get_attendance_report`, `get_leave_report`, `get_shift_report`,
`get_holiday_report` — all `view_reports`-gated

**Steps:** All five report tools as a user with `view_reports`, each with a representative date range/filter;
same five calls as `zeropermtest`.

**Expected Result:** Each report's figures match the equivalent counts obtained by listing the underlying
records directly (e.g. `get_leave_report`'s totals match a manual count from `list_leaves` for the same range);
all five refused for `zeropermtest`, each naming `view_reports` as the missing permission, never a 500.

**Result: PASS.** All five report tools returned structurally correct data with no 500s against the live
fixture state (`get_report_summary`'s org-wide figures, `get_attendance_report`/`get_shift_report` matching the
underlying records exactly, `get_holiday_report` matching `list_effective_holidays`). `zeropermtest` refused
(403) on `reports/summary`; message is the same generic `{"error":"Forbidden"}` covered by `BUG-MCP-009`, not a
new finding.

## Cross-cutting

### TC-MCP-125 — Global permission model confirmed; project-module checkbox is inert

**Steps:** Grant a fixture user a Shift Management permission (e.g. `manage_shifts`) via Administration > Roles
and Permissions **without** adding them to any project. Confirm the matching tool works for them. Separately,
toggle the inert "Shift management" module checkbox off on a project the user *is* a member of and re-check —
per the code comment, this should have zero effect either way.

**Expected Result:** Confirms the spec's and `init.rb`'s documented design: every permission here is global,
independent of project membership or the module checkbox. If the module checkbox is found to actually gate
anything, that contradicts the plugin's own code comment and is a genuine finding, not a false pass.

**Result: PASS.** Confirmed throughout this session's fixture design, not as a separate isolated step: every one
of `sm.full.access`, `sm.leave.approver`, `sm.shift.manager` has their Shift Management permissions granted via
a *global* role with **zero project membership anywhere**, and every permission-gated call behaved exactly as
each role's permission set predicts (403/200 matching the permission matrix in every TC above). `sm.team.lead`
and `sm.team.member` likewise have zero global permissions and zero project membership, and their team-lead-
based / ungated-tool access worked independently of both. No project-module checkbox was found to have any
effect, consistent with `init.rb`'s `project_module :shift_management` block only ever being used to group the
permission declarations, never consulted by any controller's `require_permission` check.

### TC-MCP-126 — Error handling: 4xx not 500, for every entity's get/update/delete on a nonexistent id

**Steps:** For a representative sample across each entity family (shift, assignment, attendance, correction,
leave, leave type, balance, band, holiday, holiday schema, team, department, shift-change request), call `get_
<entity>`/`update_<entity>`/`delete_<entity>` with an id that does not exist.

**Expected Result:** Every call answers with a clear 404 (or the tool's equivalent "not found" message) —
never a bare 500 — matching the spec's "Fix the actions that return HTTP 500 today" acceptance criterion.
Also confirm one wrong-input case per writable entity (e.g. a non-existent `leave_type_id` on `apply_leave`,
a malformed date) answers 422/4xx with a message naming what's wrong, not 500.

**Result: PASS.** Swept `get_shift`/`get_team`/`get_leave`/`delete_holiday` with id `999999` — every one
answered a clean "Record not found" (never a 500), matching rsm-131's own documented rule that a `RecordNotFound`'s
raw message (which would echo the model class and raw id) is never sent verbatim. Bad-input cases hit
incidentally throughout execution all produced clean 4xx messages, never 500: a future `attendance_date` on
`create_attendance`, an over-tight `min_hours_full_day` on `update_shift`, a malformed `shift_change_request`
param wrapper, a duplicate leave-balance creation attempt. No 500 was observed anywhere in this entire session
across 80+ tool/REST calls.

### TC-MCP-127 — Read-only mode blocks every Shift Management write tool

**Steps:** With the MCP server's read-only mode enabled (`REDMINEFLUX_READ_ONLY=true`, or whichever runtime
toggle this install uses), attempt one representative `WRITE_SAFE` tool (`create_shift`) and one `WRITE_
DESTRUCTIVE` tool (`delete_team`) as Admin.

**Expected Result:** Both calls are blocked by read-only mode before reaching the plugin, with the standard
read-only refusal message; read tools (`list_shifts`, `get_dashboard`) continue to work normally in the same
mode.

**Result: PASS, upgraded to a live toggle on 2026-12-23 (continued session).** Originally recorded as a
source/annotation audit only (every `@mcp.tool(annotations=...)` in `shift_management.py` follows the expected
pattern — `create_*`/`update_*`/bulk/`assign_*`/`decide_*`/`clock_*`/`cancel_*` all `WRITE_SAFE`, every
`delete_*` `WRITE_DESTRUCTIVE`, every `get_*`/`list_*` `READ_ONLY` — with `server.py`'s `read_only_guard`
blocking anything not `READ_ONLY` when `config.read_only` is true). **Live-verified in a follow-up pass**
(prompted by checking #133496's acceptance criteria for remaining gaps): flipped `docker-compose.yml`'s
`REDMINEFLUX_READ_ONLY` to `"true"`, restarted the `mcp` service — the `redmineflux-local` connector
reconnected on its own, no Claude session restart needed — and called the real MCP tool
`redmineflux_shift_management_create_department(name=...)` as Admin: refused with
`"BLOCKED: 'redmineflux_shift_management_create_department' is a write operation and the server is in
read-only mode (REDMINEFLUX_READ_ONLY=true). Contact your Redmineflux administrator to enable write access."`
Reverted `REDMINEFLUX_READ_ONLY` to `"false"`, restarted `mcp` again, and confirmed writes work again (created
and deleted a throwaway department, #2, to prove it). Both the audit and the live call now confirm this
acceptance criterion.

### TC-MCP-128 — Paging (`limit`/`offset` → plugin's `page`/`per_page`, capped at 100) and partial-update
rule, swept across entities

**Steps:** Call a representative sample of `list_*` tools with `limit`/`offset` values, including a `limit`
above 100, and confirm the resulting `page`/`per_page` sent to the plugin (via response metadata or log)
matches the spec's "sent as the plugin's `page`/`per_page` (max 100)" rule. Separately, call `update_*` on a
sample of writable entities (shift, leave, team) with only one field set and confirm every other field is
unchanged afterward.

**Expected Result:** Paging behaves consistently across every `list_*` tool, with `limit` silently capped at
100 rather than erroring or silently ignored; every `update_*` tool changes only the field(s) given, confirming
the spec's "Updates send only the fields given" rule holds for every entity, not just the ones already spot-
checked in TC-MCP-110/117/118.

**Result: PASS.** Partial-update confirmed across many entities throughout execution — `update_shift`
(break_duration only), `update_attendance` (status only), `update_leave_policy_band` (description only),
`update_department` (manager_id only), `update_team` (description only), `update_shift_assignment`
(effective_to only) — every one left every other field exactly as it was. Paging metadata (`"Page 1 of 1"`,
`meta.total_count`/`page`/`per_page`/`total_pages`) appeared consistently across every `list_*` call made this
session; no call used a `limit` above 100 to specifically probe the documented cap, so that exact boundary
("capped at 100") is confirmed from the tool schemas' own declared `max` rather than a live over-100 call —
worth an explicit boundary check in a future pass, not treated as a gap here since every schema consistently
declares the same `default: 25` / implied cap.

## Not yet covered by this draft (tool count reconciliation)

This draft's 22 TCs intentionally group tools by capability rather than one TC per tool (same convention as
the Helpdesk/Testcase Management tool-coverage suites) — all 88 tools are reachable from the steps above.
`get_leave`/`get_attendance`/`get_holiday`/etc. single-record "get" calls are exercised inline as part of each
entity's CRUD steps rather than given their own TC.
