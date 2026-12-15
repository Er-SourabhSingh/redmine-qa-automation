# Handoff — Redmineflux Knowledge Base Plugin

## Last Session

- Date: 2026-12-15
- Redmine Version: 6.0-bookworm / 7.0 / MySQL (3 isolated Docker sandboxes, see below)
- Environment: Local Docker (Postgres for the main + MySQL sandboxes; dedicated MySQL sandbox separately)

## Completed This Session

- Full rehearsal of production ticket #125673 ("Knowledgebase: Automatically migrate old Knowledge Base data
  (v1.0.4) to the new plugin during upgrade") across 3 isolated sandboxes:
  - `C:\knowledgebase_legacy_migration_125673` (Redmine 5.1→6.0, Postgres) — built a Redmine 5.1 instance,
    seeded rich legacy KB v1.0.4 data via the real old-plugin UI (spaces, pages, block types, attachments,
    mentions, issue links, versions), swapped in the new v7.x plugin, ran `rake redmine:plugins:migrate`, then
    tested all 10 of the ticket's acceptance criteria one at a time: idempotency (re-running the migration is a
    safe no-op), raw-HTML script sanitization, rollback, fresh-install no-op, existing-v7-install no-op,
    cross-plugin `spaces`-table isolation, no stray emails sent, no WordPress push attempted.
  - `C:\kb_migration_r7_test` — same migration rehearsed against Redmine 7.0 for version compatibility.
  - `C:\kb_migration_mysql_test` — same migration rehearsed against MySQL instead of Postgres.
- All 10 acceptance criteria ultimately PASS, but found **3 new bugs** along the way:
  - **BUG-RKB-002** (Low) — migration summary under-counts file attachments ("0 file link(s) listed" even when
    a file genuinely migrated and is downloadable).
  - **BUG-RKB-003** (High) — legacy-data detection can misidentify an unrelated plugin's tables as legacy KB
    data when table/column names collide and a stale `schema_migrations` marker is still present (real
    `run!` import deliberately NOT executed against the foreign decoy data, to avoid corrupting it).
  - **BUG-RKB-004** (Low) — a raw-HTML `<script>` tag is stripped during migration but its inner text content
    is not removed, so the visible text (not an executable script) survives.
- Per explicit user instruction, before filing bugs: created one consolidated testcase on production (#132831,
  "Verify legacy v1.0.4 Knowledge Base data migration to new plugin during upgrade (#125673)") documenting all
  10 acceptance-criteria sub-checks with inline PASS/FAIL verdicts, added it to the "Knowledge Base plugin"
  suite (#267), created Run #746 ("#125673 - Legacy KB v1.0.4 to new plugin migration rehearsal", environment
  "Win + Chrome + Ver6", state In Progress) with that one testcase, assigned to Sourabh Singh. Then reported all
  3 bugs via `report_defect` (linked to testcase #132831/run #746/suite #267) — production #132833 (Low),
  #132834 (High), #132835 (Low). Fixed a subject-formatting mistake on #132835 caused by unnecessary manual
  HTML-entity escaping (`&lt;script&gt;` saved literally instead of `<script>`), corrected via `update_issue`.
  Later added the `BUG-RKB-NNN:` prefix to all 3 production subjects (per explicit user follow-up request) to
  match this repo's local bug-ID convention.
- Created local repo-format bug files `bugs/open/BUG-RKB-002.md`/`003.md`/`004.md` per `CLAUDE.md` §5, updated
  `bugs/_index.md` with all 3 production issue IDs, committed and pushed to `origin/master` (commit `1ca61eb1`).
- Cleaned up all 3 sandbox Docker stacks and their named volumes (`docker compose down -v` each, verified zero
  containers/volumes remain for `kb-legacy-migration`, `kb-r7-test`, `kb-mysql-test`).
- Deleted 18 loose scratch `kb-*.png` screenshots that had been left at the repo root during testing (not in the
  proper `screenshots/<BUG-ID>/` convention).

## In Progress

- Everything else in `testcases/` (the 205 authored TCs from the 2026-09-15 session) remains unexecuted.

## Blockers

- The 3 sandbox project folders remain on disk and need manual deletion (a Claude Code built-in safety check
  blocked automated `rm -rf` on paths directly under `C:\`): `C:\knowledgebase_legacy_migration_125673`,
  `C:\kb_migration_r7_test`, `C:\kb_migration_mysql_test`. Their Docker containers/volumes are already fully
  cleaned up — only the on-disk folders themselves remain, safe to delete manually any time.

## Next Session Start Point

- 3 open bugs from this session (BUG-RKB-002/003/004) need developer fixes and retest once addressed.
- Otherwise, continue with the installation/configuration suite, then the permissions suite (it provisions the
  roles the other suites assume), then the functional suites in file order — per the original plan.

## Open Bugs Found

- BUG-RKB-002 (Low, production #132833) — migration attachment-count under-report.
- BUG-RKB-003 (High, production #132834) — legacy-data misdetection on table/column name collision.
- BUG-RKB-004 (Low, production #132835) — `<script>` tag stripped but inner text survives.

## Run History

> One row per test run / regression pass.

| Date | Redmine Version | Environment | Tested By | Summary |
|------|-----------------|-------------|-----------|---------|
| 2026-09-15 | — | — | Claude | Authoring only — test cases written from the vendor KB, nothing executed. |
| 2026-11-24 | 6.0-bookworm | Local Docker, Postgres (localhost:3015) | Claude | Retested production #119878 (toolbar dropdown fixes) — 6/7 AC PASS, AC#6 (toolbar sync) FAIL. Filed BUG-RKB-001, reopened #119878 on production. |
| 2026-11-26 | 6.0-bookworm | Local Docker, Postgres (localhost:3015) | Claude | Final retest of #119878/BUG-RKB-001 after PR #12 (rkb-103) landed — all 7 of the developer's own retest steps PASS. 7/7 acceptance criteria now PASS. Closed BUG-RKB-001, production #119878 marked Done/100%. |
| 2026-12-15 | 5.1→6.0 / 7.0 / MySQL (3 isolated sandboxes) | Local Docker | Claude | Rehearsed production #125673 (legacy v1.0.4 → new plugin migration-on-upgrade) end-to-end — all 10 acceptance criteria PASS overall; found 3 new bugs (BUG-RKB-002/003/004), all reported to production (#132833/#132834/#132835), linked to testcase #132831/Run #746. Sandboxes' Docker resources cleaned up. |
