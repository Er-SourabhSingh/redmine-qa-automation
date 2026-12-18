# Test Cases — Redmineflux Budget and Audit — Performance

> Mandatory testing type per `SENIOR_QA_STANDARDS.md` §29 — at least one "large data" scenario per major
> list/report screen, with the observed load/generation time recorded.
> **Status: authored and executed 2026-12-18 — 6/6 Pass, run twice consecutively clean.** This environment is a
> real shared, cumulative one that has grown to roughly 1,000+ issue categories across earlier sessions' suites
> (confirmed live — 1,075 categories at execution time) — that existing volume is used directly as this suite's
> large-data fixture rather than synthesizing a separate one, since it already represents genuine realistic
> growth, not an artificial stress case. Automated in `automation/tests/BUDGET_AUDIT_PERFORMANCE.spec.ts`. Zero
> application bugs — every screen stayed responsive at this volume (observed durations below, both runs
> consistent within normal variance):
>
> | TC | Scenario | Observed duration (run 1 / run 2) |
> |----|----------|------------------------------------|
> | TC-BGA-164 | Dashboard load, 1,075 categories | ~2.9s / ~2.8s |
> | TC-BGA-165 | History filter-by-category | ~4.7s / ~5.6s |
> | TC-BGA-166 | Audit Log load | ~0.7s / ~0.5s |
> | TC-BGA-167 | Dashboard CSV export, 1,075 rows | ~0.25s / ~0.23s |
> | TC-BGA-168 | Dashboard PDF export, ~316KB | ~3.2s / ~3.1s |
> | TC-BGA-169 | Global Budget Report, 9 projects | ~0.65s / ~0.63s |

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: Release 7.0.0 (branch `development`)
- Redmine version: (record at execution time)
- Path: plugins/redmineflux_budget_audit_qa

## Methodology

- Timing is measured end-to-end from Playwright's own `page.goto()`/`page.waitForLoadState()` (or, for exports,
  from the `fetch()` call to its response resolving) — wall-clock as experienced by a real browser/client, not a
  server-side profiler metric.
- There is no previously-agreed numeric SLA for this plugin, so each TC records the actual observed time and
  applies a generous sanity ceiling (the suite's own `test.setTimeout()`) rather than asserting an exact
  millisecond budget — the goal is catching a hang/timeout or a visibly-degrading trend, per
  `SENIOR_QA_STANDARDS.md` §29's own rule, not nitpicking a few hundred ms.
- Every TC here reuses the existing ~1,000+-category Dashboard/Approved-Hours state already present in this
  shared environment — no new fixture categories are created for this suite, since creating them would itself be
  the slow part and the environment already provides a genuine large-N case for free.

---

## Performance Cases

---

### TC-BGA-164: Dashboard load time at real large-category volume stays responsive, not a hang

**User Role:** Project member with `view_budget_dashboard`
**Priority:** High
**Steps:**
1. Navigate to the project Dashboard (`/projects/:id/budget`) fresh (no cached page).
2. Record the time from navigation start to the category table being fully rendered (`waitForLoadState('load')`).

**Expected Result:**
- The page completes within a generous ceiling (recorded, not hardcoded as a strict assert below a few seconds —
  see Methodology) — it must not hang or time out. Record the actual observed duration in the Evidence Map /
  report for future comparison as the category count keeps growing.

---

### TC-BGA-165: Approved Hours History — filtering by category stays responsive at large row volume

**User Role:** Project member with `manage_approved_hours`
**Priority:** Medium
**Steps:**
1. Open Approved Hours → History (unfiltered, full history list).
2. Filter by a single category and record the time from selecting the filter to the filtered list rendering.

**Expected Result:**
- The filter action completes within a generous ceiling, not hanging — confirms `filterHistoryByCategory()`'s own
  underlying request/render stays responsive as the plugin's cumulative history has grown across many QA
  sessions, not just in a small fresh fixture.

---

### TC-BGA-166: Audit Log page load stays responsive at large entry volume

**User Role:** Project member with `view_budget_audit`
**Priority:** Medium
**Steps:**
1. Navigate to the Audit Log page (`/projects/:id/budget/audit`) fresh.
2. Record the time to full render.

**Expected Result:**
- Completes within a generous ceiling, not hanging, despite the large number of audit events accumulated by
  every suite that has run in this environment to date.

---

### TC-BGA-167: Dashboard CSV export generation time stays responsive at large category volume

**User Role:** Project member with `view_budget_dashboard`
**Priority:** Medium
**Steps:**
1. Request the Dashboard's CSV export (`/projects/:id/budget?format=csv`) via an in-page `fetch()` and record the
   time to the response resolving.
2. Confirm the returned row count matches the category count shown on the Dashboard (the export is not silently
   truncated under load).

**Expected Result:**
- Generation completes within a generous ceiling, not hanging, and the exported row count is complete (not
  truncated) at this volume.

---

### TC-BGA-168: Dashboard PDF export generation time stays responsive at large category volume

**User Role:** Project member with `view_budget_dashboard`
**Priority:** Medium
**Steps:**
1. Request the Dashboard's PDF export (`/projects/:id/budget?format=pdf`) via an in-page `fetch()` and record the
   time to the response resolving, plus the returned content-length (a near-zero or suspiciously small body at
   this row count would indicate silent truncation, not genuine fast generation).

**Expected Result:**
- Generation completes within a generous ceiling, not hanging; content-type is `application/pdf` and the body is
  a plausible non-trivial size for ~1,000+ category rows.

---

### TC-BGA-169: The global cross-project Budget Report page stays responsive across every project this user can see

**User Role:** Admin (global `view_budget_report`)
**Priority:** Medium
**Steps:**
1. Navigate to `/budget_report` (the portfolio-wide report across every project) fresh.
2. Record the time to full render.

**Expected Result:**
- Completes within a generous ceiling, not hanging — this report aggregates every project's own budget summary
  in one request, so it is the single screen most exposed to this environment's full accumulated data volume
  (every plugin-adjacent project this account can see, not just the one Budget-and-Audit QA project).

---

## Evidence Map

| Case ID | Screenshot | Log | Bug reference |
|---------|------------|-----|---------------|
| TC-BGA-164–169 | — (no bugs found) | `automation/tests/BUDGET_AUDIT_PERFORMANCE.spec.ts` — 6/6 Pass, run twice | — |

## Production Testcases

> Created 2026-12-18 in ztflux project #122, test suite "Performance" (#591, child of #578 "Budget and Audit").
> Category: Development - Quality Assurance & Testing. Assignee: Sourabh Singh. Status: New.

| TC ID | Production Issue |
|-------|-------------------|
| TC-BGA-164 | #133891 |
| TC-BGA-165 | #133892 |
| TC-BGA-166 | #133893 |
| TC-BGA-167 | #133894 |
| TC-BGA-168 | #133895 |
| TC-BGA-169 | #133896 |
