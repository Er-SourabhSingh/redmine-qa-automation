# Test Cases — Redmineflux Budget and Audit — CSV Import/Export of Approved Hours

> Source: production ticket RBA-023 (`#132728`, "Import / export approved hours by CSV to set the budget of
> many categories at once") — the ticket's "What the user should get", "Acceptance criteria" and the dev's
> "Ready for QA" journal note ("Budget > Import / export (needs 'Manage approved hours'); amounts are kept in
> hundredths of an hour").
> **Status: executed 2026-12-17 via the automated suite
> (`automation/tests/BUDGET_AUDIT_CSV_IMPORT_EXPORT_APPROVED_HOURS.spec.ts`), 17/18 Pass, 1 Fail —
> TC-BGA-064's round-trip assertion failed on a confirmed application bug, `BUG-BGA-001` (re-uploading the
> downloaded template unmodified was refused as "Unknown category" because of its own formula-injection-safety
> escaping). **Retested 2026-12-18 after the developer's fix (commit `5e714a5`): 18/18 Pass, run twice
> consecutively clean.** `BUG-BGA-001` is now closed — see `bugs/closed/BUG-BGA-001.md`.**

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: (record at execution time)
- Redmine version: (record at execution time)
- Path: plugins/redmineflux_budget_audit_qa

## Navigation methodology

Budget → **Import / export** (per dev's journal note, this is the page name; requires "Manage approved hours").
Do not type URLs.

> **This is a bulk, transactional write path that bypasses the one-popup-per-category UI entirely** — a bug here
> doesn't corrupt one category's history, it can corrupt every category's approved-hours total in one upload.
> The ticket's own acceptance criteria single out two properties as non-negotiable: nothing is saved while any
> row has an error, and only a permissioned user can reach the action at all. Both are tested as their own
> dedicated negative cases below, not folded into the happy-path cases.

---

## Functional Cases — CSV Template Download

---

### TC-BGA-063: Download the CSV template lists every category with its current approved total

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Open Budget → Import / export.
2. Click the download/template action.
3. Open the downloaded CSV.

**Expected Result:**
- One row per issue category of the current project.
- Columns include category (name/identifier), current approved hours, and an empty/zero `hours_to_add` column
  ready to be filled in.
- Totals in the file match the category totals currently shown on the Budget dashboard.

---

### TC-BGA-064: Downloaded CSV is safe against formula injection

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Rename a category (or use an existing category) whose name begins with `=`, `+`, `-` or `@` (e.g.
   `=SUM(A1:A9)`).
2. Download the CSV template.
3. Open the file in a spreadsheet application.

**Expected Result:**
- The category name cell is rendered as literal text, not evaluated as a formula (e.g. prefixed/escaped per the
  plugin's stated formula-injection-safe handling).
- No formula executes and no cell shows a computed/garbled result.

---

## Functional Cases — Upload, Preview, Confirm

---

### TC-BGA-065: Upload a fully valid CSV — preview shows the correct per-category change

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Download the template; fill `hours_to_add` with a positive value for 3 categories.
2. Upload the file.

**Expected Result:**
- Preview lists each of the 3 categories with its current approved total, the delta, and the new resulting
  total — before anything is saved.
- No errors shown.
- Confirm button is visible and enabled.

---

### TC-BGA-066: Confirm applies all previewed rows in a single transaction

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Upload a valid CSV affecting 5 categories (step 1 of TC-BGA-065's flow).
2. Click Confirm.
3. Check each affected category's approved total on the dashboard and its History table.

**Expected Result:**
- All 5 categories' approved totals update to the previewed new total.
- Each affected category gets **exactly one** new history row.
- Every new history row's comment reads **"Imported from CSV"** (or the documented equivalent).

---

### TC-BGA-067: A negative `hours_to_add` value correctly reduces approved hours

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Note a category's current approved total (e.g. 50h).
2. Upload a CSV with `hours_to_add = -20` for that category.
3. Preview, then Confirm.

**Expected Result:**
- Preview shows the new total as 30h before confirming.
- After Confirm, the category's approved total is 30h and the history row shows a negative delta.

---

### TC-BGA-068: Large file handling — 200 rows (many categories) import cleanly

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. Prepare (or seed) a project with ~200 categories; download the template (should list all ~200).
2. Fill `hours_to_add` for all rows; upload.
3. Preview, then Confirm.

**Expected Result:**
- No timeout, truncation, or dropped rows — preview and the post-confirm result both account for all ~200
  categories.
- Confirm completes and every row's history entry is present.

---

### TC-BGA-069: Imported hours respect hundredths-of-an-hour precision

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Upload a CSV with `hours_to_add = 0.01` (one hundredth of an hour) for a category with a known current total.
2. Preview, then Confirm.

**Expected Result:**
- Preview and the final approved total both reflect the exact 0.01h delta, not rounded away to 0 or up to a
  whole/tenth value.

---

## Negative Cases — Preview Error Handling

---

### TC-BGA-070: Unknown category name is reported as a line-level error

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Edit the downloaded CSV: change one row's category name to one that does not exist in this project.
2. Upload.

**Expected Result:**
- Preview lists an error for that specific line, naming the unknown category and its line number.
- Confirm button is hidden or disabled while this error exists.

---

### TC-BGA-071: Non-numeric `hours_to_add` value is reported as a line-level error

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Set a row's `hours_to_add` to a non-numeric value (e.g. `abc`, or `10h`).
2. Upload.

**Expected Result:**
- Preview lists an error for that line identifying the non-numeric value.
- Confirm button is hidden/disabled.

---

### TC-BGA-072: A zero `hours_to_add` value is reported as an error

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. Set a row's `hours_to_add` to `0`.
2. Upload.

**Expected Result:**
- Preview flags the zero-value row as an error per the ticket's stated validation ("zero rows" is explicitly
  called out as a case to catch before saving).
- Confirm button is hidden/disabled while this error exists.

---

### TC-BGA-073: Duplicate category row is reported as an error

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Duplicate one category's row in the CSV (same category appears twice with different `hours_to_add` values).
2. Upload.

**Expected Result:**
- Preview flags the duplicate with both line numbers.
- Confirm button is hidden/disabled.

---

### TC-BGA-074: A reduction below zero (negative resulting total) is reported as an error

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. For a category with 10h currently approved, set `hours_to_add = -25`.
2. Upload.

**Expected Result:**
- Preview flags this line — the resulting total would be negative — with the line number and the computed
  (invalid) new total.
- Confirm button is hidden/disabled.

---

### TC-BGA-075: A file with one bad row among many good rows saves nothing (all-or-nothing)

**User Role:** Member with **Manage approved hours**
**Priority:** High
**Steps:**
1. Build a CSV with 10 valid rows and 1 row containing an unknown category name.
2. Upload → observe the preview (errors shown, Confirm hidden/disabled).
3. If the UI somehow allows forcing a submit (e.g. direct form POST), attempt it.

**Expected Result:**
- Nothing is saved: none of the 10 valid rows' approved totals change and no history rows are created, while
  any single row has an error — confirmed both via the UI (Confirm blocked) and, if attempted directly, via the
  endpoint refusing the whole batch.
- This is the ticket's named acceptance criterion: *"Invalid file → nothing is saved, errors listed per line."*

---

### TC-BGA-076: Empty / header-only CSV upload

**User Role:** Member with **Manage approved hours**
**Priority:** Low
**Steps:**
1. Upload a CSV containing only the header row (no data rows).

**Expected Result:**
- A clear "no rows to import" message, not a crash or a silently-successful no-op Confirm.

---

### TC-BGA-077: Malformed file (not a CSV) upload

**User Role:** Member with **Manage approved hours**
**Priority:** Medium
**Steps:**
1. Upload a non-CSV file (e.g. a `.txt` with random content, or a `.xlsx`).

**Expected Result:**
- A clear parse/format error, not a server error page or a silently-empty preview.

---

## Permission Cases

---

### TC-BGA-078: Only users with "Manage approved hours" can reach and execute the import

**User Role:** Member **without** Manage approved hours
**Priority:** High
**Steps:**
1. As this role, try to open Budget → Import / export via the UI.
2. If the page/link is hidden, attempt the upload/confirm endpoints directly (e.g. via a saved request or API
   call) while authenticated as this role.

**Expected Result:**
- The Import/export page/action is not available in the UI for this role.
- The underlying upload and confirm endpoints both refuse the request (403) when called directly — permission
  is enforced server-side, not just by hiding the link.

---

### TC-BGA-079: A non-member / anonymous user cannot import

**User Role:** Non-member / anonymous
**Priority:** High
**Steps:**
1. Attempt to open or directly call the import/export endpoints for this project without being a member.

**Expected Result:**
- Refused (403/redirect to login as appropriate), consistent with every other budget-management action.

---

## Functional Cases — Plain CSV Export of Current Totals

---

### TC-BGA-080: Export of current approved totals is correct and formula-injection safe

**User Role:** Member with **Manage approved hours** (and a second check as a role without it)
**Priority:** High
**Steps:**
1. As the permissioned role, use the "Export" action on the Import/export page (separate from the template
   download) to export current approved totals as CSV.
2. Compare the exported totals to the dashboard's Approved column for every category.
3. Repeat with a category/comment value starting with `=`, `+`, `-` or `@` present in the data.
4. As a role without Manage approved hours, attempt the same export.

**Expected Result:**
- Exported totals exactly match the dashboard for every category.
- The formula-prefixed value is rendered as literal text in the file, not evaluated when opened.
- The unpermissioned role is refused (403) on the export endpoint.

---

## Notes

All 18 planned scenarios (TC-BGA-063–080) are covered within the allotted range — no scenarios from the ticket
were deferred.

**Confirmed at execution (2026-12-17):**
1. Line-numbering counts the header as line 1, so the first data row is line 2 (confirmed in every
   line-level error message, e.g. TC-BGA-070's "Line 2: Unknown category...").
2. A category whose name no longer exists at upload time (never created, or deleted since the template was
   downloaded) is reported as the same "Unknown category" error as TC-BGA-070 — no distinct error exists for
   the "deleted since download" case.
3. **BUG-BGA-001 (fixed, closed 2026-12-18)**: re-uploading the downloaded template *completely unmodified* —
   i.e. with a category name that needed formula-injection-safe escaping (a leading `'`, per TC-BGA-064) still
   prefixed exactly as the template wrote it — was refused with a false "Unknown category" error, because the
   import reader matched the raw category name while the template writer escaped it. This broke the page's own
   documented "download, fill, upload" workflow for any category starting with `=`, `+`, `-` or `@`. Fixed by
   the developer in commit `5e714a5`; retested 2026-12-18 both via the automated spec (now asserting and
   confirming the correct round-trip) and a live UI retest.

## Evidence Map

| Case ID | Screenshot | Log | Bug reference |
|---------|------------|-----|---------------|
| TC-BGA-064 | `screenshots/BUG-BGA-001/unknown-category-on-reimported-template.png`, `screenshots/BUG-BGA-001/retest-2026-12-18-pass.png` | `automation/tests/BUDGET_AUDIT_CSV_IMPORT_EXPORT_APPROVED_HOURS.spec.ts` | BUG-BGA-001 (closed) |
| | | | |
