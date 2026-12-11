# MCP Tool Duplicate Audit — Ticket #130154

> Scope: ticket #130154 ("Redmineflux MCP Server: align all tools with the Redmineflux Platform") acceptance
> criterion "No duplicate shared-record tools remain in plugin groups (or they are documented aliases of the
> Platform tools)." This suite inventories every plugin's tool group for shared-record operations (teams,
> members, departments, organizations, contacts, contact links, holiday schemes, holidays, leave types, leave
> bands, band assignments, leave requests) and confirms each one is either removed, or kept as a documented
> thin alias/view that calls the Platform tool. It complements `MCP_PLATFORM_TOOL_ALIGNMENT.md` (TC-MCP-091–
> 099), which tested the Platform tool group's behavior and the `REDMINEFLUX_LEGACY_TOOLS` flag directly —
> this suite is the tool-by-tool duplicate inventory the ticket's acceptance criteria call for separately.
>
> **Important environment caveat, confirmed during this audit**: the connector that actually runs the dev's
> `feature/platform-tools` branch is the **local** MCP server (`redmineflux-platform-local`, backing the
> real-dump `redmine v6 - platform` stack, `localhost:3013`) — this is where `redmineflux_platform_*` tools
> and the duplicate-elimination/aliasing live, matching the dev's own journal on #130154. The **production**
> MCP connector (`redmineflux`, against `flux.zehntech.com`) is still on the old, pre-this-feature tool set:
> directly confirmed this session — `mcp__redmineflux__redmineflux_workload_holiday_create`,
> `_leave_action`, `_member_add/update/remove`, `_create_team_or_skill` etc. are all still live there with
> none of the Platform-forwarding docstrings seen on the local connector. **This audit covers the local
> dev build only**, since that is where ticket #130154's actual implementation lives (status: In QA, 95%,
> not yet merged/released per the dev's own journal — "Remaining: Review, then commit and push"). The
> production connector's old tool set is expected to still show duplicates until that branch ships; it is
> not itself a new finding, just the current state of an unreleased branch.

## Method

For each plugin's tool group, searched the local dev connector's tool list for every shared-record keyword
(team, member, department, organization, contact, holiday, leave, band) and read each matching tool's
docstring, checking for one of three outcomes:

