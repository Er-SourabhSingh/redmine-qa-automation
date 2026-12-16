# Bug Report Template

- Bug ID: BUG-RKB-004
- Production Redmine Issue ID: #132835
- Assignee (production): Sheetal Sharma
- Title: Legacy raw-HTML `<script>` tag is stripped during migration but its inner text content is not removed
- Redmine version: 6.0-bookworm (local Docker instance)
- Plugin name: redmineflux_knowledgebase
- Plugin version: v7.x (dev, migration 017 `ImportLegacyKnowledgebaseData`, Editor.js-to-HTML raw-block converter)
- Environment: Docker sandbox (isolated rehearsal of ticket #125673), PostgreSQL
- Browser: Chromium (Playwright)
- User role: Admin
- Date: 2026-12-15

## Steps to reproduce

1. On a legacy Knowledge Base (v1.0.4) page, add a "raw" Editor.js block whose `html` field contains a `<script>` tag with executable content, e.g. `<div>Before script.<script>alert('XSS-TEST')</script>After script.</div>`.
2. Swap in the new plugin (v7.x) and run the legacy import (migration 017 or `REIMPORT=1`).
3. Open the migrated page in the new plugin's UI and inspect the rendered content / stored HTML for that block.

## Expected result

- Per the ticket's acceptance criterion ("Given legacy raw HTML that contains a script, when the imported page is shown, then the script has been removed"), the entire `<script>` element — tag and its inner text/code — should be removed from the migrated, rendered page.

## Actual result

- The `<script>...</script>` tag itself IS correctly stripped/unwrapped — confirmed via a DB-level check (`has_script_tag = false` on the affected `rf_knowledgebase_versions` row) and by loading the page in a real browser, where no JS dialog/alert fired on page load.
- However, the script's inner text content is NOT removed — it is left behind as plain, inert text directly inside the surrounding block, with no separating whitespace from the adjacent text: the final stored/rendered content reads `<div>Before script.alert('XSS-TEST-125673')After script.</div>` (the literal string `alert('XSS-TEST-125673')` appears as visible plain text on the page).
- There is no code-execution risk here (it is just text, not inside any tag), but it is an incomplete sanitization relative to the ticket's literal wording: the sanitizer unwraps the `<script>` element rather than deleting it along with its contents.

## Evidence

### Screenshot

- A full-page screenshot was taken of the migrated page (`migrated-page-no-alert-fired.png`) confirming the page renders normally with no triggered alert dialog and all prior content blocks intact. Note: this particular screenshot was captured before scrolling to the final injected block, so the literal sanitized text (`...alert('XSS-TEST-125673')...`) is not visible in the image itself — it was instead confirmed via the accessibility-tree snapshot and the direct DB content query below.

![Migrated page loads normally, no alert dialog fired](../../screenshots/BUG-RKB-004/migrated-page-no-alert-fired.png)

### Retest screenshot (fill after fix is verified)

![Retest result](../../screenshots/BUG-RKB-004/retest-yyyy-mm-dd-pass.png)

### Console / log

```sql
SELECT id, node_id, title, version_number,
       content LIKE '%<script%' AS has_script_tag,
       content LIKE '%alert(%'  AS has_alert_call
FROM rf_knowledgebase_versions;

 id | node_id |        title          | version_number | has_script_tag | has_alert_call
----+---------+-----------------------+-----------------+-----------------+----------------
  8 |      10 | Getting Started Guide |              2  | f               | t
```

Rendered content of the affected block (from the accessibility snapshot of the live page):
`Before script.alert('XSS-TEST-125673')After script.`

## Retest

- Date: 2026-12-16
- Build retested: new plugin build provided by Sheetal Sharma (`redmineflux-knowledgebase-master (1).zip`, dropped 2026-12-16 14:21), `RELEASE_NOTES.md` cites fix **rkb-105 (#132835)**.
- Method: full live rebuild of the sandbox — real legacy page seeded with a raw Editor.js block containing `<div>Before script.<script>alert('XSS-TEST-RETEST')</script>After script.</div>`, migrated for real via `rake redmine:plugins:migrate`.
- Result: DB query on the migrated `rf_knowledgebase_versions` row shows `has_script_tag=false` AND `has_alert_call=false` (previously `has_alert_call=true`); the stored/rendered content now reads `<div>Before script.After script.</div>` — the script's inner text is now removed along with the tag, not left behind as visible text.
- Also source-verified: `rf_knowledgebase_content_sanitizer.rb` adds `DROPPED_WITH_CONTENT = %w[script style template]` with a `DropCodeElements` module whose comment cites the exact root cause this bug reported ("a removed tag's children [would] stay behind as text").
- **CONFIRMED FIXED.**

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): —
