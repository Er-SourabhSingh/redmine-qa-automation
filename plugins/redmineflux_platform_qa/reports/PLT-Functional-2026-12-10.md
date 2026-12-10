# Redmineflux Platform — Functional Testing Report — 2026-12-10

> One report per testing type, per day it was performed on this plugin — see CLAUDE.md §7.

## Test Case Execution

| TC ID | Result |
|-------|--------|
| TC-PLT-360 | Pass |
| TC-PLT-361 | Pass |
| TC-PLT-362 | Pass |
| TC-PLT-363 | Fail |
| TC-PLT-364 | Pass |
| TC-PLT-365 | Pass |
| TC-PLT-366 | Pass |
| TC-PLT-367 | Pass |

**Summary:** Total executed — 8 (7 Pass / 1 Fail / 0 Blocked / 0 Skipped)

All 8 test cases are new this session, added to `testcases/PLATFORM_DATA_MIGRATION_INTEGRITY.md` under
"Real Production Dump Upgrade Path (ticket #130153, second wave)". Results were sourced from direct DB
queries (`rails runner`/SQL) against a dedicated isolated Docker stack restored from a real production
`pg_dump`, cross-checked with live Playwright UI spot-checks — not from this repo's standard `npx playwright
test` automation suite (see "Automation coverage" note below; CLAUDE.md §13 allows Claude+MCP/manual
verification for this kind of one-off migration-integrity investigation, distinct from routine spec-driven
execution).

## Bugs / Defects Found

| Bug ID | Title | Severity | Status | Production Redmine Issue ID |
|--------|-------|----------|--------|------------------------------|
| BUG-PLT-061 | Shift Management legacy leave-application merge crashes on upgrade — migration 027's INSERT into `rf_leaves` never populates the NOT NULL `leave_type` column, so the entire migration rolls back and legacy leave history is stranded, unmerged | High | Open | #131569 |

Caught by TC-PLT-363. Root-caused via a direct migration rollback (`VERSION=26`) and forward re-run against
the live real-dump data, confirmed by a real `PG::NotNullViolation`; the local test DB was repaired (NOT NULL
constraint temporarily dropped, migration re-run, `leave_type` backfilled from `rf_leave_types`, constraint
restored) purely to unblock further testing — the underlying plugin defect itself is untouched, left open for
the dev team.

## Notes / Findings

- Redmine Version: 6
- Environment: `redmine v6 - platform` — dedicated, isolated Docker stack (`localhost:3013`) restored from a
  real production `pg_dump`, separate from the fixture-based `redmine-docker-6-platform` environment used for
  the rest of this plugin's cycle.
- Test Date: 2026-12-10
- 6 of the 7 PASS results re-verify or newly confirm consolidation claims from ticket #130153 against real
  legacy data (not fixtures): Organization dedup, Team leadership consolidation, Helpdesk holiday merge,
  Contact consolidation, Timesheet audit-log merge, Shift Management's own data carryover, and Holiday
  cross-scheme de-duplication. Two apparent false-positive findings (a "possible duplicate organization" and a
  same-date holiday across two schemes) were investigated and correctly ruled out as pre-existing `demo_seed`
  data from 2026-09-03, not migration defects — see `PLATFORM_MEMORY.md` for the full writeup and the
  reusable diagnostic technique used to root-cause `BUG-PLT-061` itself.
- Automation coverage: no `automation/tests/*.spec.ts` exists yet for TC-PLT-360–367 — these are DB/migration
  -level checks (constraint/FK/row-count verification plus a Playwright spot-check of the resulting UI state),
  not routine browser-driven flows, so they do not map cleanly onto this repo's standard Playwright
  automation-first pattern. Flagged as an open item for a future session in `PLATFORM_HANDOFF.md` rather than
  silently left uncovered.
