# Test Cases — Redmineflux Budget and Audit — Dashboard and Report Export (PDF / CSV)

> Source: production ticket RBA-024 (`#132729`, "Export the Budget dashboard and global Budget report as PDF
> and CSV") — the ticket's "Why", "What the user should get", "Acceptance criteria", and the dev's "Ready for
> QA" journal note (project dashboard exports CSV+PDF, global report exports CSV+PDF, CSV formula-injection
> safe, member names only with "View spent time", restyled multi-page PDF with repeated header/page header,
> redesigned report page with status filter/sortable columns/totals row).
> **This plugin has not yet been installed/executed anywhere in this repo. These are pre-execution authored
> test cases per CLAUDE.md's automation-first workflow, written directly from the production ticket ahead of
> the plugin being installed for execution.**
> **Status: authored 2026-12-16, executed 2026-12-17 — 14/14 Pass (run twice consecutively clean).** Automated
> in `automation/tests/BUDGET_AUDIT_EXPORT_PDF_CSV.spec.ts`. Zero app bugs found. See
> `reports/BGA-Functional-2026-12-17.md` and `docs/BUDGET_AUDIT_HANDOFF.md` for the fix-loop's three test-bug
> fixes (TC-BGA-094's missing navigation to the Approved Hours sub-page, TC-BGA-095's relative-fetch-before-
> navigation on a fresh `about:blank` page, TC-BGA-096's false-positive HTML match against the "recently used
> projects" sidebar menu).

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: (record at execution time)
- Redmine version: (record at execution time)
- Path: plugins/redmineflux_budget_audit_qa

## Navigation methodology

Budget → **Dashboard** → Export PDF / Export CSV (project-level), and the global **Budget report** (top-level
menu) → Export PDF, optionally with a status filter applied first. Do not type URLs.

> **These exports are the plugin's "goes outside the tool" surface** — a client or executive reads the PDF
> without ever opening Redmine, so a silent mismatch between the screen and the file is invisible to QA unless
> explicitly cross-checked, and a permission gap here leaks budget data to someone who could never see the
> on-screen dashboard. Both risks get their own dedicated cases below rather than being assumed from the UI
> working correctly.

---

## Functional Cases — Project Dashboard Export

---

### TC-BGA-091: Dashboard CSV export matches the on-screen category table

**User Role:** Member with **View budget dashboard**
**Priority:** High
**Steps:**
1. Open Budget → Dashboard; note the Approved/Spent/Remaining/Status values for every category.
2. Click Export CSV; open the downloaded file.

**Expected Result:**
- The CSV contains one row per category with Approved, Spent, Remaining and Status columns.
- Every value exactly matches the dashboard screen, with no rounding or formatting drift.

---

### TC-BGA-092: Dashboard PDF export matches the on-screen summary

**User Role:** Member with **View budget dashboard**
**Priority:** High
**Steps:**
1. Open Budget → Dashboard; note the same values as TC-BGA-091, plus the overall summary figures.
2. Click Export PDF; open the downloaded file.

**Expected Result:**
- The PDF's title banner, figure cards and striped category table (with status pills and usage bars) show the
  same numbers as the dashboard screen.
- A totals row is present and its sum matches the sum of the visible category rows.

---

### TC-BGA-093: Dashboard PDF repeats the page header across multiple pages

**User Role:** Member with **View budget dashboard**
**Priority:** High
**Steps:**
1. On a project with enough categories to overflow one PDF page (e.g. 40+ categories, seeding extra categories
   if needed), export the dashboard PDF.
2. Open the PDF and inspect every page.

**Expected Result:**
- The table header row and the page header both repeat on every page of the PDF, not just the first — per the
  ticket's explicit "multi-page PDF" acceptance criterion.
- No category row is cut off or duplicated across the page break.

---

### TC-BGA-094: Dashboard export cross-checked against one specific numeric example end to end

**User Role:** Member with **View budget dashboard**
**Priority:** High
**Steps:**
1. Pick one category; record its exact Approved, Spent and Remaining values from the live dashboard.
2. Export both CSV and PDF; locate that same category's row in each file.

**Expected Result:**
- Both exported values match the live dashboard value for that category exactly (same unit, same precision) —
  the direct "exported numbers equal the screen" acceptance criterion, verified on a concrete example rather
  than just general review.

---

## Functional Cases — Global Budget Report Export

---

### TC-BGA-095: Global report PDF export reflects the unfiltered report

**User Role:** Member with **View budget report**
**Priority:** High
**Steps:**
1. Open the global Budget report (top-level menu) with no filter applied; note the summary cards, portfolio
   health bar and visible project/category rows.
2. Export PDF.

**Expected Result:**
- The exported PDF's rows and summary figures match the unfiltered report screen.

---

### TC-BGA-096: Global report PDF export with a status filter applied matches the filtered screen, not the full report

**User Role:** Member with **View budget report**
**Priority:** High
**Steps:**
1. Open the global Budget report; apply a status filter (e.g. "Over budget" only).
2. Note which rows remain visible on screen.
3. Export PDF while the filter is still applied.

**Expected Result:**
- The exported PDF contains **only** the rows that matched the filter on screen — not every project/category in
  the system.
- This is the ticket's explicitly called-out acceptance path ("Export PDF with a status filter applied -> the
  file has the same rows as the screen").

---

### TC-BGA-097: Global report CSV export is also available and matches the screen

**User Role:** Member with **View budget report**
**Priority:** Medium
**Steps:**
1. On the global report (unfiltered), export CSV.
2. Compare rows/columns to the report screen.

**Expected Result:**
- CSV rows match the report exactly, same as the PDF path in TC-BGA-095.

---

### TC-BGA-098: Global report export reflects sort order and totals row

**User Role:** Member with **View budget report**
**Priority:** Medium
**Steps:**
1. Sort the report by a sortable column (e.g. Remaining, ascending).
2. Export PDF/CSV.

**Expected Result:**
- Exported row order matches the sorted screen order (or, if export always uses a fixed canonical order instead
  of the screen's sort, that behaviour is documented — record whichever applies, since the ticket only
  guarantees row *content* matches the screen, not necessarily sort order; flag a mismatch if the export
  silently drops the chosen sort without saying so anywhere).
- The totals row in the export matches the totals row shown on screen.

---

## Negative / Permission Cases

---

### TC-BGA-099: A user without the dashboard view permission gets 403 on the dashboard export

**User Role:** Member without **View budget dashboard**
**Priority:** High
**Steps:**
1. Attempt to open the dashboard export CSV/PDF endpoints directly (e.g. via a saved link or direct request)
   while authenticated as this role, even if the Export buttons themselves are hidden in the UI.

**Expected Result:**
- Both export endpoints refuse with 403 — permission is enforced server-side on the export action itself, not
  only by hiding the Export buttons in the UI.

---

### TC-BGA-100: A user without the report view permission gets 403 on the global report export

**User Role:** Member without **View budget report**
**Priority:** High
**Steps:**
1. Attempt the global report's CSV/PDF export endpoints directly while authenticated as this role.

**Expected Result:**
- Both export endpoints refuse with 403, tested independently of TC-BGA-099 (a user could conceivably have one
  of these two view permissions but not the other).

---

### TC-BGA-101: Export CSV is formula-injection safe on both the dashboard and the report

**User Role:** Member with **View budget dashboard** and **View budget report**
**Priority:** High
**Steps:**
1. Give a category name (or a history comment surfaced in either export) a value starting with `=`, `+`, `-` or
   `@` (e.g. `=1+1`).
2. Export the dashboard CSV and the global report CSV; open each in a spreadsheet application.

**Expected Result:**
- In both files, the value renders as literal text, never as an evaluated formula — consistent with the CSV
  import/export suite's own formula-injection checks (`BUDGET_AUDIT_CSV_IMPORT_EXPORT_APPROVED_HOURS.md`
  TC-BGA-064/080), confirming the same safety property holds across every CSV export surface in the plugin.

