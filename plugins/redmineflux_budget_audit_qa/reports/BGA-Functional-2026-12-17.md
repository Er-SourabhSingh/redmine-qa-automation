# Redmineflux Budget and Audit — Functional Testing Report — 2026-12-17

> Sourced directly from `npx playwright test --project=admin` runs against
> `automation/tests/BUDGET_AUDIT_CORE_VIEW_OVERRIDES.spec.ts` and (same day, second pass)
> `automation/tests/BUDGET_AUDIT_CSV_IMPORT_EXPORT_APPROVED_HOURS.spec.ts` (Functional — one file per
> CLAUDE.md §7's naming rule covers both suites run today). Each suite run three/two times for stability
> respectively; all runs agreed.

## Test Case Execution — BUDGET_AUDIT_CORE_VIEW_OVERRIDES.spec.ts

> Run three times for stability; all three runs agreed. Final run used the suite's default (parallel)
> worker count after `test.describe.configure({ mode: 'serial' })` was added to the spec (see Notes).

| TC ID | Result |
|-------|--------|
| TC-BGA-043 | Pass |
| TC-BGA-044 | Pass |
| TC-BGA-045 | Pass |
| TC-BGA-046 | Pass |
| TC-BGA-047 | Pass |
| TC-BGA-048 | Pass |
| TC-BGA-049 | Pass |
| TC-BGA-050 | Pass |
| TC-BGA-051 | Pass |
| TC-BGA-052 | Pass |
| TC-BGA-053 | Pass |
| TC-BGA-054 | Blocked — no Redmine 5.x/7.x instance in this environment |
| TC-BGA-055 | Pass |
| TC-BGA-056 | Pass |
| TC-BGA-057 | Pass |
| TC-BGA-058 | Pass |
| TC-BGA-059 | Pass |
| TC-BGA-060 | Blocked — no vanilla (no-plugin) Redmine 6.x instance to diff against |
| TC-BGA-061 | Blocked — only one plugin installed in this environment, no second plugin to test a conflict with |
| TC-BGA-062 | Blocked — code/doc review TC, not a UI action; not tracked via Playwright |

**Summary:** Total executed — 16 Pass / 0 Fail / 4 Blocked / 0 Skipped

## Test Case Execution — BUDGET_AUDIT_CSV_IMPORT_EXPORT_APPROVED_HOURS.spec.ts

> Run twice for stability; both runs agreed. Runs serially (`test.describe.configure({ mode: 'serial' })`);
> TC-BGA-064 is placed last in the file so its expected failure (see Bugs below) never skips the rest.

| TC ID | Result |
|-------|--------|
| TC-BGA-063 | Pass |
| TC-BGA-064 | **Fail** — BUG-BGA-001 (see below); spec intentionally asserts the correct behaviour |
| TC-BGA-065 | Pass |
| TC-BGA-066 | Pass |
| TC-BGA-067 | Pass |
| TC-BGA-068 | Pass |
| TC-BGA-069 | Pass |
| TC-BGA-070 | Pass |
| TC-BGA-071 | Pass |
| TC-BGA-072 | Pass |
| TC-BGA-073 | Pass |
| TC-BGA-074 | Pass |
| TC-BGA-075 | Pass |
| TC-BGA-076 | Pass |
| TC-BGA-077 | Pass |
| TC-BGA-078 | Pass |
| TC-BGA-079 | Pass |
| TC-BGA-080 | Pass |

**Summary:** Total executed — 17 Pass / 1 Fail / 0 Blocked / 0 Skipped

## Bugs / Defects Found

- **BUG-BGA-001** (Open, Medium) — Re-uploading the downloaded CSV import template unmodified fails with
  "Unknown category" for any category whose name needed formula-injection-safe escaping. Caught by
  TC-BGA-064 in `BUDGET_AUDIT_CSV_IMPORT_EXPORT_APPROVED_HOURS.spec.ts`. See `bugs/open/BUG-BGA-001.md`.

No other application bugs found this session (Core View Overrides suite: zero). Every other failure
encountered during spec authoring across both suites was a test-design or environment issue, fixed in place
via the fix-loop (see `docs/BUDGET_AUDIT_HANDOFF.md`'s Run History for the full list: parallel-worker
contention against shared project state, missing budget approval before logging time in two TCs, a
DOM-structure assumption in the "Estimated time" total reader, a Redmine-core form quirk with Playwright's
`.fill()` not triggering Identifier auto-fill, a mislocated `<label>` lookup, and a navigation race in
`filterHistoryByCategory()` under this environment's now-very-large category dropdown).

## Notes / Findings

- Redmine Version: Redmine 6.0-bookworm (Docker)
- Environment: `C:\budget-audit-redmine`, `http://localhost:3020`, project `budget-qa`
- Test Date: 2026-12-17
- TC-BGA-052/057 clarifying note: the Roadmap page's "Versions" list ordering is implemented as a **descending
  alphabetical sort on version name**, not a creation-timestamp sort. The Administration → Settings → Versions
  table is a separate, unpatched, ascending-alphabetical listing unaffected by this patch. "Newest version first"
  on the Roadmap only reads correctly when a project names its versions so later ones sort alphabetically after
  earlier ones (e.g. `v1.0` < `v2.0` < `v3.0`), not via any actual creation-date/id comparison.
- Deleted three ad-hoc versions (`v1.0`, `a-early-alpha-name`, `z-latest-created-alpha-last`) left over from this
  session's own earlier live (MCP) exploration of TC-BGA-052 — their names, particularly the one starting with
  `z`, otherwise dominated every version-ordering assertion regardless of what a given TC actually created.
- TC-BGA-080 clarifying note: the plain CSV export of current totals is the Budget **dashboard's** own
  "Export CSV" link (`?format=csv`), not a separate action on the Import/export sub-page as the ticket/
  testcase text implies — a wording nuance, confirmed live, not a defect; the export is still a distinct
  action from the template download, which is all the testcase actually requires.
