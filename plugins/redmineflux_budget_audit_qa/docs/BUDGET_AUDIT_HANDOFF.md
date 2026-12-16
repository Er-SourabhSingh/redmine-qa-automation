# Handoff — Redmineflux Budget and Audit

## Last Session

- Date: 2026-12-16
- Redmine Version: Redmine 6.0-bookworm (Docker, `budget-audit-redmine6-redmine-custom:latest`)
- Environment: `C:\budget-audit-redmine` — local Docker Compose (Redmine on `localhost:3020`, Postgres 16-alpine
  on `localhost:5450`), plugin on `development` branch, pulled forward mid-session from commit `d85a8eb` to
  `2437c94` (picked up `76aeb94` RBA-034 and `2437c94` RBA-035), container restarted, no migration/regression
  issues

## Completed This Session

- Scaffolded the full plugin QA folder (docs/testcases/automation/bugs/screenshots/reports/logs) per
  `CLAUDE.md` §3, registered bug code `BGA` and added the plugin to `STATUS.md`.
- Fetched all 13 "In QA" Release 7.0.0 production tickets (RBA-010/011/012/014/015/017/018/019/020/021/022/
  023/024, ztflux `#132715`–`#132729`) and used them to write `BUDGET_AUDIT_REQUIREMENTS.md`,
  `BUDGET_AUDIT_FEATURES_LIST.md`, `BUDGET_AUDIT_USER_GUIDE.md`, `BUDGET_AUDIT_SCOPE.md` and
  `BUDGET_AUDIT_TRACEABILITY_MATRIX.md`.
- Authored all 13 test-case suite files (`testcases/BUDGET_AUDIT_*.md`), 150 test cases total
  (TC-BGA-001–150), covering positive, negative, permission-boundary and edge-case scenarios for every
  acceptance criterion in the 13 tickets. Verified the TC-ID sequence has zero duplicates and zero gaps.
- Built a fresh Docker Redmine 6 instance at `C:\budget-audit-redmine` specifically for this plugin (separate
  from the older, `master`-branch checkout at `C:\crux-redmine`), confirmed healthy, migrations applied
  cleanly (locks/transfer-group/period/module-auto-enable schema all present).
- Performed default Redmine configuration: corrected Host name to `localhost:3020`, enabled the REST API,
  aligned the admin password to the repo's `QA_CREDENTIALS.md` standard (`admin`/`12345678`).
- Walked the real plugin UI live (project "Budget QA", identifier `budget-qa`) and used it to correct
  `BUDGET_AUDIT_USER_GUIDE.md` against actual observed behavior — confirmed live: Add Approved Hours, Transfer
  hours + Undo (discovered the undo leaves 4 History rows, not 2), Category locks **full cycle** (lock → issue
  creation allowed → time logging refused with exact message → unlock → time logging succeeds), Budget rules
  page's three rule groups (the "Member quotas" and "In-app alerts" groups were previously undocumented), and
  Workflow 6's Block-mode category move (refusal message confirmed, then succeeded after approving enough
  hours, with a "Time moved" Budget audit log entry). Budget audit log's exact 11 Type filter values also
  confirmed. Also found and worked around an environment gap (fresh projects have no trackers enabled by
  default, unrelated to the plugin) and a live-only UI detail: the time-entry form shows a budget hint line
  regardless of lock state. See `BUDGET_AUDIT_USER_GUIDE.md`'s per-item "confirmed live" / "not yet exercised"
  annotations for exactly what is and isn't verified yet.

## In Progress

- `BUDGET_AUDIT_USER_GUIDE.md` is now **live-verified in full**: Getting Started, every Key Screen, and all 6
  Workflows, including Workflow 3b's Warn-mode rule enforcement, the full CSV import/export flow (all 5 error
  cases + success path), Workflow 6's Warn-mode move counterpart, the global Budget report and both CSV exports
  with confirmed 403 permission-gating, the Project Overview card, Spent time's grouped-view "Estimated time"
  total, and Administration → Roles' "Budget and Audit" permission heading (plus a 6th related permission,
  "View budget report (all projects)", found living under the stock "Project" group). One finding **corrected**
  the original ticket text: Administration → Plugins' new-tab behavior applies only to the plugin's vendor/
  homepage link (standard Redmine-core behavior for every plugin), not to its Configure link as the ticket
  implied.
