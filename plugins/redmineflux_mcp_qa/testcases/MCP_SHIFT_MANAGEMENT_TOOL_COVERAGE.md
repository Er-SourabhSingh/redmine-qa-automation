# Test Suite — MCP Server: Shift Management Plugin Integration (production #133496)

> **Status: DRAFT — not yet executed.** Prepared against production ticket **#133496** ("MCP Server: Shift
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

**Already confirmed this session (pre-fixture, informational):** (a) and (b) both PASS — see suite header.
(c) still to be confirmed once the `redmineflux-local` connector is reachable in a live session (it returned
`ECONNREFUSED` before the stack existed; expected to resolve on the next session that opens with the stack
already up).

## Overview

### TC-MCP-108 — `get_dashboard`, `get_shift_calendar`, read permission gating

**Steps:** As Admin: `get_dashboard()`, `get_shift_calendar(month=..., year=...)`. As a user with only
`view_dashboard` (not `view_shift_calendar`): same two calls. As `zeropermtest`: same two calls.

**Expected Result:** Admin sees full dashboard/calendar matching DB state. The partial-permission user gets the
dashboard but is refused the calendar (confirms `view_shift_calendar` was genuinely split from `view_dashboard`
per rsm-078, not just cosmetically). `zeropermtest` refused both, message names the missing permission, no
500.

## Settings

### TC-MCP-109 — `get_settings`/`update_settings`, admin-only or `manage_shifts`-gated

**Steps:** `update_settings(...)` as Admin → `get_settings()` to confirm persistence → same `update_settings`
call as a non-admin user who holds every other Shift Management permission except whichever the plugin
actually requires for settings (confirm from source which permission gates `:settings` before writing the
negative step — audit note, not yet confirmed against code).

**Expected Result:** Admin's change persists and round-trips via `get_settings`; the non-privileged caller is
refused with a message naming the exact missing requirement, not a generic 403.

## Shifts & Assignments

### TC-MCP-110 — Shift CRUD + `list_requestable_shifts`

**Steps:** `create_shift(...)` → `get_shift` → `update_shift` (partial — one field only) → `list_shifts` (shows
the update) → `list_requestable_shifts` as an ordinary user → `delete_shift`.

**Expected Result:** Full CRUD round-trips; `update_shift`'s partial update changes only the given field, every
other field unchanged (cross-cutting "partial update" rule from the spec, re-checked per entity in TC-MCP-128
too); `list_requestable_shifts` returns only shifts open for self-request, matching the plugin's own screen
logic; `delete_shift` removes it (confirmed via a following `get_shift` 404).

### TC-MCP-111 — Shift assignment CRUD, bulk `assign_shift` (207 partial-success), `list_my_shift_assignments`

**Steps:** `assign_shift(shift_id=..., user_ids=[valid_id, invalid_id])` (bulk, mixed valid/invalid) →
`list_shift_assignments` → `get_shift_assignment` → `update_shift_assignment` → as the assigned user,
`list_my_shift_assignments` → `delete_shift_assignment`.

**Expected Result:** Bulk assign reports **per-person** results — the valid id succeeds, the invalid id fails
with its own reason, matching the spec's documented "207 errors per person" behavior (not an all-or-nothing
500 or silent partial success). `list_my_shift_assignments` for the assigned user shows exactly their own
assignment(s), none of anyone else's.

## Attendance

### TC-MCP-112 — Attendance CRUD, `clock_in`/`clock_out`, `get_attendance_month`

**Steps:** `clock_in(note="QA fixture")` → `clock_out()` → `get_attendance` (confirms punches recorded) →
`create_attendance`/`update_attendance`/`delete_attendance` as a manager for another user → `get_attendance_
month(user_id=..., month=..., year=...)`.

**Expected Result:** Clock in/out round-trips with the note preserved and both punches visible on `get_
attendance`; the month calendar matches the plugin's own monthly attendance screen for the same user/month;
manual CRUD by a privileged user on someone else's record succeeds, by an unprivileged user is refused.

