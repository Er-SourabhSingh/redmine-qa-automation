# Bug Report Template

- Bug ID: BUG-RKB-002
- Production Redmine Issue ID: #132833
- Assignee (production): Sheetal Sharma
- Title: Legacy KB migration summary under-counts file attachments ("0 file link(s) listed" even when a file genuinely migrated and is downloadable)
- Redmine version: 6.0-bookworm (local Docker instance)
- Plugin name: redmineflux_knowledgebase
- Plugin version: v7.x (dev, migration 017 `ImportLegacyKnowledgebaseData`)
- Environment: Docker sandbox (isolated rehearsal of ticket #125673), PostgreSQL
- Browser: Chromium (Playwright)
- User role: Admin
- Date: 2026-12-15

## Steps to reproduce

1. On a Redmine instance running the legacy Knowledge Base plugin (v1.0.4), create a page with an "Attaches" block (a real file attachment, e.g. `release-notes.txt`), in addition to an "Image" block.
2. Swap in the new plugin (v7.x) and run `rake redmine:plugins:migrate` (migrations 016/017).
3. Read the migration's printed summary line for the project.
4. Open the migrated page in the new plugin's UI and confirm the attachment is present.

## Expected result

- The file attachment migrates correctly (it does) AND the migration's own summary line reports it in the file-link count, e.g. `... 1 file link(s) listed ...`, so the printed report accurately reflects what was imported.

## Actual result

- The attachment itself migrates correctly — it is present in the migrated HTML content, still downloadable, and renders as a working link in the new plugin's UI.
- However, the migration's printed summary always shows `0 file link(s) listed` for this project, even though exactly one real file attachment was migrated. Only the "image" block type appears to be counted toward this tally; the "attaches"/file block type is migrated but not counted.
- This means the import's own report cannot be trusted to confirm "N files were migrated" — someone relying on the printed summary to verify completeness would wrongly conclude no files were migrated when one actually was.

## Evidence

### Screenshot

![Migrated page showing the release-notes.txt attachment link present and downloadable, despite the import summary reporting 0 file links](../../screenshots/BUG-RKB-002/migrated-page-attachment-present.png)

### Retest screenshot (fill after fix is verified)

![Retest result](../../screenshots/BUG-RKB-002/retest-yyyy-mm-dd-pass.png)

### Console / log

- Migration output: `-- kb-legacy-migration-test: 2 space(s), 1 folder(s), 3 page(s), 3 version(s), 1 image(s), 0 file link(s) listed, 1 issue link(s), 0 warning(s)`
- The attachment `release-notes.txt` (118 Bytes) is confirmed present and downloadable at `/attachments/download/2/release-notes.txt` on the migrated page.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): —
