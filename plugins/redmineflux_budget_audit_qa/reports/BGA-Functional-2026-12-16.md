# Redmineflux Budget and Audit — Functional Testing Report — 2026-12-16

> First two automated execution passes for this plugin — see CLAUDE.md §7/§13. Sourced directly from
> `npx playwright test --project=admin` runs against `automation/tests/BUDGET_AUDIT_APPROVED_HOURS_HISTORY.spec.ts`
> and `automation/tests/BUDGET_AUDIT_BUDGET_BY_PERIOD.spec.ts` (same day, both Functional — one file per
> CLAUDE.md §7's naming rule).

## Test Case Execution

| TC ID | Result |
|-------|--------|
| TC-BGA-001 | Pass |
| TC-BGA-002 | Pass |
| TC-BGA-003 | Pass |
| TC-BGA-004 | Pass |
| TC-BGA-005 | Pass |
| TC-BGA-006 | Pass |
| TC-BGA-007 | Pass |
| TC-BGA-008 | Pass |
| TC-BGA-009 | Pass |
| TC-BGA-010 | Pass |
| TC-BGA-011 | Pass |
| TC-BGA-012 | Pass |
| TC-BGA-013 | Skipped (not yet automated — needs time-entry fixtures) |
| TC-BGA-014 | Skipped (not yet automated — needs time-entry fixtures) |
| TC-BGA-015 | Pass |
| TC-BGA-016 | Pass |
| TC-BGA-017 | Pass |
| TC-BGA-018 | Pass |
| TC-BGA-019 | Pass |
| TC-BGA-020 | Pass |
| TC-BGA-021 | Skipped (not yet automated — needs alert-threshold interaction) |
| TC-BGA-022 | Pass |
| TC-BGA-023 | Skipped (not yet automated — no UI path to submit a malformed Period; the field is a closed dropdown, not free text) |
| TC-BGA-024 | Skipped (not yet automated — needs time-entry fixtures dated in the past) |
| TC-BGA-025 | Pass |
| TC-BGA-026 | Pass |

**Summary:** Total executed — 26. Pass 21 / Fail 0 / Blocked 0 / Skipped 5.

### TC-BGA-011–026 (Budget by Period) — 21/26 automated and passing

Confirmed live before writing the spec: approving hours with a Period does not add to the category's normal
approved total; the Dashboard's Period filter (`?period=YYYY-MM`) scopes approved/spent/remaining to only that
month and lists only categories with a budget set for that month; a Transfer and its Undo on a period-budgeted
category only ever touch the normal total, never the period figure (confirmed both directions live); History
shows a period chip (`span.budget_rf_period_chip`) only on period-carrying rows. TC-BGA-013/014/021/023/024 are
intentionally left for a future session — they need time-entry fixtures (issue + logged time dated inside/
outside a period) or alert-threshold interaction not yet built in this suite's fixtures; TC-BGA-023 has no UI
path at all, since the Period field is a closed month dropdown, not free text that could carry a malformed
value.

### TC-BGA-003 — unblocked same day

The History table's real page size (20 rows/page) was confirmed live via direct DOM inspection: the unfiltered
view paginates at 20, and a category filter combines with `page=N` correctly once the filtered count exceeds 20
— the Page 2 link's `href` carries `history_category=<id>&page=2` together, and visiting it shows only that
category's remaining rows (not a stale mix or an empty page). The spec was rewritten to seed 25 rows for a
category via the UI and exercise this directly, rather than assuming a page size. Two fix-loop iterations were
needed to get it green (see below) — both test bugs, no application behavior deviated from expectation.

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
4. **TC-BGA-003** — 25 sequential UI "Add Approved Hours" round-trips (needed to cross the 20-row page
   boundary) exceeded Playwright's default 30s test timeout. Fixed with `test.setTimeout(150_000)` for this
   test only.
5. **TC-BGA-003** — the test assumed the chosen category ("Project Management - System Analysis") had zero
   pre-existing history and hardcoded an expected "1 row on page 2". This is a shared, cumulative environment
   (history from earlier sessions is never reset), so the category already had rows from a prior session,
   making page 2 show 18 rows instead of 1. Fixed to assert structurally instead — page 1 has exactly 20 rows,
   page 2 is non-empty and every visible row still belongs to the filtered category — rather than a hardcoded
   count.

### Fix-loop triage — Budget by Period suite (all test bugs)

6. **TC-BGA-011** — asserted on the unfiltered History table's first row, which is fragile under
   `fullyParallel` since another test's row can land on top concurrently. Fixed to locate the row by this
   test's own comment text.
7. **TC-BGA-011 & TC-BGA-019/020** — both originally used category "Project Management - Project Management",
   and ran concurrently, so their approved totals summed instead of each test seeing its own value. Fixed by
   giving TC-BGA-019/020 a category no other TC in either suite file touches.
8. **TC-BGA-012 & TC-BGA-018** — TC-BGA-012 originally reused "Project Management - System Analysis" (same
   category as TC-BGA-003's pagination fixture in the other suite file, which can run concurrently), and
   TC-BGA-018 originally reused "Digital Marketing - SEO and SMO" (the exact category TC-BGA-010 depends on
   staying at zero history). Fixed both to use categories untouched by any other TC in either file.
9. **TC-BGA-016, TC-BGA-019/020, TC-BGA-025** — asserted absolute final Approved-hours values, which only hold
   on a single run; re-running the suite (as the fix-loop itself does) stacks each run's fixture on top of the
   last, since this is a cumulative environment. Fixed to read the figure before adding and assert the delta
   instead of an absolute value.
10. **`BudgetAuditPage.filterDashboardByPeriod`** — `selectOption` on the Period combobox triggers a full page
    navigation, but the helper didn't wait for it; a subsequent `page.goto()` call in the same test could fire
    while that navigation was still in flight, aborting one of the two. Fixed by racing the select against an
    explicit `page.waitForURL()` for the resulting `?period=` (or its absence, when clearing the filter).
11. **TC-BGA-015** — after fixing #8, this test's own fixture ("Development - Chrome Extention", clean of any
    period) started colliding with TC-BGA-018's fixture (also moved onto "Development - Chrome Extention" by
    the same fix). Fixed by having TC-BGA-015 create and use its own fresh issue category (via core Redmine
    Project Settings → Issue categories, a one-time `createIssueCategory()` helper added to the page object),
    rather than relying on an existing category staying untouched.
