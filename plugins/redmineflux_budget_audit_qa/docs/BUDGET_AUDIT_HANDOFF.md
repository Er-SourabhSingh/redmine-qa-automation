# Handoff — Redmineflux Budget and Audit

## Last Session

- Date: 2026-12-16
- Redmine Version: N/A — plugin not yet installed anywhere in this repo
- Environment: N/A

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

## In Progress

- Plugin not yet installed/provisioned on any Redmine instance in this repo — every TC above is authored but
  **unexecuted**. First real session on this plugin must install it, correct REQUIREMENTS/USER_GUIDE against
  the real UI (menu names, exact permission identifiers, exact page paths were reconstructed from ticket text,
  not observed), and then execute the suites.

## Blockers

- No local/Forge Redmine instance with this plugin installed exists yet — needed before any TC can move past
  "authored" to a recorded PASS/FAIL/BLOCKED result.

## Next Session Start Point

1. Provision/clone the `redmineflux_budget_and_audit` plugin (branch `development`, latest commit `91e50fd`/
   `71968f3` per the tickets) onto a Redmine 6.x instance.
2. Walk the real UI against `BUDGET_AUDIT_USER_GUIDE.md` and correct any menu/path/permission-name mismatches
   found (flag corrections, don't silently rewrite history).
3. Scaffold `automation/tests/*.spec.ts` per suite and begin automation-first execution per `CLAUDE.md` §13,
   starting with `BUDGET_AUDIT_APPROVED_HOURS_HISTORY.md` (TC-BGA-001) and proceeding suite by suite.
4. Record each TC's result in this file's Run History and in `BUDGET_AUDIT_TRACEABILITY_MATRIX.md`.
5. Perform the still-unchecked mandatory testing types (Security, Performance, Code Quality — `SCOPE.md`) once
   functional/permission/negative coverage has a first pass.

## Open Bugs Found

None yet — no execution has happened.

## Run History

> One row per test run / regression pass. Replaces the old changelog.md.

| Date | Redmine Version | Environment | Tested By | Summary |
|------|-----------------|-------------|-----------|---------|
| 2026-12-16 | N/A | N/A | Claude (automated session) | Plugin scaffolded; 150 TCs authored across 13 suites from production tickets RBA-010–024. Zero execution — plugin not yet installed. |