- Narrower items still open (not blocking, see inline notes in the User Guide): Hard-limit/Soft-limit member-quota
  modes, the 50/75/90% alert thresholds firing individually (only 100% was observed as a side effect), and the
  PDF variant of either export (only CSV content was verified).
- Every TC in `testcases/` is still authored but **unexecuted** — no Playwright spec exists yet.

## Blockers

- None. The Docker instance exists and is reachable (`http://localhost:3020`). A non-default role ("No Budget
  Permissions", View Issues only) and a non-admin user (`noperm`/`Password123!`, member of `budget-qa` with that
  role) were created this session specifically to unblock permission-boundary testing — already used once, to
  confirm the 403s above, and reusable for the remaining permission-boundary TCs.

## Next Session Start Point

1. Scaffold `automation/tests/*.spec.ts` per suite and begin automation-first execution per `CLAUDE.md` §13,
   starting with `BUDGET_AUDIT_APPROVED_HOURS_HISTORY.md` (TC-BGA-001) and proceeding suite by suite — the User
   Guide is now fully live-verified, so there is no remaining blocker to starting this.
2. Record each TC's result in this file's Run History and in `BUDGET_AUDIT_TRACEABILITY_MATRIX.md`.
3. Perform the still-unchecked mandatory testing types (Security, Performance, Code Quality — `SCOPE.md`) once
   functional/permission/negative coverage has a first pass.
4. If a TC specifically needs Hard-limit/Soft-limit quota modes or the 50/75/90% alert thresholds individually,
   exercise those (still only ticket-text-derived, see the User Guide's Workflow 3b note) before relying on them.

## Open Bugs Found

None yet — no formal TC execution has happened. Two observations from the walkthrough that are **not** bugs
(documented to prevent future false-positive filing): the Dashboard's "Overall usage" panel showing "This
project has no categories yet." is a correct empty-state label when total approved hours is 0h, not a logic
error; and Transfer hours' "To category" dropdown not excluding the "From category" is a UX nit worth a
negative TC, not yet confirmed as a defect (the actual submit behavior for a same-category transfer is untested).

## Run History

> One row per test run / regression pass. Replaces the old changelog.md.

| Date | Redmine Version | Environment | Tested By | Summary |
|------|-----------------|-------------|-----------|---------|
| 2026-12-16 | N/A | N/A | Claude (automated session) | Plugin scaffolded; 150 TCs authored across 13 suites from production tickets RBA-010–024. Zero execution — plugin not yet installed. |
| 2026-12-16 (later same day) | Redmine 6.0-bookworm (Docker) | `C:\budget-audit-redmine`, localhost:3020, plugin `development`@`d85a8eb` | Claude (automated session) | Built Docker instance, did default config, walked real UI live (Add Approved Hours, Transfer+Undo, Category lock, Budget rules, Budget audit log) and corrected `BUDGET_AUDIT_USER_GUIDE.md` accordingly. No formal TC execution yet — this was a UI-walkthrough/doc-correction pass, not a Playwright run. |
| 2026-12-16 (continued, 3rd pass) | Redmine 6.0-bookworm (Docker) | `C:\budget-audit-redmine`, localhost:3020, plugin `development` pulled `d85a8eb`→`2437c94` mid-session | Claude (automated session) | Pulled 2 new commits into the plugin, restarted the container, re-ran the lock-enforcement regression (unaffected). Completed the live UI walkthrough: Category lock full cycle, Workflow 6 Block-mode move, full CSV import/export (all 5 errors + success), Workflow 3b Warn-mode rule enforcement, Workflow 6 Warn-mode move, global Budget report + both CSV exports, Project Overview card, Spent time grouped "Estimated time", Administration → Plugins (corrected a ticket-text error) and Roles and permissions heading. Created a non-default role + non-admin user and confirmed 403 on the dashboard and global report for it. `BUDGET_AUDIT_USER_GUIDE.md` is now fully live-verified; no formal TC execution yet. |
