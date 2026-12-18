# Plugin Requirements — Redmineflux Budget and Audit

> Source: production tickets RBA-010/011/012/014/015/017/018/019/020/021/022/023/024 (ztflux project,
> `#132715`/`#132716`/`#132717`/`#132719`/`#132720`/`#132722`/`#132723`/`#132724`/`#132725`/`#132726`/`#132727`/
> `#132728`/`#132729`), all "In QA" against **Budget & Audit Plugin — Release 7.0.0**, branch `development`,
> plugin repo `redmineflux_budget_and_audit`. This doc will be corrected/expanded once the plugin is actually
> installed and the real UI is walked through — everything below is reconstructed from dev's own ticket
> descriptions and "Ready for QA" journal notes, not yet independently verified.

## Overview

A Redmine plugin that lets a project set an **approved-hours budget per issue category** and tracks **spent
hours** (from Redmine's own time entries) against it, with rules for what happens when spend approaches or
exceeds the approved amount. It layers on: a project Budget dashboard, a global cross-project Budget report, an
audit log of every budget-affecting action, approved-hours history (adjustments + transfers), CSV/PDF
import-export, category locking, per-period (monthly) budgets, and an estimated-vs-approved early warning.

## Key Features

1. **Approved hours per category** — add/reduce approved hours on an issue category, with a comment; every
   change is an append-only history row (RBA-012).
2. **Budget rule modes** — project-level rule "when hours exceed the approved hours": **Block** (refuse the
   time entry / category move) or **Warn** (allow, flag as over budget) (RBA-010).
3. **Transfers between categories** — move approved hours from one category to another as a linked pair of
   history rows (transfer out / transfer in); transfers can be **undone** once, which reverses them via a new
   append-only pair rather than editing history (RBA-022).
4. **CSV import/export of approved hours** — download a per-project CSV template of all categories, edit
   `hours_to_add` offline, upload for a previewed, all-or-nothing (transactional) bulk apply; also export the
   current approved totals as CSV (RBA-023).
5. **Budget dashboard (per project)** — table of categories with Approved / Spent / Remaining / Estimated /
   Status, a "Logged by" breakdown linking to Timesheet's Spent-time view, a Period filter, and Export to
   PDF/CSV (RBA-019, RBA-020, RBA-021, RBA-024).
6. **Global Budget report (cross-project)** — summary cards, portfolio health bar, status filter, sortable
   columns, totals row, exportable to PDF/CSV (RBA-024).
7. **Estimated vs Approved warning** — per-category "Estimated (h)" column (sum of that category's issues'
   estimated hours) with an "Estimate above approved" chip when estimated > approved; also surfaced inline in
   the Add Approved Hours popup (RBA-019).
8. **Budget by period** — an approval can optionally carry a calendar month; time logged in that month is
   checked/counted against the period's own budget instead of the category's running total; categories without
   periods are unaffected (RBA-020).
9. **Category lock** — a locked category refuses new/edited time entries on its issues and refuses issues being
   moved into it, in both Block and Warn rule modes; lock/unlock requires a separate `lock_budget_category`
   permission and is fully audited with an optional reason (RBA-018).
10. **Category-move budget check (Block mode)** — moving an issue with already-logged time into a category
    whose remaining approved hours can't cover that time is refused in Block mode (message states room left vs.
    hours to move); Warn mode always allows the move but logs/flags it (RBA-010).
11. **Project Overview card** — "Hours approved per category" summary card on the Redmine project Overview,
    gated on **View budget dashboard** permission; shows a red "No budget" chip instead of "—" when a category
    has spend but zero approved hours (RBA-011).
12. **Audit log** — records every budget-affecting action (approve/reduce hours, transfer, undo, lock/unlock,
    category-move refusals), who did it and when.
13. **Timesheet integration** — on the dashboard, the Spent figure and "Logged by" member names link to
    Redmine's/Timesheet's Spent-time list pre-filtered by project + category (+ user), shown only when the
    Timesheet plugin is installed and the viewer has "View spent time"; otherwise plain text (RBA-021).
14. **Permissions** — `manage_approved_hours`, `lock_budget_category`, `view_budget_dashboard`,
    `view_budget_audit_log`, `view_budget_report`, `manage_budget_rules` (exact names to confirm against the
    installed plugin). New permissions are **not** auto-granted to existing roles on upgrade; a rake task
    (`redmineflux_budget_and_audit:permissions`) offers a dry-run/APPLY grant, documented in upgrade notes
    (RBA-014). The plugin is also a project module (Settings → Modules), auto-enabled on existing projects by a
    migration.
15. **Core Redmine view touch points** — as of RBA-017, the plugin no longer fully overrides
    `timelog/index.html.erb`, `versions/index.html.erb` or `admin/plugins.html.erb`; instead it patches in: an
    "Estimated time" total column on Spent time (incl. grouped views), newest-version-first ordering on the
    Versions page, and plugin/author links on Administration → Plugins opening in a new tab.