### TC-MCP-113 — Attendance corrections: request + decide, queue vs. mine

**Steps:** As an ordinary user, `request_attendance_correction` (HH:MM form) and again with a timestamp form →
`list_attendance_corrections(mine=true)` (requester's own view) → as a user with `approve_attendance_
corrections`, `list_attendance_corrections()` (the approval queue) → `decide_attendance_correction(approve)` on
one, `decide_attendance_correction(reject)` on the other → requester's `my_corrections` reflects both decisions.

**Expected Result:** Both input forms (HH:MM and timestamp) accepted and normalized consistently; the queue
view is scoped to the approver's permission, `mine` is scoped to the requester; decisions update status
correctly and are visible to the requester; an ordinary user without the approve permission calling `decide_
attendance_correction` is refused.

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

### TC-MCP-115 — `decide_leave` authorization + `list_leaves(pending=true)`/`list_leave_applicants`

**Steps:** A second, unrelated ordinary user attempts `decide_leave` on the first user's pending application
(must be refused — no `approve_leave`) → the applicant attempts to decide their own application (self-approval,
must be refused regardless of permission) → a user with `approve_leave` calls `list_leaves(pending=true)`
(queue view) and `decide_leave(approve)` → `list_leave_applicants()`.

**Expected Result:** Both the unrelated non-approver and the self-approval attempt are refused (403, naming
the actual reason — missing permission vs. self-approval — not a single generic message); the approver with
real permission sees the application in the pending queue and can approve it; `list_leave_applicants` returns
the correct distinct set of users who have ever applied.

## Leave — types, balances, policy bands

### TC-MCP-116 — Leave type CRUD, `manage_leave_types`-gated

**Steps:** `create_leave_type`/`get_leave_type`/`update_leave_type` (partial)/`list_leave_types` as a user with
`manage_leave_types` → same `create_leave_type` as `zeropermtest` → `delete_leave_type` on a type **not** in
use by any application/balance vs. one that is in use.

**Expected Result:** CRUD round-trips for the privileged user; `zeropermtest` refused creation; deleting an
in-use leave type is refused with a clear 4xx (not a DB-constraint 500), deleting an unused one succeeds.

### TC-MCP-117 — Leave balance CRUD + `bulk_create_leave_balances` (per-person status)

**Steps:** `create_leave_balance`/`get_leave_balance`/`update_leave_balance`/`list_leave_balances` for one user
→ `bulk_create_leave_balances(user_ids=[valid, invalid], leave_type_id=...)` (mixed valid/invalid, same
per-person-status pattern as `assign_shift`) → `delete_leave_balance`.

**Expected Result:** Single-record CRUD round-trips; bulk create reports each person's outcome individually,
matching the spec's "(incl. bulk)" note; delete removes the balance (confirmed via a following `get_leave_
balance` 404).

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

## Holidays

### TC-MCP-119 — Holiday CRUD, `list_effective_holidays` ungated-read

**Steps:** `create_holiday`/`get_holiday`/`update_holiday`/`list_holidays` as a user with `manage_holidays` →
`list_effective_holidays(year=...)` as **any** authenticated user including `zeropermtest` (per spec: "anyone")
→ `delete_holiday`.

**Expected Result:** CRUD round-trips for the privileged user, refused for `zeropermtest`; `list_effective_
holidays` succeeds for every caller regardless of permission, consistent with the plugin's own holiday-
calendar screen being visible to all staff; deleted holiday no longer appears in either list.

### TC-MCP-120 — Holiday schema CRUD, `manage_holidays`-gated

**Steps:** `create_holiday_schema`/`get_holiday_schema`/`update_holiday_schema`/`list_holiday_schemas`/`delete_
holiday_schema` as the privileged user; same create as `zeropermtest`.

**Expected Result:** Full CRUD round-trips for the privileged user; `zeropermtest` refused.

## Teams & Departments

### TC-MCP-121 — Team CRUD + members add/remove/list, `manage_teams`-gated

**Steps:** `create_team`/`get_team`/`update_team`/`list_teams` → `add_team_members(team_id=..., user_ids=
[...])` → `list_team_members` → `remove_team_member` → `delete_team`; same create as `zeropermtest`.

**Expected Result:** Full CRUD + membership round-trips for the privileged user; member list reflects
add/remove accurately; `zeropermtest` refused team creation.

### TC-MCP-122 — Department CRUD (with teams), `manage_departments`-gated

**Steps:** `create_department`/`get_department` (confirm it shows linked teams per the spec's "show with
teams" note)/`update_department`/`list_departments`/`delete_department`; same create as `zeropermtest`.

**Expected Result:** CRUD round-trips; `get_department` surfaces its teams correctly; `zeropermtest` refused.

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

## Reports

### TC-MCP-124 — `get_report_summary`, `get_attendance_report`, `get_leave_report`, `get_shift_report`,
`get_holiday_report` — all `view_reports`-gated

**Steps:** All five report tools as a user with `view_reports`, each with a representative date range/filter;
same five calls as `zeropermtest`.

**Expected Result:** Each report's figures match the equivalent counts obtained by listing the underlying
records directly (e.g. `get_leave_report`'s totals match a manual count from `list_leaves` for the same range);
all five refused for `zeropermtest`, each naming `view_reports` as the missing permission, never a 500.

## Cross-cutting

### TC-MCP-125 — Global permission model confirmed; project-module checkbox is inert

**Steps:** Grant a fixture user a Shift Management permission (e.g. `manage_shifts`) via Administration > Roles
and Permissions **without** adding them to any project. Confirm the matching tool works for them. Separately,
toggle the inert "Shift management" module checkbox off on a project the user *is* a member of and re-check —
per the code comment, this should have zero effect either way.

**Expected Result:** Confirms the spec's and `init.rb`'s documented design: every permission here is global,
independent of project membership or the module checkbox. If the module checkbox is found to actually gate
anything, that contradicts the plugin's own code comment and is a genuine finding, not a false pass.

### TC-MCP-126 — Error handling: 4xx not 500, for every entity's get/update/delete on a nonexistent id

**Steps:** For a representative sample across each entity family (shift, assignment, attendance, correction,
leave, leave type, balance, band, holiday, holiday schema, team, department, shift-change request), call `get_
<entity>`/`update_<entity>`/`delete_<entity>` with an id that does not exist.

**Expected Result:** Every call answers with a clear 404 (or the tool's equivalent "not found" message) —
never a bare 500 — matching the spec's "Fix the actions that return HTTP 500 today" acceptance criterion.
Also confirm one wrong-input case per writable entity (e.g. a non-existent `leave_type_id` on `apply_leave`,
a malformed date) answers 422/4xx with a message naming what's wrong, not 500.

### TC-MCP-127 — Read-only mode blocks every Shift Management write tool

**Steps:** With the MCP server's read-only mode enabled (`REDMINEFLUX_READ_ONLY=true`, or whichever runtime
toggle this install uses), attempt one representative `WRITE_SAFE` tool (`create_shift`) and one `WRITE_
DESTRUCTIVE` tool (`delete_team`) as Admin.

**Expected Result:** Both calls are blocked by read-only mode before reaching the plugin, with the standard
read-only refusal message; read tools (`list_shifts`, `get_dashboard`) continue to work normally in the same
mode.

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

## Not yet covered by this draft (tool count reconciliation)

This draft's 22 TCs intentionally group tools by capability rather than one TC per tool (same convention as
the Helpdesk/Testcase Management tool-coverage suites) — all 88 tools are reachable from the steps above.
`get_leave`/`get_attendance`/`get_holiday`/etc. single-record "get" calls are exercised inline as part of each
entity's CRUD steps rather than given their own TC.
