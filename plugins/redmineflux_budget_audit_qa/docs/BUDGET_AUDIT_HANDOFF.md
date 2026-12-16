# Handoff — Redmineflux Budget and Audit

## Last Session

- Date: 2026-12-16
- Redmine Version: Redmine 6.0-bookworm (Docker, `budget-audit-redmine6-redmine-custom:latest`)
- Environment: `C:\budget-audit-redmine` — local Docker Compose (Redmine on `localhost:3020`, Postgres 16-alpine
  on `localhost:5450`), plugin cloned fresh on `development` branch, commit `d85a8eb`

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

- `BUDGET_AUDIT_USER_GUIDE.md` is now live-verified for: Getting Started, Key Screens (Dashboard, Approved
  hours, Category locks, Import/export intro, Budget rules, Budget audit log), Workflow 1 (Approve hours),
  Workflow 2 (Transfer + Undo), Workflow 3 (Lock — full cycle including unlock and enforcement), Workflow 6
  (Block-mode category move, both the refusal and the success path).
- Still **not** live-verified (ticket-text-derived only): Workflow 3b's rule-enforcement behavior beyond the
  default Block/Shared-pool/alerts-on state (Warn mode, Hard/Soft quota, alert firing at thresholds), Workflow 4
  (CSV import/export preview+confirm+error-listing), Workflow 5 (exports, global Budget report contents),
  Workflow 6's Warn-mode counterpart (under-budget move always succeeding), Project Overview card, Spent time
  "Estimated time" column, Administration → Plugins new-tab link, Administration → Roles and permissions
  heading (no non-default role exists yet on this instance to check permission names against).
- Every TC in `testcases/` is still authored but **unexecuted** — no Playwright spec exists yet.

## Blockers

- None currently — the Docker instance exists and is reachable (`http://localhost:3020`). Remaining blocker for
  full TC execution: a role with Budget and Audit permissions and at least one non-admin user/membership must
  be provisioned before permission-boundary TCs (and the Roles-and-permissions heading check) can be run.

## Next Session Start Point

1. Finish the live UI walkthrough's open items (listed under "In Progress" above): unlock a category and
   confirm the time/move-refusal enforcement message on a locked category; exercise Budget rules' Block vs
   Warn and quota/alert behavior; walk Import/export's preview+confirm+error flow; walk the global Budget
   report and PDF/CSV exports; test a category-move in Block mode. Fold findings into `BUDGET_AUDIT_USER_GUIDE.md`.
2. Create at least one non-admin role with the Budget and Audit permission set (Administration → Roles and
   permissions → Budget and Audit heading) and a project membership, to unblock permission-boundary TCs.
3. Update `BUDGET_AUDIT_SCOPE.md`'s Environment field (currently says "Not yet provisioned") to point at
   `C:\budget-audit-redmine` / `localhost:3020`.
4. Scaffold `automation/tests/*.spec.ts` per suite and begin automation-first execution per `CLAUDE.md` §13,
   starting with `BUDGET_AUDIT_APPROVED_HOURS_HISTORY.md` (TC-BGA-001) and proceeding suite by suite.
5. Record each TC's result in this file's Run History and in `BUDGET_AUDIT_TRACEABILITY_MATRIX.md`.
6. Perform the still-unchecked mandatory testing types (Security, Performance, Code Quality — `SCOPE.md`) once
   functional/permission/negative coverage has a first pass.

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
