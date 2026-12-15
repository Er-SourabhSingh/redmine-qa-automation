# Test Scope — Redmineflux Platform

## In Scope

- [x] Functional testing
- [x] Permission testing
- [ ] Workflow testing
- [ ] Negative testing
- [x] UI validation
- [ ] Multi-language testing
- [x] Security testing (mandatory — see `SENIOR_QA_STANDARDS.md` §28, `testcases/PLATFORM_SECURITY.md`)
- [x] Performance testing (mandatory — see `SENIOR_QA_STANDARDS.md` §29, `testcases/PLATFORM_PERFORMANCE.md`)
- [x] Code quality review (mandatory — see `SENIOR_QA_STANDARDS.md` §30 — folded into root-cause investigations, not a separate suite)

## Out of Scope

- **Shift Management Reports page: missing Department filter** (`PLATFORM_TEAM_CROSS_PLUGIN_FLOW.md` TC-PLT-297,
  Traceability Matrix row 36). Shift Management's own Knowledge Base documents a Department filter on its Reports
  page that does not actually exist in the UI — a documentation/KB mismatch in a *consumer* plugin
  (`redmineflux_shift_management`), not a Platform defect or a Platform-owned feature gap. Recorded here per
  CLAUDE.md §2c rather than left as an unaddressed Traceability Matrix gap, since fixing a different plugin's KB
  text is outside this plugin's own test scope.

## Redmine Version

6 (dedicated `redmine-docker-6-platform` container, `localhost:3013`)

## Environment

Local Docker — `C:\redmine-docker-6-platform` (docker-compose), plugin source bind-mounted from `C:\redmineflux palform\plugins`.

## Test Cycle
