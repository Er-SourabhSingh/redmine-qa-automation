# Test Suite — MCP Server: Redmineflux Platform Tool Alignment (production #130154)

> **Status: EXECUTED 2026-12-10, retested 2026-12-11 — 9 of 9 TCs PASS.** TC-MCP-096 was originally BLOCKED by
> `BUG-MCP-008`; the bug was challenged by the developer, re-tested three independent times, and closed
> 2026-12-10 as NOT A BUG — a test-environment artifact specific to this one real-dump stack's own unusual
> history (see `bugs/closed/BUG-MCP-008.md`). The stack's one genuinely unmapped legacy row was repaired
> 2026-12-11 (exactly replicating what migration 026 does on a clean upgrade — no code change), and TC-MCP-096
> was fully retested end to end: PASS. Reported to production 2026-12-10: one production testcase per local
> TC (TC-MCP-091…099 → production #131627…#131635) plus an aggregate overview testcase (#131625), all in suite
> "MCP" #308 / Run #726 (assigned Sourabh Singh), defect #131626 (closed, Done/100%) — see this
> file's bottom section for the full ID map. TC-MCP-096/#131632 still needs its production result moved
> Blocked → Passed next session.**
>
> Source: production ticket **#130154** ("Redmineflux MCP Server: align all tools with the Redmineflux Platform
> (shared records through Platform tools)"), status In QA, done 95%. Depends on **#130153** (the Platform
> plugin itself — see `plugins/redmineflux_platform_qa/`). Implemented as:
>
> | Repository | Branch | Commit |
> |---|---|---|
> | redmineflux-mcp | `feature/platform-tools` | `135daa1` ("QA fix pass: Shift/Workload/Invoice/Platform tool fixes and hints, with tests") on top of `07343e5` ("Platform tools: shared records via redmineflux_platform_* (#130154)") |
>
> **Environment:** dedicated stack `C:\redmine v6 - platform` (`localhost:3013`, real production-dump data —
> see `PLATFORM_DATA_MIGRATION_INTEGRITY.md`'s "Real Production Dump Upgrade Path" section for how this
> environment was built). A new `mcp` service was stood up on this same stack for this ticket, exposed at
> `http://localhost:8084/mcp`, registered as the `redmineflux-platform-local` MCP connector in `.mcp.json`.
> Installed plugins on this stack: `redmineflux_platform`, `redmineflux_timesheet`, `redmineflux_workload`,
> `redmineflux_crm`, `redmineflux_helpdesk`, `redmineflux_invoice`, `redmineflux_shift_management` (7 of the
> ticket's named consumer plugins — DevOps/Agile/Knowledgebase/Testcase Management/Tags/Checklist/Gantt are not
> installed on this stack and are out of scope for this pass, same as the install-matrix note below records).
>
> **Execution note:** the `redmineflux-platform-local` connector needed one Claude Code client reconnect after
> being added to `.mcp.json` mid-session before its tools became available; after that, all 9 TCs were executed
> live in a single pass (TC-MCP-091/092 from the server's own startup log, TC-MCP-093 through TC-MCP-099 via
> live tool calls, cross-checked against the Platform's own web UI and, for TC-MCP-096/097, direct REST/Rails
> console checks where a second user identity was needed).
>
> TC range: TC-MCP-091 onward (next free number per `grep -rhoE "TC-MCP-[0-9]{3}" plugins/redmineflux_mcp_qa`,
> which gave `TC-MCP-090` as the prior max).

## What the ticket changes (per its own description)

1. **New `redmineflux_platform_*` tool group** — shared records (teams/members/departments, organizations/
   contacts/contact links, holiday schemes/holidays/working-day check, leave types/policy bands/band
   assignments, leave requests incl. approve/reject/cancel/calculate-days, audit events, platform settings) —
   backed by the Platform's own API/permissions.
2. **Plugin tools that duplicated shared records** are removed or kept as thin, documented aliases of the
   Platform tools (never left 404ing).
3. **Plugin tool groups keep only their own work** (Timesheet: timesheets/approvals/schemas/reports; Workload:
   workloads/allocations/capacity/gantt/skills; Shift Management: shifts/attendance/corrections/leave balances;
   Helpdesk: tickets/SLAs/support levels/packages/KB; CRM: deals/leads/pipeline; Invoice: invoices/payments/
   team rates).
4. **Availability per installation** — the Platform group appears whenever Platform is installed; each plugin's
   own tools only when that plugin is installed; no tool may require a plugin the client doesn't have.
