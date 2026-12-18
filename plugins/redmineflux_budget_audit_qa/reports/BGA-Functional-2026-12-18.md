# Redmineflux Budget and Audit — Functional Testing Report — 2026-12-18

> Sourced directly from `npx playwright test <spec> --reporter=line` runs against each of the 5 new spec files
> written this session for commit `5e714a5`'s new feature areas (budget versions, e-mail alerts/digest,
> repeat-month budgets, issue-estimate rule, and default-categories/master-e-mail-switch settings). Source read
> first (`alert_service.rb`, `rules.rb`, `digest.rb`, `recipients.rb`, `recipient.rb`, `repeater.rb`,
> `time_entry_patch.rb`, `project_patch.rb`) before any TC was written. This environment has `ActionMailer`
> deliveries globally disabled (`perform_deliveries: false`, confirmed via `rails runner`), so mailer-triggering
> behavior is verified against the underlying service-layer state (`AlertState`, `Digest.due?`,
> `BudgetAndAudit::Event` rows), not a live inbox.

## Test Case Execution

| TC ID | Result |
|-------|--------|
| TC-BGA-170 | Pass |
| TC-BGA-171 | Pass |
| TC-BGA-172 | Fail — see BUG-BGA-002 |
| TC-BGA-173 | Pass |
| TC-BGA-174 | Pass |
| TC-BGA-175 | Pass |
| TC-BGA-176 | Pass |
| TC-BGA-177 | Pass |
| TC-BGA-178 | Pass |
| TC-BGA-179 | Pass |
| TC-BGA-180 | Pass |
| TC-BGA-181 | Pass |
| TC-BGA-182 | Pass |
| TC-BGA-183 | Pass |
| TC-BGA-184 | Pass |
| TC-BGA-185 | Pass |
| TC-BGA-186 | Pass |
| TC-BGA-187 | Pass |
| TC-BGA-188 | Pass |
| TC-BGA-189 | Pass |
| TC-BGA-190 | Pass |
| TC-BGA-191 | Pass |
| TC-BGA-192 | Pass |
| TC-BGA-193 | Pass |
| TC-BGA-194 | Pass |
| TC-BGA-195 | Pass |
| TC-BGA-196 | Pass |
| TC-BGA-197 | Pass |
| TC-BGA-198 | Pass |
| TC-BGA-199 | Pass |
| TC-BGA-200 | Pass |
| TC-BGA-201 | Pass |
| TC-BGA-202 | Pass |
| TC-BGA-203 | Pass |
| TC-BGA-204 | Pass |
| TC-BGA-205 | Pass |
| TC-BGA-206 | Pass |
| TC-BGA-207 | Pass |
| TC-BGA-208 | Pass |
| TC-BGA-209 | Pass |
| TC-BGA-210 | Pass |
| TC-BGA-211 | Pass |
| TC-BGA-212 | Pass |
| TC-BGA-213 | Pass |
| TC-BGA-214 | Pass |
| TC-BGA-215 | Pass |
| TC-BGA-216 | Pass |
| TC-BGA-217 | Pass |
| TC-BGA-218 | Pass |
| TC-BGA-219 | Pass |
| TC-BGA-220 | Pass |
| TC-BGA-221 | Pass |

**Summary:** Total executed — 52 / 52 TCs, 51 Pass / 1 Fail / 0 Blocked / 0 Skipped (82 underlying Playwright
tests across the 5 spec files, including setup/cleanup tests not individually TC-mapped).

Per-suite breakdown:
- `BUDGET_AUDIT_VERSION_BUDGETS.spec.ts` (TC-BGA-170–181): 17/18 Playwright tests Pass — TC-BGA-172 failed,
  filed as **BUG-BGA-002**.
- `BUDGET_AUDIT_EMAIL_ALERTS_DIGEST.spec.ts` (TC-BGA-182–193): 18/18 Pass.
- `BUDGET_AUDIT_REPEAT_MONTHLY.spec.ts` (TC-BGA-194–201): 14/14 Pass.
- `BUDGET_AUDIT_ISSUE_ESTIMATE_RULE.spec.ts` (TC-BGA-202–211): 16/16 Pass.
- `BUDGET_AUDIT_SETTINGS_DEFAULT_CATEGORIES.spec.ts` (TC-BGA-212–221): 17/17 Pass.

## Bugs / Defects Found

| Bug ID | Title | Severity | Status | Production Redmine Issue ID |
|--------|-------|----------|--------|------------------------------|
| BUG-BGA-002 | Budget Versions page shows "—" (not "0") for a version explicitly zeroed out, identical to one never budgeted | Low | Open | — |

## Notes / Findings

- **Redmine Version:** Redmine 6.0-bookworm (Docker, `localhost:3020`)
- **Environment:** `C:\budget-audit-redmine`, plugin `development`@`5e714a5`
- **Test Date:** 2026-12-18

Two new environment-specific automation gotchas discovered and documented in `BUDGET_AUDIT_MEMORY.md`: several
Budget Rules toggle checkboxes are real `<input>` elements rendered invisible inside a custom CSS
toggle-switch, with no `<label for>` — the actual click target is the switch's slider `<span>`, not the
checkbox itself; and `runRailsScript()`'s underlying `dockerExec` wraps the whole script in single quotes, so
any single-quoted Ruby string literal inside it breaks the outer shell quoting (always use double-quoted Ruby
strings). Also fixed, as test-authoring issues rather than app bugs: a `TimeEntry` attribute-name mistake
(`comments`, not `comment`), a `User.current` vs `User.find(1)` pitfall in `rails runner` scripts, and an
`IssueCategory` association-scope-ordering subtlety (`.reorder(:id)` needed instead of `.order(:id)`, since
Redmine's own default `order(:name)` scope otherwise merges with an appended `.order`). Full detail in
`BUDGET_AUDIT_MEMORY.md` and `BUDGET_AUDIT_HANDOFF.md`'s Run History.
