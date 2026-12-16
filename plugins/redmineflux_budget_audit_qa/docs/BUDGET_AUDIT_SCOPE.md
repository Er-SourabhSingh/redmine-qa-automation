# Test Scope — Redmineflux Budget and Audit

## In Scope

- [x] Functional testing
- [x] Permission testing
- [x] Workflow testing
- [x] Negative testing
- [ ] UI validation
- [ ] Multi-language testing
- [ ] Security testing (mandatory — see `SENIOR_QA_STANDARDS.md` §28)
- [ ] Performance testing (mandatory — see `SENIOR_QA_STANDARDS.md` §29)
- [ ] Code quality review (mandatory — see `SENIOR_QA_STANDARDS.md` §30)

This cycle covers Release 7.0.0's 13 QA-ready tickets (RBA-010/011/012/014/015/017/018/019/020/021/022/023/024):
category lock, Block-mode category move, core view-override replacement, CSV import/export of approved hours,
Estimated-vs-Approved warning, PDF/CSV export of the dashboard and global report, Overview card "No budget"
chip, post-upgrade permissions grant tooling, the plugin's own Minitest suite, Timesheet link-through, approved
hours history filter/UI, undo-transfer, and budget-by-period. UI/Multi-language/Security/Performance/Code
Quality are **not yet checked off** — they still need an explicit pass once the plugin is installed and these
functional/permission/negative suites have a first execution; do not mark this plugin `Complete` while they
remain unchecked, per `SENIOR_QA_STANDARDS.md` §28–30.

## Out of Scope

- Locking the whole project (only per-category lock exists — RBA-018).
- Scheduled/automatic category locking (RBA-018).
- Version-based (as opposed to month-based) budget periods, unless the installed plugin turns out to support
  both — confirm on first execution (RBA-020 left this as an open spec question).
- Redmine 5.x and 7.x compatibility of the RBA-017 view-patch rewrite — dev explicitly flagged this as not yet
  checked; track as a known gap, not silently assumed to work.
- CI integration of the Minitest suite (RBA-015 explicitly left "not done yet").

## Redmine Version

Redmine 6.0-bookworm (Docker image tag `6.0-bookworm`), confirmed running as of 2026-12-16.

## Environment

`C:\budget-audit-redmine` — local Docker Compose stack, project name `budget-audit-redmine6`:
- Redmine: `http://localhost:3020` (container `budget-audit-redmine6-redmine-1`, custom image
  `budget-audit-redmine6-redmine-custom:latest`, built from a generic Redmine 6 + `build-essential` Dockerfile)
- Postgres: `localhost:5450` (postgres:16-alpine, container `budget-audit-redmine6-db-1`)
- Plugin: `plugins/redmineflux_budget_and_audit/`, branch `development`, commit `2437c94` (pulled 2026-12-16,
  up from the initial `d85a8eb`; pulled commits also included `76aeb94` "fix Projects list sort and lock the
  time entry budget check" (RBA-034) and `2437c94` "cleanup from the code audit" (RBA-035) — container was
  restarted after the pull and the lock-enforcement regression check (Workflow 3) was re-run and still passes)
- Admin credentials: `admin` / `12345678` (aligned to `QA_CREDENTIALS.md`'s repo-wide convention)
- REST API: enabled (Administration → Settings → API)
- **Provisioning note:** a fresh project has Budget and Audit auto-enabled (module) but **no trackers enabled**
  — enable at least Bug/Feature under Project → Settings → Issue tracking before any TC that creates an issue,
  or `/issues/new` 500s with Redmine's own "No tracker is associated to this project" message (not a plugin bug).

## Test Cycle

Release 7.0.0, QA cycle starting 2026-12-16 (date these test suites were authored from the production tickets,
ahead of the plugin actually being installed for execution).