1. **Gone entirely** — the old duplicate tool no longer exists (verified via a direct name lookup).
2. **Thin alias/view** — the tool still exists but its docstring explicitly says it forwards to, or is a
   read-only view alongside, the matching `redmineflux_platform_*` tool (e.g. "For a team use
   redmineflux_platform_get_team", "resource_type=\"team\" still works and does the same as
   redmineflux_platform_create_team").
3. **Genuinely own work** — the tool covers something that is not a Platform shared record at all (e.g.
   Shift Management's Leave Balances, Workload's Skills, Timesheet's Approval Schema, Invoice's Team Rates,
   Helpdesk's own login-account Customer) — correctly left alone, not a violation.

Any tool found that still performs full shared-record CRUD with no Platform forwarding and no "own work"
justification would be outcome 4, a genuine finding — **none were found.**

## Test case IDs

Continuing the `TC-MCP-` sequence — max before this suite: TC-MCP-099.

| # | Plugin tool group | TC ID | Result |
|---|--------------------|-------|--------|
| 1 | Platform (baseline) | TC-MCP-100 | PASS |
| 2 | CRM | TC-MCP-101 | PASS |
| 3 | Helpdesk | TC-MCP-102 | PASS |
| 4 | Invoice | TC-MCP-103 | PASS |
| 5 | Shift Management | TC-MCP-104 | PASS |
| 6 | Timesheet | TC-MCP-105 | PASS |
| 7 | Workload | TC-MCP-106 | PASS |

---

### TC-MCP-100 — Platform tool group (baseline)

**Result (2026-12-11, PASS):** The `redmineflux_platform_*` group covers every shared-record operation named
in the ticket's §1 (teams/members/departments, organizations/contacts/contact links, holiday schemes/
holidays/working-day check, leave types/bands/band assignments, leave requests file/list/show/approve/
reject/cancel/calculate days, audit events, settings). Confirmed present and already exercised live in
`MCP_PLATFORM_TOOL_ALIGNMENT.md` (TC-MCP-091–099, all PASS, closed `BUG-MCP-008`).

### TC-MCP-101 — CRM: no duplicate contact/company tools remain

**Result (2026-12-11, PASS):** No standalone `crm_create_contact`/`crm_update_contact`/`crm_create_company`
tool exists — contact/organization creation and editing go only through `redmineflux_platform_create_contact`
/`update_contact`/`create_organization` etc. The three CRM tools that still operate on contact/company
records (`redmineflux_crm_delete`, `redmineflux_crm_export`, `redmineflux_crm_import`) are explicit multi-
entity dispatchers whose docstrings state plainly: "For a contact or company use
redmineflux_platform_delete_contact / redmineflux_platform_delete_organization... entity_type
\"contact\"/\"company\" here does the same" — and their implementation literally calls the Platform's REST
endpoints (`DELETE /redmineflux_platform/api/v1/contacts|organizations/{id}`, etc.) for those two branches,
only staying on CRM's own API for `deal`/`lead`. This is a documented alias, not a duplicate. CRM's own
genuinely-own tools (deals, leads, activities, pipeline) are correctly untouched.

### TC-MCP-102 — Helpdesk: organization/holiday tools removed or aliased; Customer correctly not flagged

**Result (2026-12-11, PASS):** No `helpdesk_create_organization`/`update_organization`/`create_holiday`/
`update_holiday` tool exists. The one remaining organization-related tool,
`redmineflux_helpdesk_get_organization`, is an explicit thin view: "Helpdesk view of an organization: the
record plus Helpdesk's overview (projects, customers, open tickets, prepaid hours). For the organization
record alone use redmineflux_platform_get_organization." — a legitimate plugin-owned extension (matches the
already-tested Prepaid Support Hours feature), not a duplicate. Helpdesk's **Customer** tools
(`create_customer`/`get_customer`/`update_customer`) are correctly **not** flagged: a Helpdesk Customer is a
distinct, Helpdesk-owned concept (a portal login account that opens tickets), not the Platform's shared
Contact — confirmed by `create_customer`'s own docstring explicitly distinguishing the two: "To record a
person at a customer company (a contact) use redmineflux_platform_create_contact instead." Project-customer
association tools (`add_project_customer`, `update_project_customer`, `remove_project_customer`,
`get_project_customer`) are Helpdesk's own project-scoping feature on top of that distinct Customer model,
also correctly out of scope.

### TC-MCP-103 — Invoice: former customer tools confirmed fully removed, not left as dead stubs