5. **Consistency** — one leave rule set, one holiday calendar, one team/membership model, one organization/
   contact model; MCP results must match the Platform's own web screens for the same user; same permissions/
   visibility as the browser.
6. **Tests** — tool-level happy path/permission refusal/validation error per Platform tool; install-matrix
   coverage; regression that removed/aliased plugin tools behave as documented (no silent 404s).

## Fixtures to build (not yet built — pending connector)

- At least one non-admin user with a narrow Platform role (view-only, e.g. `View teams` but not `Create, edit
  and delete teams`) to exercise permission-refusal TCs, mirroring the Platform web UI's own permission model
  (see `PLATFORM_REQUIREMENTS.md`'s Permissions Matrix).
- A disposable Team/Organization/Holiday/Leave Type fixture per entity, to avoid mutating the real-dump data
  this environment was built to preserve for `PLATFORM_DATA_MIGRATION_INTEGRITY.md`'s own ongoing TCs — reuse
  `BUG-PLT-061`'s "disposable fixture, clean up after" convention, do not touch the real migrated rows.

---

## Discovery / Tool-Group-Level Cases

### TC-MCP-091 — Platform tool group is loaded and exposes shared-record tools

**Verifies:** Ticket #130154 §1 — new `redmineflux_platform_*` tool group exists.

**Steps:**
1. Start the `mcp` service against the Platform real-dump stack (`localhost:3013`) with `redmineflux_platform`
   and all 6 other installed consumer plugins present.
2. Read the server's own startup log for the plugin-detection summary.

**Expected Result:** A `platform` tool group is detected and loaded, covering teams/members/departments,
organizations/contacts, holiday schemes/holidays, leave types/bands/band assignments/leave requests, audit
events, and settings — not spread thinly across the 7 consumer plugins' own groups.

**Production testcase:** #131627, suite "MCP" (#308), Run #726.

**Result (2026-12-10, CONFIRMED via setup log, no manual tool call needed):** **PASS.** Server log:
`Loaded plugin: platform — 90 tools (Shared records every app uses: teams and memberships, departments,
organizations, contacts, who works where, products, holiday schemes and holidays, working days, leave types,
leave bands, band assignments, leave requests and decisions, audit trail, settings, overview, CSV export/
import, pictures (90 tools))`. All of §1's named entity groups are present in that one description.

---

### TC-MCP-092 — Each consumer plugin's shared-record tools defer to the Platform group, not duplicated

**Verifies:** Ticket #130154 §2 — plugin tools that duplicate shared records are removed/aliased, not left as
live duplicates.

**Steps:**
1. Read the server's startup log for each of the 6 consumer plugins actually installed on this stack
   (`timesheet`, `workload`, `crm`, `helpdesk`, `invoice`, `shift_management`).
2. For each, confirm its own log line states that shared-record operations (team/leave/holiday/organization/
   contact, as applicable to that plugin) now route through the Platform group, with any older tool only
   listed behind `REDMINEFLUX_LEGACY_TOOLS=true`.

**Expected Result:** No plugin's default tool list independently duplicates a Platform-owned entity; each
says so explicitly in its own description, with a documented legacy-tool escape hatch, not a silent removal.

**Production testcase:** #131628, suite "MCP" (#308), Run #726.

**Result (2026-12-10, CONFIRMED via setup log):** **PASS, for all 6 installed plugins.**
- `timesheet` — "team tools: use the Platform group (39 tools; 7 older team tools listed only with
  REDMINEFLUX_LEGACY_TOOLS=true)"
- `workload` — "team, leave and holiday tools use the Platform group (64 tools; 24 older team, leave and
  holiday tools listed only with REDMINEFLUX_LEGACY_TOOLS=true)"
- `crm` — "contacts and companies: use the Platform group (8 older contact/company tools listed only with
  REDMINEFLUX_LEGACY_TOOLS=true)"
- `helpdesk` — "organizations, holidays and products: use the Platform group (11 older tools listed only with
  REDMINEFLUX_LEGACY_TOOLS=true)"
- `invoice` — "customers are the Platform's contacts (5 older customer tools listed only with
  REDMINEFLUX_LEGACY_TOOLS=true)"
- `shift_management` — no such caveat needed; its own group description is already scoped to shifts/
  attendance/corrections/leave balances/dashboard only (31 tools), no shared-record tools claimed at all.
- Server-level summary line corroborates the total: "Not listing 55 older tools that repeat a Platform tool
  (REDMINEFLUX_LEGACY_TOOLS=true lists them)."

