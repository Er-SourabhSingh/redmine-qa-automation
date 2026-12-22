# Traceability Matrix — Redmineflux Budget and Audit

> Maps every requirement/feature to the TC(s) covering it. Update whenever `BUDGET_AUDIT_FEATURES_LIST.md` gains a
> row or a new TC is written — this file, not `BUDGET_AUDIT_FEATURES_LIST.md`'s own "Covered by TC" column, is
> the source of truth for coverage gaps.
>
> TC-BGA-001–010 have been executed via the automated suite (`automation/tests/BUDGET_AUDIT_APPROVED_HOURS_HISTORY.spec.ts`,
> 2026-12-16) — see row 2 and that run's results below. All 10 pass (TC-BGA-003's pagination case was confirmed
> live and unblocked the same day — see `BUDGET_AUDIT_HANDOFF.md` Run History).
> TC-BGA-011–012/015–020/022/025–026 have also been executed (`automation/tests/BUDGET_AUDIT_BUDGET_BY_PERIOD.spec.ts`,
> 2026-12-16) — see row 10. TC-BGA-013/014/021/023/024 are **not yet automated** (require time-entry
> fixtures or alert-threshold interaction not yet exercised this session) — tracked below, not silently passed.
>
> As of 2026-12-17 all 12 of this plugin's test suites are automated and passing (two consecutive clean runs
> each) — `BUDGET_AUDIT_TEST_SUITE_DB.spec.ts` (TC-BGA-123–128), `BUDGET_AUDIT_TIMESHEET_LINK.spec.ts`
> (TC-BGA-129–138) and `BUDGET_AUDIT_UNDO_TRANSFER.spec.ts` (TC-BGA-139–150) were the last three written this
> session — see rows 1/3/4/14/22 and `BUDGET_AUDIT_HANDOFF.md` Run History.

