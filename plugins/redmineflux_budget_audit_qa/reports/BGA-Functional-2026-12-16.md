# Redmineflux Budget and Audit — Functional Testing Report — 2026-12-16

> First automated execution pass for this plugin — see CLAUDE.md §7/§13. Sourced directly from
> `npx playwright test --project=admin` runs against `automation/tests/BUDGET_AUDIT_APPROVED_HOURS_HISTORY.spec.ts`.

## Test Case Execution

| TC ID | Result |
|-------|--------|
| TC-BGA-001 | Pass |
| TC-BGA-002 | Pass |
| TC-BGA-003 | Blocked |
| TC-BGA-004 | Pass |
| TC-BGA-005 | Pass |
| TC-BGA-006 | Pass |
| TC-BGA-007 | Pass |
| TC-BGA-008 | Pass |
| TC-BGA-009 | Pass |
| TC-BGA-010 | Pass |

**Summary:** Total executed — 10. Pass 9 / Fail 0 / Blocked 1 / Skipped 0.

### TC-BGA-003 — Blocked, not Fail

"Filter is kept across pagination" could not be meaningfully exercised: the History table's page size was not
confirmed this session (a `?per_page=2` query param had no visible effect on the live table, and it has never
been observed showing pagination controls at the data volumes this suite seeds). Needs a dedicated bulk-data
fixture, once the real page size is known, to force a genuine second page. Tracked here as Blocked, not silently
passed or failed — see `automation/tests/BUDGET_AUDIT_APPROVED_HOURS_HISTORY.spec.ts`'s `test.skip` comment.

## Bugs / Defects Found

None. All failures hit during this run were test bugs in the newly-written spec, fixed in place (fix-loop, see
below) — no application behavior deviated from the test case's expected result.

### Fix-loop triage (test bugs, both resolved within 1 retry)

1. **`provision.setup.ts`** — the "New member" dialog's user checkbox and the project membership list render a
   user's **display name** ("Daisy Skye"), not their login ("daisy.skye") — unlike the admin Users list, which
   does use the login as its link text. The setup script used the login for all three lookups; fixed to use the
   display name for the member-add checkbox and membership-list checks specifically.
2. **TC-BGA-004** — the long-comment fixture string was 191 characters, one line short of the TC's own 200+
   character requirement. Fixed by extending the fixture string to 226 characters (within the field's 255-char
   limit).
3. **TC-BGA-010** — when a filtered category has zero history rows, the `<table>` element is not rendered at all
   (only a "No data to display" paragraph) — the original assertion queried `table tbody`, which doesn't exist
   in that state. Fixed to assert the table's absence and the empty-state text directly.

## Fix Verification / Retesting

N/A — not a Retest-type report.

## Regression Results

N/A — not a Regression-type report. This is the suite's first-ever automated run.

## Notes / Findings

- Redmine Version: Redmine 6.0-bookworm (Docker, `budget-audit-redmine6-redmine-custom:latest`)
- Environment: `C:\budget-audit-redmine`, `http://localhost:3020`, plugin `development`@`2437c94`
- Test Date: 2026-12-16
- Scaffolded the automation framework for this plugin: `provision.setup.ts` (idempotently creates the
  "No Budget Permissions" role and assigns seed user `daisy.skye` — from `QA_CREDENTIALS.md`'s shared pool, not
  an ad-hoc user — as a project member with it), `auth.setup.ts` (admin + no-perm sessions), and
  `tests/pages/BudgetAuditPage.ts` (page object for the Budget module's 6 screens).
- This is the first of 13 planned suites; the remaining 140 TCs across 12 suites are still queued for
  automation per `BUDGET_AUDIT_HANDOFF.md`'s Next Session Start Point.