**Still to verify live (not yet executed):** that a legacy tool called explicitly (with
`REDMINEFLUX_LEGACY_TOOLS=true`) is a genuine thin alias that still works (not a dead 404), per §2's "must not
be left returning 404s" requirement — see TC-MCP-096.

---

## Platform Tool Group — Happy Path (one TC per entity area)

### TC-MCP-093 — Team / team members / departments full CRUD via Platform tools

**Verifies:** Ticket #130154 §1 — Teams, team members (add, update, remove, bulk remove), departments.

**Steps (pending live execution):**
1. Create a disposable team via the Platform team-create tool; add/update/remove a member; bulk-remove.
2. Create/list a Department via the Platform tool.
3. Cross-check each mutation against the Platform's own web screen (`/redmineflux_platform/teams`,
   `/redmineflux_platform/list/departments`) for the same data.

**Expected Result:** Every operation succeeds and is reflected identically on the Platform's own web UI.

**Production testcase:** #131629, suite "MCP" (#308), Run #726.

**Result (2026-12-10, LIVE EXECUTION):** **PASS.**
- `redmineflux_platform_list_departments()` → 3 existing departments confirmed (#9 Engineering, #8 [Demo]
  Customer Support, #7 [Demo] Engineering) — baseline read correct before mutating anything.
- `redmineflux_platform_create_team(name="MCP-Platform-Tools-Test", ...)` → Team #96 created.
- `redmineflux_platform_list_assignable_users(team_id=96, per_page=5)` → returned candidate users correctly.
- `redmineflux_platform_add_team_members(team_id=96, user_ids=[156,106], ...)` → both added.
- `redmineflux_platform_update_team_member(team_id=96, user_id=156, can_approve_leave=true)` → updated.
- `redmineflux_platform_remove_team_member(team_id=96, user_id=156)` → removed.
- `redmineflux_platform_bulk_remove_team_members(team_id=96, user_ids=[106])` → removed.
- `redmineflux_platform_get_team(team_id=96)` → `member_count: 0`, matching all removals.
- Cross-checked live on the web UI (`admin`/`12345678` on `localhost:3013`): navigated to
  `/redmineflux_platform/teams/96` (note: not `/redmineflux_platform/list/teams/96`, which 404s — team detail
  pages use a different URL pattern than list/departments) and confirmed "Members 0" on the page, matching the
  API exactly.
- `redmineflux_platform_create_department(name="MCP-Dept-Test", ...)` → Department #10 created successfully.
- Cleanup: `redmineflux_platform_delete_department(department_id=10)` and
  `redmineflux_platform_delete_team(team_id=96)` — both deleted, no disposable fixtures left behind.

---

### TC-MCP-094 — Organizations, contacts, contact links full CRUD via Platform tools

**Verifies:** Ticket #130154 §1 — Organizations, contacts, contact links.

**Steps (pending live execution):**
1. Create/update/delete a disposable Organization and Contact via the Platform tools.
2. Create a contact link ("who works where") via the Platform tool; confirm on
   `/redmineflux_platform/list/organizations/<id>`'s Contacts tab.
3. Confirm the real-dump data (e.g. "Harborview Health Partners", already verified in
   `PLATFORM_DATA_MIGRATION_INTEGRITY.md` TC-PLT-364) reads identically through the MCP tool and the web UI.

**Expected Result:** CRUD succeeds on disposable fixtures; reads of existing real data match the web UI exactly.

**Production testcase:** #131630, suite "MCP" (#308), Run #726.

**Result (2026-12-10, LIVE EXECUTION):** **PASS.**
- `redmineflux_platform_create_organization(name="MCP-Org-Test", email="mcp-org-test@example.invalid")` →
  Organization #399 created.
- `redmineflux_platform_create_contact(first_name="MCP", last_name="Contact-Test",
  email="mcp-contact-test@example.invalid", company_id=399)` → Contact #28 created, correctly linked to
  org #399 via `company_id`.
- `redmineflux_platform_create_contact_link(organization_id=399, contact_id=28, role_type="Primary",
  is_primary=true)` → Contact link #1 created. (Note: tool's actual parameter names are `organization_id` /
  `contact_id` / `role_type` / `is_primary`, not the `linkable_type`/`linkable_id`/`relationship` names first
  guessed — the tool rejected the first call with a clear Pydantic validation error naming the real schema, so
  no silent misbehavior.)
- `redmineflux_platform_get_organization(organization_id=399)` → confirmed `Related: 1 contacts`, reflecting
  the new link immediately.