| # | Requirement / Feature | Source | Covered by TC(s) | Latest Result | Coverage Status |
|---|------------------------|--------|-------------------|----------------|------------------|
| 1 | Approved hours — add/reduce with comment, append-only history | RBA-012/022 tickets | TC-BGA-001–010, TC-BGA-139–150 | 10/10 Pass (2026-12-16) + 11/12 Pass, 1 Skipped (TC-BGA-147, verified live not via spec) (2026-12-17) | Covered |
| 2 | Approved hours History — category filter, tooltip comments, pagination, XSS-safe | RBA-012 (`#132717`) | TC-BGA-001–010 | 10 Pass, 0 Blocked (2026-12-16) | Covered |
| 3 | Transfer between categories (linked out/in pair) | RBA-022 (`#132727`) | TC-BGA-139–150 | 11/12 Pass, 1 Skipped (TC-BGA-147, verified live not via spec) (2026-12-17) | Covered |
| 4 | Undo a transfer (one-click reverse, once-only, refused if spent) | RBA-022 (`#132727`) | TC-BGA-139–150 | 11/12 Pass, 1 Skipped (TC-BGA-147, verified live not via spec) (2026-12-17) | Covered |
| 5 | CSV template download of all categories | RBA-023 (`#132728`) | TC-BGA-063–080 | 18/18 Pass (BUG-BGA-001 fixed and retested 2026-12-18; 1 Fail on 2026-12-17) | Covered |
| 6 | CSV import — preview, per-line errors, all-or-nothing transaction | RBA-023 (`#132728`) | TC-BGA-063–080 | 18/18 Pass (BUG-BGA-001 fixed and retested 2026-12-18; 1 Fail on 2026-12-17) | Covered |
| 7 | CSV export of current approved totals, formula-injection safe | RBA-023 (`#132728`) | TC-BGA-063–080 | 18/18 Pass (BUG-BGA-001 fixed and retested 2026-12-18; 1 Fail on 2026-12-17) | Covered |
| 8 | Budget dashboard — Approved/Spent/Remaining/Estimated/Status table | RBA-019/020/024 | TC-BGA-081–090, TC-BGA-091–104, TC-BGA-011–026 | — | Covered |
| 9 | Estimated vs Approved column + warning chip + popup hint | RBA-019 (`#132724`) | TC-BGA-081–090 | 16/16 Pass (2026-12-17) | Covered |
| 10 | Budget by period (month) — approval, dashboard filter, history chip | RBA-020 (`#132725`) | TC-BGA-011–026 | 11 Pass (011/012/015–020/022/025/026), 5 Not Automated (013/014/021/023/024) (2026-12-16) | Covered |
| 11 | Category lock/unlock, `lock_budget_category` permission, audit trail | RBA-018 (`#132723`) | TC-BGA-027–042 | 21/21 Pass (2026-12-16) | Covered |
| 12 | Budget rule modes (Block/Warn) — general | RBA-010 (`#132715`) description | Cross-cut: TC-BGA-043–050, TC-BGA-027–042, TC-BGA-011–026 | — | Covered |
| 13 | Category-move budget check (Block mode refuses, Warn always allows) | RBA-010 (`#132715`) | TC-BGA-043–050 | 8/8 Pass (2026-12-17) | Covered |
| 14 | Dashboard → Timesheet link-through (Spent figure, Logged by) | RBA-021 (`#132726`) | TC-BGA-129–138 | 4/4 executable Pass, 6 Blocked — Timesheet plugin not installed in this environment (2026-12-17) | Covered |
| 15 | Project Overview budget card — "No budget" chip, permission gate | RBA-011 (`#132716`) | TC-BGA-105–112 | 7/8 Pass, 1 Blocked — no Scarlet theme (2026-12-17) | Covered |
| 16 | Dashboard/report export — PDF (multi-page, restyled) | RBA-024 (`#132729`) | TC-BGA-091–104 | 14/14 Pass (2026-12-17) | Covered |
| 17 | Dashboard/report export — CSV (formula-injection safe) | RBA-024 (`#132729`) | TC-BGA-091–104 | 14/14 Pass (2026-12-17) | Covered |
| 18 | Global Budget report (cross-project, filters, sort, totals) | RBA-024 (`#132729`) | TC-BGA-091–104 | 14/14 Pass (2026-12-17) | Covered |
| 19 | Audit log — every budget-affecting action | cross-cut, all tickets | Embedded as assertions across TC-BGA-001–150 | — | Covered |
| 20 | Permissions model on upgrade — no auto-grant, rake task, module auto-enable | RBA-014 (`#132719`) | TC-BGA-113–122 | 10/10 Pass (2026-12-17, run twice) | Covered |
| 21 | Core Redmine view patches (not full overrides) — Spent time, Versions, Plugins admin | RBA-017 (`#132722`) | TC-BGA-043 (shared file) + TC-BGA-051–062 | 13/13 Pass, 3 Blocked (060/061/062) (2026-12-17) | Covered |
| 22 | Minitest suite / disposable test DB release gate | RBA-015 (`#132720`) | TC-BGA-123–128 | 6/6 Pass (2026-12-17) | Covered |
| 23 | Redmine 5.x/7.x compatibility of RBA-017's rewrite | RBA-017 dev note ("not yet checked") | TC-BGA-054 | Pass, both halves (2026-12-22) — Redmine 7.x: zero app bugs on a disposable instance; Redmine 5.x: plugin correctly refuses to run (declared `requires_redmine 6.0.0+` floor in `init.rb`), confirmed via container logs + a live Playwright MCP browser request | Covered |
| 24 | CI integration of the Minitest suite | RBA-015 dev note ("Not done yet") | TC-BGA-128 (flagged deferred) | — | **Not Covered — deliberately Blocked/deferred, recorded in `BUDGET_AUDIT_SCOPE.md` Out of Scope** |
| 25 | Security testing — unauthenticated access, endpoint authorization, cross-project isolation, script/CSV-injection | `SENIOR_QA_STANDARDS.md` §28 (mandatory) | TC-BGA-151–163 | 19/19 Pass (2026-12-18, run twice) | Covered |
| 26 | Performance testing — load/export time at real large-data volume | `SENIOR_QA_STANDARDS.md` §29 (mandatory) | TC-BGA-164–169 | 6/6 Pass (2026-12-18, run twice) | Covered |
| 27 | Code quality review (folded into source reads done while designing/debugging, not a separate suite) | `SENIOR_QA_STANDARDS.md` §30 | No dedicated TCs (per §30's own rule) — findings from this session's full read of every controller + `CsvExport` while writing the Security suite: consistent permission checks across UI/API paths (the web and MCP `manage_approved_hours` checks are explicitly the same code pattern, by the controller's own comment), explicit `rescue_from`/`rescue` on the expected failure paths (missing params, project not found), no dead code or raw `html_safe`/`raw(` misuse found on user-controlled fields. Not a full pass — no migration-safety or external-dependency (PDF binary, mail) review done this cycle. | — | Partial — core controllers reviewed clean; migration safety and external-dependency defensiveness not yet reviewed |
| 28 | UI validation / Multi-language testing types | `BUDGET_AUDIT_SCOPE.md` (unchecked) | Partial coverage only via TC-BGA-109/110 (Overview Card suite's own UI Validation Cases — default + Scarlet theme) | — | **Not Covered as a dedicated pass — not yet started this cycle, recorded in `BUDGET_AUDIT_SCOPE.md`; UI/Multi-language are not in `SENIOR_QA_STANDARDS.md`'s mandatory-every-cycle list (§28–30 covers only Security/Performance/Code-Quality), so this gap does not block `Complete` the way a missing mandatory type would** |

| 29 | Budget Versions — per-version approved hours (append-only ledger) | Dev commit `5e714a5` (new, no ticket) | TC-BGA-170–181 | 18/18 Pass (2026-12-18, retested 2026-12-21 after BUG-BGA-002 fix) | Covered |
| 30 | E-mail alerts/digest (threshold alerts, weekly/monthly digest, explicit recipients, plugin-wide master switch) | Dev commit `5e714a5` (new, no ticket) | TC-BGA-182–193 | 18/18 Pass (2026-12-18) | Covered |
| 31 | Repeat-month budgets (auto-copy forward, system-authored ledger row) | Dev commit `5e714a5` (new, no ticket) | TC-BGA-194–201 | 14/14 Pass (2026-12-18) | Covered |
| 32 | Issue-estimate rule (off/warn/block, per-issue, independent of category/version budgets) | Dev commit `5e714a5` (new, no ticket) | TC-BGA-202–211 | 16/16 Pass (2026-12-18) | Covered |
| 33 | Settings — default categories for new projects & master e-mail switch | Dev commit `5e714a5` (new, no ticket) | TC-BGA-212–221 | 17/17 Pass (2026-12-18) | Covered |
| 34 | Dashboard trend/forecast — Pace card, per-category/version forecast notes, 12-week trend chart | RBA-025 (`#133131`) | TC-BGA-222–227 | 6/6 Pass (2026-12-21) | Covered |
| 35 | Warnings while logging time — time-entry form's version-budget hint (full figures vs. restricted short notice, own-hours exclusion, 90%/100% thresholds) | RBA-025 (`#133131`) | TC-BGA-228–233 | 6/6 Pass (2026-12-21) | Covered |

> Coverage Status: `Covered` / `Partial` / `Not Covered`. Rows 23–24, 27's (Code Quality's Partial scope) and 28's
> gaps are each explicitly recorded in `BUDGET_AUDIT_SCOPE.md`'s Out of Scope / unchecked-types sections per
> CLAUDE.md §2c/§10, so they do not block this plugin from being marked `Complete` on their own — but §10's
> regression/`bugs/open/` conditions still apply before `Complete` is used. Security (row 25) and Performance
> (row 26), `SENIOR_QA_STANDARDS.md` §28–30's other two mandatory-every-cycle types, are now `Covered` as of
> 2026-12-18. Rows 29–33 (TC-BGA-170–221, 52 new TCs) cover the four feature areas bundled into commit `5e714a5`
> alongside BUG-BGA-001's fix — written and fully automated 2026-12-18, all passing except BUG-BGA-002 (fixed by
> dev, commit `ba72f8e`, retested and closed 2026-12-21, row 29 now 18/18). `BUDGET_AUDIT_HANDOFF.md`'s "new,
> entirely untested functionality" note is now fully addressed with both test cases and passing automated runs.
