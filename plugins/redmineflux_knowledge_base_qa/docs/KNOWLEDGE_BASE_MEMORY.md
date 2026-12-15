# Plugin Memory — Redmineflux Knowledge Base Plugin

> Plugin-specific observations only. Global rules live in root MEMORY.md.

## Known Quirks

- The KB editor renders two separate toolbars for the same selection — a sticky (main) toolbar and a
  floating/bubble toolbar that appears lower on the page. These were out of sync on Font Size until rkb-103
  (PR #12, pulled 2026-11-26) — see "Confirmed Working" below; this is now fixed, not an open quirk.
- Font Family is still applied via the legacy `<font face="...">` tag, not CSS — unlike Font Size, which was
  migrated to real inline `font-size` CSS (with backward-compat rendering for pre-existing legacy `<font size="n">`
  content). Not a bug against #119878's own scope (that ticket only mandated the Size migration), but worth a
  follow-up ticket if full consistency is wanted.

## Confirmed Working

- Heading / Font Family / Font Size dropdowns no longer show a blank placeholder option — confirmed 2026-11-24.
- Font Size is a real numeric point-size control (8–48pt presets), applied via inline CSS, with correct reload
  persistence and correct backward-compatible rendering of legacy `<font size="n">` markup — confirmed 2026-11-24.
- Sticky/floating toolbar Font Size sync (rkb-103, PR #12) — confirmed fixed 2026-11-26: both toolbars now read
  and update together without needing to reselect text, text selection survives a size/Heading change (it used
  to be dropped, which was the actual root cause), and legacy `<font>` content still renders/reads correctly
  with no regression. BUG-RKB-001 / production #119878 closed, all 7 acceptance criteria now PASS.

## Recurring Issues

- (none recorded yet beyond BUG-RKB-001 above)

## Environment Notes

- Vendor KB source: https://www.redmineflux.com/knowledge-base/plugins/knowledge-base-plugin/
- KB ingested 2026-09-15. Re-check the KB for revisions before each new cycle; the vendor revises these pages.

## Legacy Migration (#125673) — rehearsed 2026-12-15

- The legacy-data import (`RedminefluxKnowledgebase::LegacyImport`) decides whether to run based on table/column
  presence plus a `schema_migrations` marker (`20230228055942-redmineflux_knowledgebase`) — it does **not**
  check that those tables' data actually belongs to this plugin. If an unrelated plugin happens to create
  tables/columns with colliding names (`knowledgebases`, `spaces`, `version_controls`) while that stale marker
  is still present, `detect` reports `importable?: true` with no warning — this is BUG-RKB-003 (High), not yet
  fixed. Keep this in mind before ever running the real migration against a server with unknown prior plugin
  history.
- The migration's own post-run summary undercounts migrated file attachments (BUG-RKB-002) — don't trust the
  "N file link(s) listed" count as a completeness check; verify by spot-checking actual attachment downloads
  instead.
- Script-tag sanitization strips the `<script>...</script>` wrapper itself but leaves the inner text content
  behind verbatim (BUG-RKB-004) — the migration is safe from execution (no JS runs), but the literal source text
  of what used to be inside the tag ends up visible in the migrated page body.
- All 10 of #125673's acceptance criteria otherwise PASS: idempotent re-run, rollback, fresh-install/existing-
  v7-install no-op, cross-plugin isolation (except the above `spaces`-table collision caveat), no stray emails,
  no WordPress push attempted during migration. Verified on Redmine 6.0 (Postgres), 7.0, and MySQL.
- Sandbox stacks used (now torn down, Docker-wise): `C:\knowledgebase_legacy_migration_125673` (main 10-point
  pass), `C:\kb_migration_r7_test` (Redmine 7.0), `C:\kb_migration_mysql_test` (MySQL). Old-plugin source:
  `C:\Users\dell\Downloads\redmineflux-knowledgebase-archive-master-old\redmineflux_knowledgebase`. New-plugin
  source: `C:\Users\dell\Downloads\redmineflux-knowledgebase-master\redmineflux_knowledgebase`.
