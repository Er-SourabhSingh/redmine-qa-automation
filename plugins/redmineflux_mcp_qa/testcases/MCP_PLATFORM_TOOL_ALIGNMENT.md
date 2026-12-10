# Test Suite — MCP Server: Redmineflux Platform Tool Alignment (production #130154)

> **Status: IN PROGRESS — drafted 2026-12-10, execution blocked pending MCP connector availability (see note below).**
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
> **EXECUTION BLOCKER (2026-12-10):** the `redmineflux-platform-local` connector was added to `.mcp.json`
> mid-session; its tools (`mcp__redmineflux-platform-local__*`) are not available to this session until the
> Claude Code client reconnects/restarts. The TCs below are drafted and ready; TC-MCP-091 (tool-group discovery)
> is already confirmed from the server's own startup log captured during setup — everything else in this suite
> is pending execution once the connector's tools are loaded.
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

**Result:** NOT YET EXECUTED — pending `redmineflux-platform-local` connector availability.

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

**Result:** NOT YET EXECUTED — pending `redmineflux-platform-local` connector availability.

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

**Result:** NOT YET EXECUTED — pending `redmineflux-platform-local` connector availability.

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

**Result:** NOT YET EXECUTED — pending `redmineflux-platform-local` connector availability.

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

**Result:** NOT YET EXECUTED — pending `redmineflux-platform-local` connector availability.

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

**Result:** NOT YET EXECUTED — pending `redmineflux-platform-local` connector availability.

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

**Result:** NOT YET EXECUTED — pending `redmineflux-platform-local` connector availability. Step 2/3 may need
a second, lighter disposable stack (Platform-only, no consumer plugins) rather than risking this stack's real
migrated data — to be decided once step 1's live confirmation (beyond the startup-log evidence already in
TC-MCP-091) is complete.

---

## Evidence Map

- Case ID: TC-MCP-091 … TC-MCP-099
- Bug reference: none yet — no defects found so far; all CONFIRMED results are discovery-level (startup log),
  not yet from live tool calls.
