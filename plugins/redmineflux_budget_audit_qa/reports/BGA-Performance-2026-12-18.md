# Redmineflux Budget and Audit — Performance Testing Report — 2026-12-18

> Sourced directly from `npx playwright test BUDGET_AUDIT_PERFORMANCE.spec.ts --project=admin --reporter=line`
> against `automation/tests/BUDGET_AUDIT_PERFORMANCE.spec.ts`. Mandatory testing type per
> `SENIOR_QA_STANDARDS.md` §29. This environment's own real accumulated volume (1,075 issue categories at
> execution time) was used directly as the large-data fixture, not a synthetic one. Run twice consecutively
> clean (6/6 Pass both times).

## Test Case Execution

| TC ID | Result | Observed duration (run 1 / run 2) |
|-------|--------|-------------------------------------|
| TC-BGA-164 | Pass | Dashboard load, 1,075 categories — ~2.9s / ~2.8s |
| TC-BGA-165 | Pass | History filter-by-category — ~4.7s / ~5.6s |
| TC-BGA-166 | Pass | Audit Log load — ~0.7s / ~0.5s |
| TC-BGA-167 | Pass | Dashboard CSV export, 1,075 rows — ~0.25s / ~0.23s |
| TC-BGA-168 | Pass | Dashboard PDF export, ~316KB — ~3.2s / ~3.1s |
| TC-BGA-169 | Pass | Global Budget Report, 9 projects — ~0.65s / ~0.63s |

**Summary:** Total executed — 6 / 6 Pass, 0 Fail, 0 Blocked, 0 Skipped.

## Bugs / Defects Found

None. Every screen tested stayed responsive at this environment's real accumulated data volume, well inside the
suite's own generous sanity ceiling (30 seconds per TC) — no hang, timeout, or visibly-degrading trend observed.

## Notes / Findings

- **Redmine Version:** Redmine 6.0-bookworm (Docker, `localhost:3020`)
- **Environment:** `C:\budget-audit-redmine`, plugin `development`@`2437c94`
- **Test Date:** 2026-12-18

There is no previously-agreed numeric SLA for this plugin, so each TC recorded the actual observed duration
(above) rather than asserting an exact millisecond budget, per `SENIOR_QA_STANDARDS.md` §29's own stated rule —
the goal was catching a hang/timeout, not nitpicking a few hundred ms. Every TC reused the existing ~1,000+
category Dashboard/Approved-Hours state already present in this shared, cumulative environment (grown across
every earlier session's suites) rather than creating a separate synthetic fixture, since it already represents
genuine realistic growth.

One test bug fixed via the fix-loop (not an application bug): TC-BGA-168's PDF export fetch failed on its first
attempt with a fresh-page relative-fetch error — the standard `about:blank` gotcha documented across this
plugin's suites — fixed by navigating to the project Overview page before issuing the fetch.

These observed durations are a useful baseline for future comparison as this environment's category count keeps
growing across sessions — a future run showing a materially worse figure at a similar category count (not just
a larger one) would be worth investigating as a possible regression.