---

### TC-BGA-102: Exports honour "View spent time" — member-level figures are limited without it

**User Role:** (a) Member with **View budget dashboard** + **View spent time**; (b) Member with **View budget
dashboard** but **without View spent time**
**Priority:** High
**Steps:**
1. As role (a), export the dashboard PDF/CSV and confirm per-member "Logged by" figures/names appear.
2. As role (b), export the same dashboard PDF/CSV.

**Expected Result:**
- Role (a)'s export includes the member-level breakdown.
- Role (b)'s export omits member names/links (plain aggregate figures only, or the column absent entirely),
  matching the plain-text fallback behaviour described for the on-screen dashboard in RBA-021 — the export must
  not leak member-level data that the viewer isn't permitted to see on screen.

---

### TC-BGA-103: Export of an empty/zero-category project does not error

**User Role:** Member with **View budget dashboard**
**Priority:** Low
**Steps:**
1. On a project with no issue categories (or none with any approved/spent hours), export both CSV and PDF.

**Expected Result:**
- A clean empty-state file (header row only / a "no data" PDF page), not a server error or a blank/corrupt
  file.

---

### TC-BGA-104: PDF export completes within a reasonable time for a large project

**User Role:** Member with **View budget dashboard**
**Priority:** Medium
**Steps:**
1. Using the same large/seeded project from TC-BGA-093 (40+ categories), time the PDF export request.

**Expected Result:**
- The export completes without timing out or hanging the browser/session; record the actual time taken as a
  baseline for `BUDGET_AUDIT_PERFORMANCE`-type follow-up testing once this plugin's Performance suite is
  authored (out of this suite's own scope, but worth a note here since the data was already on hand).

---

## Notes

All 14 planned scenarios (TC-BGA-091–104) are covered within the allotted range. One item flagged for
correction at first execution rather than deferred: TC-BGA-098's sort-order expectation is written as "record
whichever applies" because the ticket text does not explicitly commit to export preserving on-screen sort —
confirm the real behaviour and tighten the expected result once observed.

## Evidence Map

| Case ID | Screenshot | Log | Bug reference |
|---------|------------|-----|---------------|
| TC-BGA-091–104 | — (no bugs found) | `automation/tests/BUDGET_AUDIT_EXPORT_PDF_CSV.spec.ts` — 14/14 Pass, run twice | — |
