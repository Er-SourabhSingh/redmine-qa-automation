# Features List — Redmineflux Budget and Audit

> This file must be read before writing any test case. It defines the full feature scope for test coverage.
> Built from production tickets RBA-010/011/012/014/015/017/018/019/020/021/022/023/024 (Release 7.0.0 cycle).
> "Covered by TC" is a quick pointer only — `BUDGET_AUDIT_TRACEABILITY_MATRIX.md` is the source of truth per
> CLAUDE.md §2c.

## Feature List

| # | Feature | Description | Covered by TC |
|---|---------|-------------|---------------|
| 1 | Approved hours — add/reduce | Adjust a category's approved hours with a comment; append-only history row | TC-BGA-139–150 (Undo suite covers add/transfer baseline) |
| 2 | Approved hours — History table | Category filter, shortened+tooltip comments, kind chips, pagination keeps filter, XSS-safe comment rendering | TC-BGA-001–010 |
| 3 | Transfer between categories | Linked transfer-out/transfer-in history pair | TC-BGA-139–150 |
| 4 | Undo a transfer | One-click reverse transfer, append-only, refused if already undone or receiving hours already spent, audited | TC-BGA-139–150 |
| 5 | CSV template download (all categories) | Category, current approved, hours_to_add columns | TC-BGA-063–080 |
| 6 | CSV import (bulk approve) | Preview with per-line errors, all-or-nothing transactional confirm, "Imported from CSV" comment | TC-BGA-063–080 |
| 7 | CSV export (current totals) | Formula-injection-safe CSV of current approved totals | TC-BGA-063–080, TC-BGA-091–104 |
| 8 | Budget dashboard (per project) | Approved/Spent/Remaining/Estimated/Status table per category | TC-BGA-081–090, TC-BGA-105–112 |
| 9 | Estimated vs Approved column + warning | "Estimated (h)" column, "Estimate above approved" chip + summary note, hint in Add Approved Hours popup | TC-BGA-081–090 |
| 10 | Budget by period (month) | Optional month on an approval; period-scoped approved/spent/remaining; Period filter on dashboard; history period chip | TC-BGA-011–026 |
| 11 | Category lock / unlock | Refuses new/edited time entries and issue-moves-in while locked; `lock_budget_category` permission; audited with reason | TC-BGA-027–042 |
| 12 | Budget rule modes (Block/Warn) | Project setting controlling whether over-budget actions are refused or just flagged | TC-BGA-043–054 (category-move angle); cross-cut throughout |
| 13 | Category-move budget check | Block mode refuses moving an issue with logged time into an under-budgeted category; Warn always allows + flags | TC-BGA-043–054 |
| 14 | Dashboard → Timesheet link-through | Spent figure and "Logged by" member names link to filtered Spent-time list; permission/plugin-gated plain-text fallback | TC-BGA-129–138 |
| 15 | Project Overview budget card | "No budget" red chip when approved=0 and spent>0; gated on `view_budget_dashboard` (per RBA-030 note inside RBA-011) | TC-BGA-105–112 |
| 16 | Dashboard/report export — PDF | Project dashboard PDF, global report PDF, multi-page for many categories, permission-gated (403) | TC-BGA-091–104 |
| 17 | Dashboard/report export — CSV | Category-table CSV, formula-injection-safe | TC-BGA-091–104 |
| 18 | Global Budget report (cross-project) | Summary cards, portfolio health bar, status filter, sortable columns, totals row | TC-BGA-091–104 |
| 19 | Audit log | Records every budget-affecting action incl. lock/unlock, undo, category-move refusal | cross-cut in every suite |
| 20 | Permissions model on upgrade | New permissions not auto-granted; `rake redmineflux_budget_and_audit:permissions` dry-run/APPLY/ROLES/PERMISSIONS grant tool; module auto-enabled via migration | TC-BGA-113–122 |
| 21 | Core Redmine view patches (not full overrides) | Spent-time "Estimated time" total column, Versions newest-first ordering, Admin→Plugins links open in new tab | TC-BGA-055–062 |
| 22 | Minitest suite / test infra | Full suite green on a disposable test DB; not a UI feature but a release gate | TC-BGA-123–128 |
| 23 | Budget Versions — per-version approved hours | `Budget > Versions` page; append-only ledger like category hours; form per shared version, comment required on change, no-op on resubmitting the same value | TC-BGA-170–181 |
| 24 | E-mail alerts/digest | Per-category/version/issue-estimate threshold alert e-mails (50/75/90/100%, de-duped via `AlertState`), weekly/monthly digest, explicit per-project opt-in recipients, plugin-wide master switch (`send_email`) hard-blocks all mailer paths | TC-BGA-182–193 |
| 25 | Repeat-month budgets | Per-project opt-in (`repeat_monthly`); auto-copies a category's last positive monthly budget forward to the new month, stops once reduced to 0, system-authored ledger row | TC-BGA-194–201 |
| 26 | Issue-estimate rule | Project-level `estimate_check` (off/warn/block) — block mode refuses a time entry that would push a leaf issue's logged hours past its own `estimated_hours`; warn mode fires a one-time crossing notice/e-mail instead; independent of category/version budgets | TC-BGA-202–211 |
| 27 | Settings — default categories & master e-mail switch | `/settings/plugin/redmineflux_budget_and_audit`: Built-in (13) vs "My own list" custom category editor applied only to brand-new projects; `send_email` checkbox | TC-BGA-212–221 |

## Notes

- Exact permission identifiers, the plugin's menu/sidebar structure ("Budget" icon sidebar: Dashboard / Approved
  hours / Category locks / Import-export / Budget rules), and whether period support is month-only or also
  version-based must be confirmed against the real installed plugin before `Covered` statuses in the
  Traceability Matrix are finalized — several TCs below are written against dev's own ticket text and will need
  a pass/correction once the environment exists.