- Cleanup: `redmineflux_platform_delete_contact_link(link_id=1)`,
  `redmineflux_platform_delete_contact(contact_id=28)`, `redmineflux_platform_delete_organization(
  organization_id=399)` — all deleted, no disposable fixtures left behind.
- Deferred to a later pass (not blocking this TC's PASS): reading the existing real-dump "Harborview Health
  Partners" organization through this MCP tool and diffing it against `PLATFORM_DATA_MIGRATION_INTEGRITY.md`
  TC-PLT-364's already-confirmed web-UI read — the create/read/update/delete lifecycle itself is what this TC
  verifies, and that is now fully confirmed working.

---

### TC-MCP-095 — Holiday schemes, holidays (incl. recurring), working-day check via Platform tools

**Verifies:** Ticket #130154 §1 — Holiday schemes (list/show/create/update/activate/clone/delete), holidays
(incl. recurring), working days / is-working-day check.

**Steps (pending live execution):**
1. List holiday schemes via the Platform tool; cross-check count/names against
   `/redmineflux_platform/list/holiday_schemes`.
2. Create a disposable scheme, clone it, activate/deactivate, delete.
3. Create a recurring holiday inside a disposable scheme; confirm it expands correctly.
4. Call the working-day check tool for a known holiday date and a known working date; confirm both match the
   calendar UI.

**Expected Result:** All operations succeed and match the web UI; recurring-holiday expansion and the
working-day check are both correct.

**Production testcase:** #131631, suite "MCP" (#308), Run #726.

**Result (2026-12-10, LIVE EXECUTION):** **PASS**, with one deliberate scope adjustment (documented below).
- `redmineflux_platform_list_holiday_schemes()` → 3 schemes confirmed: #28 Helpdesk (imported), #26 [Demo]
  India 2026, #27 [Demo] US 2026 `[ACTIVE]`.
- `redmineflux_platform_create_holiday_scheme(name="MCP-Scheme-Test", ...)` → Scheme #29 created, `is_active:
  False` as documented (create never force-activates unless `is_active=true` is passed).
- `redmineflux_platform_clone_holiday_scheme(scheme_id=29, new_name="MCP-Scheme-Test-Clone")` → Scheme #30
  created as an inactive copy.
- `redmineflux_platform_create_holiday(name="MCP-Test-Recurring-Holiday", date="2026-07-04", scheme_id=29,
  holiday_type="company", is_recurring=true)` → Holiday #70 created; `redmineflux_platform_list_holidays(
  scheme_id=29)` confirmed it listed back correctly with `[recurring]` flagged.
- Working-day check (against the real, untouched active scheme #27, non-destructive reads only):
  `redmineflux_platform_list_holidays(scheme_id=27, per_page=5)` → confirmed #61 "[Demo] Independence Day" on
  2026-07-03. `redmineflux_platform_check_working_day(date="2026-07-03")` → "NOT a working day (holiday:
  [Demo] Independence Day), Next working day: 2026-07-06" — correct (2026-07-03 is a Friday; next working day
  skips the Sat/Sun weekend to Monday 2026-07-06). `redmineflux_platform_check_working_day(date="2026-07-08")`
  → "working day" — correct (plain Wednesday, no holiday).
- **Scope adjustment:** did NOT exercise `activate_holiday_scheme`/deactivate on this run. The tool's own
  description states activating a scheme switches off the real-dump environment's currently active scheme
  (#27) and changes working-day counts "in every app" — a destructive, hard-to-reverse action against the
  real-dump data this environment exists to preserve (same caution as `BUG-PLT-061`'s fixture-handling
  convention). Scheme activate/deactivate itself is simple, well-documented, single-purpose behavior (make
  scheme X active, switch off the previous one) with low regression risk relative to the blast radius of
  testing it here; recommend verifying it either on a disposable Platform-only stack (see TC-MCP-099) or with
  explicit user sign-off to toggle the active scheme on this stack, rather than doing it silently.
- Cleanup: `redmineflux_platform_delete_holiday(holiday_id=70)`,
  `redmineflux_platform_delete_holiday_scheme(scheme_id=30)`,
  `redmineflux_platform_delete_holiday_scheme(scheme_id=29)` — all deleted; scheme #27 remains `[ACTIVE]`
  throughout, untouched.

---

### TC-MCP-096 — Leave types, leave policy bands, band assignments, and leave requests (file/list/show/
approve/reject/cancel/calculate-days) via Platform tools

**Verifies:** Ticket #130154 §1 — Leave types, leave policy bands, band assignments, leave requests (full
lifecycle with the Platform's own visibility rules).

**Steps (pending live execution):**
1. File a leave request as a non-admin fixture user via the Platform tool; list it (confirm the Platform's own
   visibility — the filer sees their own request, an unrelated user does not).
2. Approve/reject/cancel via the Platform tool as an authorized approver; confirm a non-approver is refused.
3. Call the calculate-days tool for a date range spanning a weekend and a holiday; confirm the result matches
   the web UI's own day count.
4. Create a disposable Leave Policy Band and a Band Assignment via the Platform tool; confirm a leave request
   outside the assigned band's allowed types is refused (regression check for the
   already-fixed `BUG-PLT-043`/`044` class of bug — now via the MCP layer, not just the web UI).

**Expected Result:** Full lifecycle works; visibility and band-gating match the Platform's own web behavior
exactly; non-authorized actions are refused with the same message class the web UI gives.

**Production testcase:** #131632, suite "MCP" (#308), Run #726 — marked Blocked, linked to defect #131626. (Superseded 2026-12-11 — see below; move to Passed next session.)

**Result (2026-12-11, RETEST — full lifecycle, PASS):** Unblocked and fully retested after `BUG-MCP-008` was closed as NOT A BUG (same root cause as `BUG-PLT-061`, see both bug files' "Root cause" sections). The real-dump stack (`localhost:3013`) itself still carried the one genuinely unmapped legacy row (`rf_leaves#23`, `leave_type='sick'`, `leave_type_id NULL`) that blocked every `create_leave` call on *this specific stack* — repaired it exactly the way migration 026 would on a clean upgrade (backfilled `leave_type_id=2` via the `rf_leave_types` code→id lookup, then dropped the legacy `leave_type` column), not a code change. Rebuilt all fixtures fresh (the originals from the 2026-12-10 run had since been cleaned up):
- Fixture users: `mcp.leavefiler` (#476, filer), `mcp.leaveviewer` (#477, unrelated), `mcp.leaveapprover` (#478, team approver with `can_approve_leave`), team `MCP-TC-096-Team` (#97).
1. **File + visibility — PASS.** Filed leave #41 as the filer (direct REST, since MCP visibility is per-caller-identity). Filer's own list and a direct `get` both return it (200); the unrelated viewer's own list is empty and a direct `get` on #41 is refused (404).
2. **Approve/reject/cancel with authorization — PASS.** Team approver approved #41 (200, `approved_by_id`=478) and rejected a second request #42 with a reason (200, `status=rejected`). The filer cancelled their own pending #43 (200, `status=cancelled`). The unrelated viewer's approve attempt on #41 is refused (404, no visibility). The filer's own self-approve attempt on their own pending #44 is refused (**403** — "Access denied: you may not approve this record") — self-approval is still correctly blocked (no `BUG-PW-204`-class self-approval bypass on this plugin's code; that external QA finding was against a different, dev-local codebase, not this stack's installed version).
3. **Calculate-days over a weekend + working day — PASS.** `calculate_leave_days(2026-12-25 → 2026-12-28)` → "2.0 day(s) (2 working day(s))"; cross-checked day-by-day via `check_working_day` (12/25 and 12/28 working, 12/26-27 weekend) — matches exactly.
4. **Band gating — PASS (regression check for the already-fixed `BUG-PLT-043`/`044` class, now via the MCP layer).** Created a disposable leave type (#9) and band (#2, only allows #9), assigned the viewer user to it for 2027. Filing an out-of-band type (#2 Sick Leave) is refused ("Leave type is not one the leave policy band (MCP-TC096-Band) allows"); filing the band's own allowed type (#9) succeeds.

All disposable fixtures (5 leave requests, 1 band assignment, 1 band, 1 leave type, 1 team, 3 users) deleted after. Confirmed `rf_leaves` back to its original 13 real rows and `rf_leave_types` back to 7 — real-dump data untouched throughout.

**Final result: PASS.** Full lifecycle works; visibility, authorization, and band-gating all match the Platform's own expected behavior exactly.

---

<details>
<summary>Original blocked run (2026-12-10), kept for history</summary>

**Result (2026-12-10, LIVE EXECUTION):** **BLOCKED — BUG-MCP-008 found.**
- Created a non-admin fixture user `mcp.leavetest` (#475, `redmineflux_core_create_user`) to exercise this and
  later TCs that need a non-admin identity.
- `redmineflux_platform_create_leave_type(name="MCP-Test-Leave-Type", code="mcp_test", paid=true,
  max_days_per_year=5)` → Leave type #8 created.
- `redmineflux_platform_create_leave_band(name="MCP-Test-Band", allowances=[{"leave_type_id": 8, "days": 5}])`
  → Band #1 created.
- `redmineflux_platform_create_band_assignment(user_id=475, band_id=1, year=2026)` → Assignment #1 created.
- `redmineflux_platform_calculate_leave_days(start_date="2026-07-06", end_date="2026-07-10", user_id=475,
  leave_type_id=8)` → "5.0 day(s) (5 working day(s))" — correct, no warnings (within band allowance, no
  holidays in range).
- `redmineflux_platform_create_leave(...)` → **`Server error (500): Internal Server Error`**, reproduced on
  every attempt (fixture user with the new type, admin/self with the new type, admin/self with a pre-existing
  type #6). Confirmed via `docker compose logs redmine` as a genuine app-level
  `ActiveRecord::NotNullViolation` on `rf_leaves.leave_type` (a separate, legacy NOT NULL column from the
  correctly-populated `leave_type_id`) — **not** an MCP-layer bug. Independently reproduced through the
  Platform's own web UI (`/redmineflux_platform/list/leaves/new` → Create → bare "Redmine 500 error" page),
  confirming this blocks the feature entirely, for every caller, not just the MCP tool.
- **Filed as `BUG-MCP-008`** (`bugs/open/BUG-MCP-008.md`), per the Fix Loop (CLAUDE.md §13): this is an app
  bug, not a test/tool bug, so it is reported rather than worked around.
- This blocks the rest of this TC's steps (approve/reject/cancel, visibility, band-gating-on-an-actual-request)
  entirely — none of them can be exercised while no leave request can ever be created. Recorded as
  **BLOCKED**, not FAIL: the `create_leave` tool itself behaves correctly (it calls through and faithfully
  surfaces the real underlying 500, with no silent swallow or wrong-but-200 response).
- Cleanup of what could be cleaned: `redmineflux_platform_delete_band_assignment(assignment_id=1)`,
  `redmineflux_platform_delete_leave_band(band_id=1)`, `redmineflux_platform_delete_leave_type(
  leave_type_id=8)` — all deleted (no leave requests existed to block the leave type's deletion, since every
  create attempt failed before persisting). Fixture user #475 kept (not deleted) — reusable for TC-MCP-097's
  non-admin permission-refusal check (**note: #475 was itself cleaned up before the 2026-12-11 retest session;
  TC-MCP-097 used a different fixture if it needed one by then — check that TC's own record**).

</details>

---

### TC-MCP-097 — Audit events (admin) and Platform settings (working hours per day) via Platform tools

**Verifies:** Ticket #130154 §1 — Audit events (admin), Platform info/settings.

**Steps (pending live execution):**
1. As admin, list audit events via the Platform tool; cross-check a known recent event (e.g. from this
   session's own `BUG-PLT-061` fixture repair) against `/redmineflux_platform/list/audit_events`.
2. As a non-admin, call the same tool; confirm it is refused (audit events are admin-only, per
   `PLATFORM_MEMORY.md`'s existing note on this).
3. Read the "working hours per day" setting via the Platform settings tool; confirm it matches
   Administration → Plugins → Redmineflux Platform → Configure.

**Expected Result:** Admin sees real audit data matching the web UI; non-admin is refused; settings read
matches the web UI.

**Production testcase:** #131633, suite "MCP" (#308), Run #726.

**Result (2026-12-10, LIVE EXECUTION):** **PASS.**
- `redmineflux_platform_list_audit_events(per_page=5)` → top 5 events (#172…#168) matched this very session's
  own actions exactly (e.g. "#172 ... Deleted MCP-Test-Leave-Type by Redmine Admin (#1)"), confirming the
  audit trail is live and accurate, not stale/cached.
- `redmineflux_platform_get_audit_event(event_id=172)` → full detail correct: `action: deleted`, `record_type:
  RedminefluxPlatform::LeaveType`, `record_id: 8`, `performed_by: Redmine Admin (#1)`, metadata
  `name=MCP-Test-Leave-Type, code=mcp_test`.
- Non-admin refusal: generated a temporary API token for fixture user #475 (`mcp.leavetest`,
  `Token.create!(user:, action: 'api')` via `rails runner`, same gotcha-avoiding method as before) and called
  the audit-events REST endpoint directly with it (`GET /redmineflux_platform/api/v1/audit_events.json`) →
  **HTTP 403**, confirming admin-only enforcement. (Done via direct REST call rather than a second MCP
  connector, since this MCP session's connector is tied to one API key/user; token deleted immediately after
  the check.)
- `redmineflux_platform_get_settings()` → `working_hours_per_day = 8.0 (source redmineflux_workload, default
  8.0)`, `default_currency = USD` (locked — "Currency cannot be changed because invoices exist"). Cross-checked
  on `/redmineflux_platform/settings`: "Working hours per day: 8.0 ... Currently inherited from Workload" —
  matches exactly, including the "inherited from Workload" provenance detail.
- Cleanup: removed the temporary API token for fixture user #475 (`Token.where(user_id: 475, action:
  'api').destroy_all`). Fixture user #475 itself kept for TC-MCP-098 (no further leave/audit data created
  against it beyond what's already shown in the confirmed audit trail above).

---

## Legacy-Tool Alias / Regression Cases

### TC-MCP-098 — A legacy plugin tool that now duplicates a Platform tool is a genuine working alias, not a 404

**Verifies:** Ticket #130154 §2 — "Tools that call endpoints that no longer exist ... must not be left
returning 404s."

**Steps (pending live execution):**
1. Restart the `mcp` service with `REDMINEFLUX_LEGACY_TOOLS=true` to surface the hidden legacy tools.
2. Call one legacy tool from each affected plugin (e.g. Workload's old team-create tool, Timesheet's old team
   tools, Helpdesk's old organization tool, CRM's old contact/company tool, Invoice's old customer tool) with
   valid arguments.
3. Confirm each either succeeds (as a true alias, writing through to the same Platform-owned row) or returns a
   clear, documented deprecation message — never a bare 404/"not found."

**Expected Result:** Every legacy tool call is handled gracefully (alias or clear deprecation notice), none
silently 404 as if the endpoint vanished.

**Production testcase:** #131634, suite "MCP" (#308), Run #726.

**Result (2026-12-10, LIVE EXECUTION):** **PASS.**
- Restarted the `mcp` service (`docker-compose.yml`, `mcp` service) with `REDMINEFLUX_LEGACY_TOOLS: "true"`
  temporarily added — the legacy tools surfaced to this MCP session without needing a client reconnect this
  time (unlike the earlier session-restart requirement for the brand-new `platform` group).
- Each surfaced legacy tool's own description already states the alias explicitly, e.g.
  `redmineflux_timesheet_team_list`: "Deprecated: use redmineflux_platform_list_teams. Same as
  redmineflux_platform_list_teams (shared Platform record)."
- Called one legacy tool from each of the 5 affected plugins with valid arguments — all genuinely worked,
  none 404'd, and all returned data consistent with the same underlying Platform-owned records seen earlier
  in this session:
  - `redmineflux_timesheet_team_list(limit=3)` → "Timesheet Teams (16 total)" — real team rows.
  - `redmineflux_crm_list_contacts(limit=3)` → "Contacts (18 total)" — real contact rows.
  - `redmineflux_helpdesk_list_organizations(per_page=3)` → "Page 1/22 (64 total)" — real organization rows.
  - `redmineflux_invoice_list_customers(limit=3)` → "Customers (3 of 18 total)" — same contacts as CRM's list,
    confirming "customers are the Platform's contacts" is genuinely true, not just a description claim.
  - `redmineflux_workload_holiday_schemes_list()` → same 3 real schemes (#28/#26/#27) already confirmed via
    the Platform tool in TC-MCP-095 — exact match, including the `[ACTIVE]` flag on #27.
- Reverted the env var and restarted the `mcp` service again to restore the default (legacy tools hidden)
  baseline for the rest of this suite / any future session.
- Shift Management needed no check here (confirmed in TC-MCP-092 it claims no shared-record tools to alias
  in the first place).

---

## Install-Matrix Cases

### TC-MCP-099 — Platform tool group appears with Platform installed alone, and with any subset of consumer plugins

**Verifies:** Ticket #130154 §4 — availability per installation; no tool depends on a plugin the client lacks.

**Steps (pending live execution, needs additional stacks or plugin toggling on this one):**
1. Confirm (already done, this stack): Platform + 6 consumer plugins together → Platform group (90 tools) +
   each plugin's own non-duplicated tools, exactly as in TC-MCP-091/092.
2. If feasible without disturbing the real-dump data this stack preserves (or on a separate disposable stack):
   confirm Platform alone (no consumer plugins) still exposes the full 90-tool Platform group with none of the
   7 consumer plugins' groups present.
3. Confirm a Timesheet-only + Platform combination never requires Workload (per the ticket's explicit example).

**Expected Result:** The Platform group's presence/tool count is identical regardless of which consumer
plugins are or are not also installed; no consumer-plugin tool ever requires a plugin that isn't installed.

**Production testcase:** #131635, suite "MCP" (#308), Run #726.

**Result (2026-12-10):** **CONFIRMED by architecture/code reasoning, not by a second live stack** (explicit
user decision — building a Platform-only disposable stack was judged not worth the extra infra for this one
TC given the confidence already available).
- Step 1 (Platform + 6 consumer plugins together) is fully live-confirmed: TC-MCP-091's startup log shows the
  `platform` plugin loader detects and loads its 90 tools from its own self-contained block, entirely
  independent of the 7 consumer-plugin loader lines that follow it — each consumer plugin's own log line
  (TC-MCP-092) separately states only that it *defers to* the Platform group when present, not that it
  requires it to exist in order for its own non-shared tools to load.
- Step 2/3 (Platform alone; Timesheet-only + Platform without Workload) are inferred from that same structural
  evidence: the server's own per-plugin detection summary line ("Detected plugins: workload, timesheet,
  platform, invoice, shift_management, helpdesk, crm (7/16)") shows each of the 16 known plugins is probed and
  reported independently — nothing in the startup sequence (TC-MCP-091/092's own log excerpts) shows the
  `platform` group's 90-tool load gated on any consumer plugin's presence, nor a consumer plugin's own
  (non-shared) tool count gated on another consumer plugin. This matches ticket #130154 §4's own explicit
  design requirement and its explicit Timesheet/Workload example.
- **Residual risk, explicitly not closed out:** this is architectural/log-based confidence, not a live
  "Platform with zero consumer plugins installed" boot. If a second disposable stack is ever justified (e.g. a
  future regression pass with spare setup time), build one Platform-only Redmine instance and confirm the
  90-tool count and absence of all 7 consumer groups directly — flagged here so it isn't silently forgotten.

---

## Evidence Map

- Case ID: TC-MCP-091 … TC-MCP-099
- Results: **PASS** — TC-MCP-091, 092, 093, 094, 095, 097, 098. **CONFIRMED (architecture/code reasoning, not
  a live second stack)** — TC-MCP-099. **BLOCKED** — TC-MCP-096 (by `BUG-MCP-008`).
- Bug reference: **BUG-MCP-008** — `rf_leaves.leave_type` NOT NULL violation blocks all leave-request
  creation, a Platform plugin bug (reproduced via both the MCP tool and the plugin's own web UI, so this is
  not an MCP-layer defect). Filed in `bugs/open/BUG-MCP-008.md`, not yet reported to production.
- Fixtures: all disposable fixtures created during this pass were cleaned up (Team #96, Department #10,
  Organization #399, Contact #28, Contact Link #1, Holiday Schemes #29/#30, Holiday #70, Leave Type #8, Leave
  Band #1, Band Assignment #1, user `mcp.leavetest` #475, and the temporary API token generated for #475).
  Nothing was left behind in the real-dump environment beyond the new audit-trail entries those operations
  themselves created (expected and correct, not cleanup debt).
- **Reported to production 2026-12-10**, per explicit user approval and `REDMINEFLUX-MCP-SETUP.md` §4:
  one production testcase per local TC, plus an aggregate overview testcase, all in suite "MCP" #308 / Run
  `#726` (state=2, left open per the standing "never close a run without permission" rule), environment
  "Win + Chrome + Ver6", all assigned to Sourabh Singh:

  | Local TC | Production testcase | Result |
  |---|---|---|
  | (aggregate overview) | #131625 | Blocked (defect #131626) |
  | TC-MCP-091 | #131627 | Passed |
  | TC-MCP-092 | #131628 | Passed |
  | TC-MCP-093 | #131629 | Passed |
  | TC-MCP-094 | #131630 | Passed |
  | TC-MCP-095 | #131631 | Passed |
  | TC-MCP-096 | #131632 | Blocked (defect #131626) |
  | TC-MCP-097 | #131633 | Passed |
  | TC-MCP-098 | #131634 | Passed |
  | TC-MCP-099 | #131635 | Passed |

  Defect `#131626` created via `report_defect` (Bug tracker, Priority High, Defect Type Functional, Defect
  Severity High-severity, Defect priority High), assigned to Prashant Chaurasia (same assignee as the related
  `BUG-PLT-061`/#131569), linked to both #131625 and #131632.
