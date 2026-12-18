# Bug Report

- Bug ID: BUG-BGA-001
- Production Redmine Issue ID: #133462 (reported 2026-12-17, linked to TC-BGA-064 / #133325 in Run #757)
- Title: Re-uploading the downloaded CSV import template unmodified fails with "Unknown category" for any category whose name needed formula-injection-safe escaping
- Redmine version: Redmine 6.0-bookworm (Docker)
- Plugin name: Redmineflux Budget and Audit Plugin
- Plugin version: `development`@`2437c94`
- Environment: `C:\budget-audit-redmine`, `http://localhost:3020`, project `budget-qa`
- Browser: Chromium (Playwright MCP)
- User role: Admin (also reproduces for any role with "Manage approved hours")
- Date: 2026-12-17

## Steps to reproduce

1. As a user with "Manage approved hours", create an issue category whose name begins with `=`, `+`, `-` or `@`
   (e.g. `=SUM(A1:A9) TC-BGA-064`) — covered by its own TC, TC-BGA-064.
2. Go to Budget → Import / export and click **Download CSV**. Open the downloaded file: the category's row reads
   `'=SUM(A1:A9) TC-BGA-064,0.0,` — a literal leading apostrophe `'` has been prepended, exactly as documented
   for TC-BGA-064's formula-injection-safety requirement.
3. Per the page's own stated workflow ("Download the CSV ... fill the hours_to_add column ... and upload it"),
   fill in a `hours_to_add` value for that row **without altering the category name cell** and upload the file
   as-is (do not manually strip the leading apostrophe back out).
4. Observe the Import preview.

## Expected result

- The row is recognized as the category it was downloaded from, and its hours change is previewed normally —
  the same round trip (download → fill → upload, unmodified) that works for every other category must also
  work for one that needed formula-escaping, since the escaping is meant to be transparent to this exact
  workflow.

## Actual result

- The preview instead shows: **"The file has errors — Line 2: Unknown category `"'=SUM(A1:A9) TC-BGA-064"`. Nothing
  was saved. Fix the file and upload it again."**
- Root cause (confirmed via a side-by-side minimal repro): the template writer prepends a literal `'` to any
  category name starting with `=`, `+`, `-` or `@` for spreadsheet formula-injection safety (TC-BGA-064's own
  requirement, and correctly implemented for that purpose), but the import reader matches the uploaded row's
  category cell against the *raw* category name with no such prefix, so it never recognizes its own exported
  value. Uploading the exact same category name **without** the leading apostrophe (i.e. editing the file to
  remove the safety prefix the app itself added) previews and confirms correctly, which proves the category
  itself is reachable and the mismatch is purely the unstripped `'` prefix.
- Net effect: any project category named starting with `=`, `+`, `-` or `@` can never have its approved hours
  bulk-updated via the documented "download, fill, upload" workflow without the user first manually editing the
  category-name cell back to remove a character the application itself inserted — a user who follows the page's
  own instructions literally is refused with a confusing "Unknown category" error quoting their own
  unmodified, just-downloaded value.

## Evidence

### Screenshot

![Bug evidence](../../screenshots/BUG-BGA-001/unknown-category-on-reimported-template.png)

### Retest screenshot (2026-12-18, Pass)

![Retest result](../../screenshots/BUG-BGA-001/retest-2026-12-18-pass.png)

## Retest — 2026-12-18

- **Result: FIXED.** Developer fix pulled from the plugin's own upstream repo, commit `5e714a5`
  ("Budget & Audit: CSV import accepts the formula-safe names of its own template (Flux #133462)"),
  which was 5 commits ahead of the environment's previous `2437c94`. Pulled, plugin DB migrations run
  (3 new migrations, unrelated feature additions bundled in the same pull), container restarted.
- **Automated retest:** `TC-BGA-064` (this bug's own TC) re-run in isolation — **Pass**. Full
  `BUDGET_AUDIT_CSV_IMPORT_EXPORT_APPROVED_HOURS.spec.ts` suite (24 TCs) then run twice consecutively —
  **24/24 Pass both times** (a separate, unrelated environment-only permission-contamination issue on the
  "No Budget Permissions" role surfaced on the first full run — not caused by this fix — root-caused and
  corrected directly on the role; not a bug in this plugin).
- **Live UI retest:** repeated the bug's exact original steps via a live Playwright-driven browser —
  created a fresh category named `=SUM Retest BUG-BGA-001`, downloaded the CSV template (row correctly
  read `'=SUM Retest BUG-BGA-001,0.0,`), filled `hours_to_add` on that row **without altering the escaped
  category-name cell**, and uploaded the file unmodified. The preview now reads "1 categories will change.
  0 rows with no hours were skipped." with a working **Confirm import** button — no "Unknown category"
  error. See retest screenshot above.

### Console / log

- Minimal repro CSV that fails: `category,current_approved,hours_to_add\n'=SUM(A1:A9) TC-BGA-064,0.0,5`
- Same CSV with the leading `'` manually removed succeeds (previews "1 categories will change... +5... 5").
- Confirmed with a full 198-row re-upload of the literal, unmodified downloaded template (every row's
  `hours_to_add` filled) as well — same single-row failure, same error, nothing saved for any of the 198 rows
  (all-or-nothing preview correctly refuses the whole batch on this one line-level error, consistent with
  TC-BGA-075's expected all-or-nothing behavior — the bug is specifically the false "Unknown category" error on
  a value the app itself produced).

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): N/A
