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

## Legacy Migration (#125673) — rehearsed 2026-12-15, retested fixed 2026-12-16

- **All 3 bugs below are now CONFIRMED FIXED** (dev build with fixes rkb-104/105/106, retested 2026-12-16).
  Production ticket #125673 itself is Done/100%. Kept here as useful background on the import's mechanics.
- The legacy-data import (`RedminefluxKnowledgebase::LegacyImport`) decides whether to run based on table/column
  presence plus a `schema_migrations` marker (`20230228055942-redmineflux_knowledgebase`) **and now also**
  (rkb-104 fix) samples the content of `knowledgebases`/`version_controls` to confirm it's genuine Editor.js
  data (`foreign_content_table`/`editorjs_document_or_blank?`) — an unrelated plugin's same-named tables are
  now correctly refused instead of silently imported (was BUG-RKB-003, High).
- The migration's post-run summary now reports `"N file link(s) (X in content, Y in Files list)"` — counts file
  links from both the in-content "attaches" blocks and the separate Files list (was BUG-RKB-002, undercounted to
  `0 file link(s) listed`, fix rkb-106).
- Script-tag sanitization (`rf_knowledgebase_content_sanitizer.rb`) now drops `script`/`style`/`template` tags
  **together with their inner content** via a `DropCodeElements` module (was BUG-RKB-004: the tag was unwrapped
  but its inner text survived as visible plain text, fix rkb-105).
- All 10 of #125673's acceptance criteria PASS: idempotent re-run, rollback, fresh-install/existing-v7-install
  no-op, cross-plugin isolation, no stray emails, no WordPress push, Redmine 7.0 + MySQL compatibility.
- **Legacy plugin UI is flaky on this Redmine 6.0-bookworm build** — the old plugin's "Add Space"/"Add Page"
  modal JS throws console errors and never toggles the modal's visibility (stuck at `visibility: hidden`,
  `opacity: 0.4`). Worked around during the 2026-12-16 retest by seeding legacy rows directly via `rails runner`
  against the legacy schema (`Spaces`/`Knowledgebase`/`VersionControl` models, matching the real migration
  column set) instead of fighting the UI — faster and just as faithful, since those are plain `ActiveRecord::Base`
  models with no validations. Worth remembering for any future retest on this plugin: don't burn time on the
  legacy UI here, seed directly.
- `docker exec ... rails runner` on this image needs `-e SECRET_KEY_BASE=<value>` passed explicitly (the
  container's own `REDMINE_SECRET_KEY_BASE` env var is translated into Rails config by the entrypoint script,
  which `docker exec` bypasses) — otherwise it fails with "Missing secret_key_base".
- Sandbox used for the retest: `C:\knowledgebase_legacy_migration_125673` (rebuilt from scratch — Docker volumes
  had been wiped during the prior session's cleanup). Old-plugin source:
  `C:\Users\dell\Downloads\redmineflux-knowledgebase-archive-master-old\redmineflux_knowledgebase`. New-plugin
  source used for the retest: `C:\Users\dell\Downloads\redmineflux-knowledgebase-master (1)\redmineflux_knowledgebase`
  (the build Sheetal Sharma dropped 2026-12-16).
