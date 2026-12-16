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

- **Fresh-install control group and duplicate-table-drop guard — left BLOCKED by explicit user decision**
  (`PLATFORM_INSTALLATION_AND_UPGRADE.md` TC-PLT-013/022). TC-PLT-013 (a genuinely separate clean Redmine instance
  as the fresh-install control group) relies on its own documented fallback instead — TC-PLT-014's schema check
  against the already-upgraded instance, PASS. TC-PLT-022 (deliberately inserting an "unaccounted-for" row into a
  duplicate table on a throwaway DB copy) relies on its own documented fallback — TC-PLT-021's clean,
  zero-unaccounted-row migration run as indirect evidence. Neither was judged worth the setup cost this cycle;
  revisit only if the user wants dedicated throwaway infrastructure built specifically for either.
  **(Updated 2026-12-16: TC-PLT-011/012, the hard-dependency boot-refusal cases this entry originally also
  covered, are no longer blocked — both were executed on the disposable `redmine-platform-fresh-test` stack. See
  their own Status in `PLATFORM_INSTALLATION_AND_UPGRADE.md` and `PLATFORM_MEMORY.md`'s entry on the intermittent
  crash TC-PLT-012 surfaced, which was not filed as a bug per explicit user decision since it would not reproduce
  on repeat trials.)**
- **Unified UI design-token adoption — a development gap, not a QA gap** (`PLATFORM_SHARED_RULES_AND_UI_UNIFICATION.md`
  TC-PLT-411–424, Traceability Matrix row 42, ticket #130153 Section 5). Shared `--rf-*` design tokens are fully
  adopted in CRM/Helpdesk/Invoice, explicitly partial in Shift Management (tracked by the dev team as `rsm-088`),
  and barely started in Timesheet (1/30 CSS files) and Workload (4/16 CSS files). This is self-documented,
  already-tracked development work (CSS token migration across consumer plugins), not something QA testing can
  close — recorded here 2026-12-15 per CLAUDE.md §2c rather than left as an open Traceability Matrix gap. Revisit
  once the dev team reports the token migration complete across all 6 consumer plugins.

## Redmine Version

6 (dedicated `redmine-docker-6-platform` container, `localhost:3013`)

## Environment

Local Docker — `C:\redmine-docker-6-platform` (docker-compose), plugin source bind-mounted from `C:\redmineflux palform\plugins`.

## Test Cycle