16. **Budget Versions** (added in dev commit `5e714a5`) — `Budget > Versions` approves hours per shared version
    (sprint/release) instead of per category; append-only ledger exactly like category approved hours (comment
    required on any change, resubmitting the unchanged value is a silent no-op, `manage_approved_hours` gates
    both view and edit — there is no view-only access to this page).
17. **E-mail alerts/digest** (added in dev commit `5e714a5`) — threshold alert e-mails (50/75/90/100% of a
    category/version/issue-estimate) and a weekly/monthly project digest, gated by a per-project opt-in recipient
    list (nobody is a recipient by default) AND a plugin-wide master switch (`send_email`, Administration →
    Plugins → Configure) that hard-blocks every mailer path when off, regardless of any per-project setting.
    Alerts are de-duplicated by threshold level, not sent on every over-budget time entry.
18. **Repeat-month budgets** (added in dev commit `5e714a5`) — a per-project opt-in (`repeat_monthly`) that
    auto-copies a category's last positive monthly budget forward into a new month; stops once a category's
    budget is explicitly reduced to 0; the copied row is system-authored (no `updated_by`), not attributed to a
    user, but still goes through the normal audited ledger.
19. **Issue-estimate rule** (added in dev commit `5e714a5`) — a project-level setting (`estimate_check`:
    off/warn/block), independent of category/version budgets: compares a single leaf issue's own
    `estimated_hours` against the sum of time logged on that issue. Block mode refuses a time entry that would
    push logged hours past the estimate; warn mode allows it but fires a one-time crossing notice instead of
    blocking. Not to be confused with the existing category-level "Estimated vs Approved" dashboard chip
    (Feature 9 above), which is a different, non-blocking comparison.
20. **Settings — default categories & master e-mail switch** (added in dev commit `5e714a5`) —
    Administration → Plugins → Redmineflux Budget and Audit → Configure: choose "Built-in list" (13 fixed
    categories) or "My own list" (custom, ordered) as the category set a **brand-new** project gets at creation;
    existing projects are never touched. Also hosts the `send_email` master switch from Feature 17.

## Business Workflows

- **Set up a project's budget:** enable the module → create/confirm issue categories → approve hours per
  category (manually or via CSV import) → optionally set a budget rule mode → optionally lock categories that
  are finished/frozen.
- **Day-to-day spend tracking:** members log time on issues as normal; the dashboard/report/Overview card show
  Approved/Spent/Remaining/Estimated live; Block mode refuses entries or category moves that would breach a
  category's (or period's) remaining budget; Warn mode allows them and flags the category as over budget.
- **Correcting a mistake:** a wrong transfer is undone via one action instead of a manual reverse transfer.
- **Reporting outward:** a manager exports the dashboard or the global report as PDF/CSV to share with a client
  or management; exports respect the viewer's own permissions (e.g. member-level names only with "View spent
  time") and are safe against CSV formula injection.

## Permissions Matrix

| Action | Admin | Manager (manage_approved_hours) | Lock-only role | View-only role (view_budget_dashboard) | Non-member |
|--------|-------|---------|-----------|-----|------------|
| Approve / reduce hours | Yes | Yes | No | No | No (403) |
| Transfer hours / Undo transfer | Yes | Yes | No | No | No (403) |
| Lock / unlock a category | Yes | No (unless also granted) | Yes | No | No (403) |
| View dashboard | Yes | Yes (if also granted) | Yes (per RBA-023's "Category locks" journal) | Yes | No |
| View global Budget report | Yes | per `view_budget_report` | No | per permission | No |
| View audit log | Yes | per `view_budget_audit_log` | No | per permission | No |
| Import/export approved hours CSV | Yes | Yes (manage_approved_hours) | No | No | No (403) |
| Export dashboard/report PDF/CSV | Yes | per `view_budget_dashboard`/`view_budget_report` | No | Yes | No (403) |

> To correct once the plugin's real role/permission list is read from Administration → Roles and permissions →
> "Budget and Audit" section.

## Known Constraints

- Locking the **whole project** is explicitly out of scope (RBA-018) — only per-category locking exists.
- Scheduled/automatic locking is out of scope (RBA-018).
- Budget-by-period v1 supports **month** periods only (not version-based) per the RBA-020 "Ready for QA" note,
  though the original ticket text left version-vs-date as an open spec question — confirm which shipped.
- Alerts, quotas, transfers and undo all continue to operate on the category's normal (non-period) budget, even
  when period budgets are in use (RBA-020).
- The plugin targets Redmine 6.x; Redmine 5 and 7 behaviour for RBA-017's patch-based rewrite was explicitly
  **not yet checked** by dev at "Ready for QA" time — flag as a compatibility test gap, not an assumption.
- Hours are stored/compared in **hundredths of an hour** internally (confirmed in RBA-010's and RBA-023's notes)
  — exact-equality boundary cases should be tested at that precision, not whole/decimal hours only.