**Result (2026-12-11, PASS):** The ticket's own "before" state names Invoice's customer tools as one of the
known problems ("Invoice's customer tools returned 403 for everyone"). Confirmed via a direct tool-name
lookup that `redmineflux_invoice_list_customers` **no longer exists at all** on the local dev connector (a
tool present on the `redmineflux-local` connector used earlier this session, now gone here) — it was removed
outright, not left behind returning a 404/403. Invoice's remaining tools (`create_invoice`, `generate_
invoice`, `dashboard`, team rates, payments, templates) are all genuinely Invoice's own work and correctly
untouched; a billing contact is now reached via the Platform's own Contact tools instead, per the ticket's
design.

### TC-MCP-104 — Shift Management: no team/department/holiday/leave-type/band CRUD tools remain

**Result (2026-12-11, PASS):** Searching the Shift Management tool group for every shared-record keyword
(team, department, holiday, leave type, band) surfaces only its own **Leave Balances** tools
(`create_leave_balances`, `get_leave_balance`, `list_leave_balances`, `update_leave_balance`,
`delete_leave_balance`) — a genuinely distinct feature (days-available bookkeeping per user/year), explicitly
cross-referenced in its own docstring: "For leave requests (who asked for or is on leave) use
redmineflux_platform_list_leaves / redmineflux_platform_leaves_away." No standalone Shift Management team,
department, holiday, leave-type, or band CRUD tool exists anywhere — all of that now lives solely under
`redmineflux_platform_*`, exactly matching the ticket's §2 instruction for this plugin.

### TC-MCP-105 — Timesheet: team create/update/delete tools (ticket's named 404 bug) confirmed removed

**Result (2026-12-11, PASS):** The ticket's own "before" state names this exact defect: "Timesheet's team
create, update and delete tools returned 404." Confirmed no such tools exist on the local dev connector at
all. The only team-related Timesheet tools remaining are `timesheet_team_show` (an explicit thin view: "For
the team record alone use redmineflux_platform_get_team; to list teams use redmineflux_platform_list_teams
... Show a team with its members (from the Platform) and the Timesheet approval schema assigned to it (from
Timesheet)") and `schema_assign_team`/`schema_unassign_team` (Timesheet's own Approval Schema feature, not
Team CRUD). The previously-404ing create/update/delete tools are gone entirely, not left as dead stubs —
satisfying the ticket's explicit instruction that removed tools "must not be left returning 404s."

### TC-MCP-106 — Workload: team/holiday/leave CRUD tools removed or aliased with explicit docstrings

**Result (2026-12-11, PASS):** Every Workload tool touching Teams, Holidays, or Leave carries an explicit
docstring naming its replacement or confirming it is an alias:
- `create_team_or_skill`/`delete_team_or_skill`/`update_team_or_skill` (`resource_type="team"`): "For a team
  use redmineflux_platform_create_team... resource_type=\"team\" still works and does the same as
  redmineflux_platform_create_team" — same pattern for delete/update. Only `resource_type="skill"` is
  genuinely Workload's own.
- `team_data`/`team_skills`/`search_members`: explicit "Workload view of a team: members plus the team's
  workloads and your Workload role. For the team record alone use redmineflux_platform_get_team" — a
  legitimate read-only Workload-specific view (workloads + role), not a duplicate of Team CRUD.
- Holiday scheme/holiday create/update/delete/activate/clone tools found under the production (`redmineflux`)
  connector are the **old, pre-fix tool set** — confirmed absent from the local dev connector's equivalent
  search, which shows only `redmineflux_platform_*` holiday tools plus Workload's own capacity/hours
  reporting (correctly out of scope — capacity is Workload's own derived data, not a shared record).
- Leave create/update/action/list/show tools similarly: the old `redmineflux_workload_leave_*` names are the
  production connector's pre-fix set; the local dev connector's equivalent leave operations are
  `redmineflux_platform_create_leave`/`decide_leave`/`calculate_leave_days`/`list_leaves`, with Workload
  keeping only `team_on_leave` (a Workload-specific "who's on leave on this team today" view, legitimately its
  own) and the capacity-reporting tools.

No un-aliased Workload shared-record CRUD tool remains on the local dev connector.

---

## Summary

All 6 installed consumer plugins (CRM, Helpdesk, Invoice, Shift Management, Timesheet, Workload) audited for
duplicate shared-record MCP tools against ticket #130154's acceptance criteria — **0 new bugs found**. Every
previously-duplicated tool is either fully removed (Timesheet's 404ing team CRUD, Invoice's 403ing customer
tools) or kept as an explicitly-documented thin alias/view that forwards to or reads from the matching
`redmineflux_platform_*` tool. Every tool left in a plugin's own group genuinely covers that plugin's own
work (deals/leads, Helpdesk's login-account Customer, Leave Balances, Approval Schema, Team Rates, Skills/
capacity), not a disguised shared-record duplicate. This satisfies ticket #130154's "No duplicate
shared-record tools remain in plugin groups (or they are documented aliases of the Platform tools)"
acceptance criterion, **on the local dev build** — the production MCP connector will show the same result
only once the `feature/platform-tools` branch is committed, reviewed, and released (per the dev's own
journal, still pending as of the ticket's last update).
