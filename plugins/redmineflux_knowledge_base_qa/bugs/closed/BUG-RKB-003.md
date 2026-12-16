# Bug Report Template

- Bug ID: BUG-RKB-003
- Production Redmine Issue ID: #132834
- Assignee (production): Sheetal Sharma
- Title: Legacy KB import can misidentify an unrelated plugin's tables as legacy Knowledge Base data when table/column names collide and a stale migration marker exists
- Redmine version: 6.0-bookworm (local Docker instance)
- Plugin name: redmineflux_knowledgebase
- Plugin version: v7.x (dev, `RedminefluxKnowledgebase::LegacyImport.detect`)
- Environment: Docker sandbox (isolated rehearsal of ticket #125673), PostgreSQL
- Browser: N/A — backend/Rails-console check, no UI involved
- User role: Admin (DB/console access)
- Date: 2026-12-15

## Steps to reproduce

1. On an instance where the legacy Knowledge Base plugin (v1.0.4) was genuinely installed at some point (so `schema_migrations` still carries its migration-version marker `20230228055942-redmineflux_knowledgebase`), remove its real tables (e.g. simulate the plugin being fully uninstalled/replaced).
2. Have a *different, unrelated* plugin create its own tables that happen to be named `knowledgebases`, `spaces`, and `version_controls`, with at least the minimal columns the importer checks for (`spaces`: id/name/project_id; `knowledgebases`: id/title/content/project_id/space_id/parent_id/serial/created_by; `version_controls`: id/content/page_id/updated_by), populated with clearly unrelated data.
3. Run `RedminefluxKnowledgebase::LegacyImport.detect` (or let migration 017 run).

## Expected result

- The importer should refuse to treat the unrelated plugin's tables as legacy Knowledge Base data, since they do not actually belong to the legacy KB plugin — nothing should be imported, matching the ticket's stated safety condition that "a table named `spaces` belonging to another plugin" is never imported or changed.

## Actual result

- `RedminefluxKnowledgebase::LegacyImport.detect` returns `importable? = true` (message: `nil`), meaning the importer believes this is genuine legacy KB data and would proceed to import it on the next migration/rake run.
- Root cause: `detect()`'s ownership check only verifies (a) the three table names exist with the expected minimal column names, and (b) a specific `schema_migrations` row (`LEGACY_MIGRATION_VERSION`) is present — it does not verify that the *current* tables with those names were actually created by the legacy KB plugin itself. If an instance's migration history still carries that marker (e.g. after the legacy plugin was removed/replaced) and a different plugin happens to reuse the same generic table/column names, the two conditions coincidentally line up and the check passes.
- Note: the actual import (`run!`) was deliberately NOT executed against this foreign data in this test, to avoid corrupting it — only the detection step was verified. The simple case (the three legacy tables simply absent) correctly returns `importable? = false` ("No legacy Knowledge Base data found"); this is specifically the name/column-collision + stale-marker combination that fails.

## Evidence

### Screenshot

- Not applicable — this is a backend detection-logic check (`RedminefluxKnowledgebase::LegacyImport.detect`), not something that manifests in the UI by itself; no screenshot was captured. See the Rails console output below instead.

### Console / log

```
$ bundle exec rails runner '
d = RedminefluxKnowledgebase::LegacyImport.detect
puts "importable?: #{d.importable?}"
puts "message: #{d.message.inspect}"
'
importable?: true
message: nil
```

- DB setup used for this check: `spaces` table recreated with columns `id, name, project_id, storage_quota_mb, owner_plugin` (owner_plugin = 'some_other_unrelated_plugin'); `knowledgebases` table recreated with columns `id, title, content, project_id, space_id, parent_id, serial, created_by, owner_plugin`; `version_controls` recreated with `id, page_id, content, updated_by, owner_plugin` — all populated with data clearly unrelated to Knowledge Base content, while the Redmine instance's `schema_migrations` still contained the `20230228055942-redmineflux_knowledgebase` row from the real legacy plugin's earlier (now-removed) installation.

## Retest

- Date: 2026-12-16
- Build retested: new plugin build provided by Sheetal Sharma (`redmineflux-knowledgebase-master (1).zip`, dropped 2026-12-16 14:21), `RELEASE_NOTES.md` cites fix **rkb-104 (#132834)**.
- Method: full live rebuild of the sandbox. After the real legacy data was imported and verified (BUG-RKB-002/004 retests), dropped the real `spaces`/`knowledgebases`/`version_controls` tables and recreated them as a decoy "unrelated plugin"'s tables (same names/columns, `owner_plugin='some_other_unrelated_plugin'`, content deliberately NOT Editor.js JSON), while the real `schema_migrations` marker `20230228055942-redmineflux_knowledgebase` (confirmed present via direct query) was still in place — exactly the original bug's precondition.
- Result: `RedminefluxKnowledgebase::LegacyImport.detect` now returns `importable?: false`, with message: `"Tables named like the legacy Knowledge Base plugin exist, but knowledgebases.content is not the legacy plugin's Editor.js data — skipped, nothing was changed. If they are the legacy plugin's tables, run: ... CONFIRM_LEGACY=1"`. The importer now correctly refuses instead of the old `importable?: true, message: nil`.
- Also source-verified: `legacy_import.rb` adds a new `foreign_content_table`/`editorjs_document_or_blank?` check (C5), with a code comment citing "rkb-104, #132834: a stale migration row alone is not proof."
- **CONFIRMED FIXED.**

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): —