12. **TC-BGA-010** (other suite file) — after #8 freed up "Digital Marketing - SEO and SMO" from TC-BGA-018,
    it turned out this category had already picked up stale history from an earlier (pre-fix) parallel run of
    this session, permanently breaking its "zero history" assumption for the rest of this environment's life.
    No pre-existing category in this shared, cumulative environment can safely be assumed to stay at zero
    history forever. Fixed the same way as #11 — TC-BGA-010 now creates its own fresh, uniquely-named issue
    category via `createIssueCategory()` instead of pointing at a supposedly-untouched one.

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
- Two of 12 suites now fully automated (Approved Hours History, Budget by Period, modulo 5 deliberately-
  deferred TCs in the latter); the remaining 10 suites (124 TCs) are still queued for automation per
  `BUDGET_AUDIT_HANDOFF.md`'s Next Session Start Point.
- Added `createIssueCategory()` to `BudgetAuditPage.ts` (core Redmine Project Settings → Issue categories, not
  a plugin feature) — the standing pattern going forward whenever a TC needs a category guaranteed to have no
  prior history/period/lock state, instead of assuming any of the project's existing seeded categories is still
  untouched. This environment is shared and cumulative across every session and suite, so that assumption has
  now broken twice in one day (TC-BGA-003, TC-BGA-010/015).
