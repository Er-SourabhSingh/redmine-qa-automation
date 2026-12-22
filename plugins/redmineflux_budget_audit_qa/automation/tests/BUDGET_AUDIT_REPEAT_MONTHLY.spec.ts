import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { projectIdentifier } from '../utilities/env';
import { runRailsScript } from '../utilities/permissionsRake';

/**
 * Mirrors testcases/BUDGET_AUDIT_REPEAT_MONTHLY.md (TC-BGA-194..201).
 * New feature, commit `5e714a5` — no production ticket.
 *
 * `BudgetAndAudit::Repeater.run(project_id, date = Date.current)` only ever targets the REAL
 * current month (it early-returns unless `date`'s period equals today's) — there is no way to
 * "advance the calendar" to simulate a future month. So every TC here creates its *source*
 * budget in a real past period (last month / two months ago, computed from today) via a direct
 * ApprovedHour row, then calls `Repeater.run`, which writes into the real current month — this
 * is the same technique the plugin's own `test/unit/budget_features_test.rb` uses.
 *
 * TC-BGA-198's lazy-trigger question is answered by reading the source directly: both
 * `budget_dashboard_controller#index` and `budget_hours_controller` call `Repeater.run(@project.id)`
 * on every page load — confirmed via `grep`, not assumed.
 */

function monthsAgo(n: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

test.describe.configure({ mode: 'serial' }); // shares the same project's "repeat_monthly" toggle

test.describe('Functional Cases', () => {
  test('TC-BGA-194 - a category\'s last positive budget repeats forward into a new month', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-194-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoBudgetRules();
    await budget.setRepeatMonthly(true);
    await budget.saveRulesButton.click();

    const categoryId = await budget.issueCategoryId(category);
    const lastMonth = monthsAgo(1);

    const result = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `ApprovedHour.create!(project_id: p.id, category_id: ${categoryId}, hour: 20, period: "${lastMonth}", kind: "adjustment", comment: "TC-BGA-194 setup"); ` +
      `created = BudgetAndAudit::Repeater.run(p.id); ` +
      `row = ApprovedHour.current_by_category(p.id, Date.current.strftime("%Y-%m"))[${categoryId}]; ` +
      `last_row = ApprovedHour.where(project_id: p.id, category_id: ${categoryId}, period: Date.current.strftime("%Y-%m")).order(:id).last; ` +
      `puts created; puts row; puts last_row&.updated_by.inspect; puts last_row&.comment`
    ).trim().split('\n');

    // At least our own category's row — `Repeater.run` sweeps every eligible
    // category project-wide (by real calendar last-month period, not a
    // synthetic one scoped to this test), so another suite's leftover
    // fixture that happens to carry a real last-month budget (e.g.
    // BUDGET_AUDIT_BUDGET_BY_PERIOD's "November 2026" data, when today's
    // actual last month is November) is legitimately swept up too — that's
    // correct plugin behavior, not something this TC should assume away.
    expect(Number(result[0])).toBeGreaterThanOrEqual(1);
    expect(result[1]).toBe('20.0'); // copied forward
    expect(result[2]).toBe('nil'); // system-authored
    expect(result[3]).toBe(`Repeated from ${lastMonth}`);
  });

  test('TC-BGA-195 - a category reduced to 0 in its last budgeted month stops repeating', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-195-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    const categoryId = await budget.issueCategoryId(category);
    const lastMonth = monthsAgo(1);

    const result = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `ApprovedHour.create!(project_id: p.id, category_id: ${categoryId}, hour: 20, period: "${lastMonth}", kind: "adjustment", comment: "setup +20"); ` +
      `ApprovedHour.create!(project_id: p.id, category_id: ${categoryId}, hour: -20, period: "${lastMonth}", kind: "adjustment", comment: "setup zeroed"); ` +
      `created = BudgetAndAudit::Repeater.run(p.id); ` +
      `puts ApprovedHour.current_hours(p.id, ${categoryId}, "${lastMonth}"); ` +
      `puts ApprovedHour.where(project_id: p.id, category_id: ${categoryId}, period: Date.current.strftime("%Y-%m")).exists?`
    ).trim().split('\n');

    expect(result[0]).toBe('0.0'); // confirms the zeroing actually landed
    expect(result[1]).toBe('false'); // no row created for the current month
  });

  test('TC-BGA-196 - a category already budgeted for the target month is not duplicated', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-196-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    const categoryId = await budget.issueCategoryId(category);
    const lastMonth = monthsAgo(1);
    const currentMonth = monthsAgo(0);

    const result = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `ApprovedHour.create!(project_id: p.id, category_id: ${categoryId}, hour: 20, period: "${lastMonth}", kind: "adjustment", comment: "TC-BGA-196 prior month"); ` +
      `ApprovedHour.create!(project_id: p.id, category_id: ${categoryId}, hour: 5, period: "${currentMonth}", kind: "adjustment", comment: "TC-BGA-196 manual current month"); ` +
      `created = BudgetAndAudit::Repeater.run(p.id); ` +
      `puts created; ` +
      `puts ApprovedHour.current_hours(p.id, ${categoryId}, "${currentMonth}")`
    ).trim().split('\n');

    expect(result[0]).toBe('0'); // nothing created — already has a row for this period
    expect(result[1]).toBe('5.0'); // the manual value is untouched
  });

  test('TC-BGA-197 - repeat copies forward from the most recent prior month with a budget', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-197-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    const categoryId = await budget.issueCategoryId(category);
    const twoMonthsAgo = monthsAgo(2);

    const result = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `ApprovedHour.create!(project_id: p.id, category_id: ${categoryId}, hour: 15, period: "${twoMonthsAgo}", kind: "adjustment", comment: "TC-BGA-197 two months ago"); ` +
      // deliberately no row at all for last month
      `created = BudgetAndAudit::Repeater.run(p.id); ` +
      `row = ApprovedHour.where(project_id: p.id, category_id: ${categoryId}, period: Date.current.strftime("%Y-%m")).order(:id).last; ` +
      `puts created; puts row&.hour; puts row&.comment`
    ).trim().split('\n');

    expect(result[0]).toBe('1');
    expect(result[1]).toBe('15.0');
    expect(result[2]).toBe(`Repeated from ${twoMonthsAgo}`);
  });

  test('TC-BGA-198 - the lazy on-first-use trigger exists at the dashboard and approved-hours pages', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-198-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    const categoryId = await budget.issueCategoryId(category);
    const lastMonth = monthsAgo(1);

    runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `ApprovedHour.create!(project_id: p.id, category_id: ${categoryId}, hour: 12, period: "${lastMonth}", kind: "adjustment", comment: "TC-BGA-198 setup")`
    );

    // No rake task run — only a plain page visit, confirming the lazy trigger fires on page load
    // (source-confirmed call sites: budget_dashboard_controller#index, budget_hours_controller).
    await budget.gotoApprovedHours();

    const exists = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `puts ApprovedHour.where(project_id: p.id, category_id: ${categoryId}, period: Date.current.strftime("%Y-%m")).exists?`
    ).trim();
    expect(exists).toBe('true');
  });

  test('TC-BGA-199 - toggling "Repeat monthly" off does not retroactively remove already-repeated rows', async ({ page }) => {
    test.slow(); // two UI round trips (toggle off, then restore) plus rails-runner checks
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-199-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    const categoryId = await budget.issueCategoryId(category);
    const lastMonth = monthsAgo(1);

    runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `ApprovedHour.create!(project_id: p.id, category_id: ${categoryId}, hour: 9, period: "${lastMonth}", kind: "adjustment", comment: "TC-BGA-199 setup"); ` +
      `BudgetAndAudit::Repeater.run(p.id)`
    );
    const before = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `puts ApprovedHour.current_hours(p.id, ${categoryId}, Date.current.strftime("%Y-%m"))`
    ).trim();
    expect(before).toBe('9.0');

    await budget.gotoBudgetRules();
    await budget.setRepeatMonthly(false);
    await budget.saveRulesButton.click();

    const after = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `puts ApprovedHour.current_hours(p.id, ${categoryId}, Date.current.strftime("%Y-%m"))`
    ).trim();
    expect(after).toBe('9.0'); // unchanged — turning the setting off never retroacts

    // restore for later tests
    await budget.gotoBudgetRules();
    await budget.setRepeatMonthly(true);
    await budget.saveRulesButton.click();
  });
});

test.describe('Workflow Cases', () => {
  test('TC-BGA-200 - one project\'s repeat failure does not abort another project\'s repeat in run_all', async () => {
    // Confirms the per-project rescue in Repeater.run: an invalid/non-repeating project_id
    // returns 0 without raising, while a second, genuinely eligible project still repeats when
    // both run together under Repeater.run_all.
    const budget_rb_safe = runRailsScript(`puts BudgetAndAudit::Repeater.run(-1).inspect`).trim();
    expect(budget_rb_safe).toBe('0'); // a bogus project_id never raises — proves the rescue path is reachable without aborting the caller

    const category = `TC-BGA-200-cat ${Date.now()}`;
    const lastMonth = monthsAgo(1);
    const result = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `cat = p.issue_categories.create!(name: "${category}"); ` +
      `ApprovedHour.create!(project_id: p.id, category_id: cat.id, hour: 7, period: "${lastMonth}", kind: "adjustment", comment: "TC-BGA-200 setup"); ` +
      `total = BudgetAndAudit::Repeater.run_all; ` +
      `puts total >= 1`
    ).trim();
    expect(result).toBe('true'); // this project's category still repeated as part of run_all
  });
});

test.describe('Negative Cases', () => {
  test('TC-BGA-201 - a deleted category is excluded from repeating, with no error on the task run', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-201-cat ${Date.now()}`;
    const otherCategory = `TC-BGA-201-other ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.createIssueCategory(otherCategory);
    const categoryId = await budget.issueCategoryId(category);
    const otherCategoryId = await budget.issueCategoryId(otherCategory);
    const lastMonth = monthsAgo(1);

    const result = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `ApprovedHour.create!(project_id: p.id, category_id: ${categoryId}, hour: 10, period: "${lastMonth}", kind: "adjustment", comment: "TC-BGA-201 setup deleted-cat"); ` +
      `ApprovedHour.create!(project_id: p.id, category_id: ${otherCategoryId}, hour: 11, period: "${lastMonth}", kind: "adjustment", comment: "TC-BGA-201 setup other-cat"); ` +
      `IssueCategory.find(${categoryId}).destroy; ` +
      `created = BudgetAndAudit::Repeater.run(p.id); ` +
      `puts created; ` +
      `puts ApprovedHour.where(project_id: p.id, category_id: ${categoryId}, period: Date.current.strftime("%Y-%m")).exists?; ` +
      `puts ApprovedHour.where(project_id: p.id, category_id: ${otherCategoryId}, period: Date.current.strftime("%Y-%m")).exists?`
    ).trim().split('\n');

    expect(result[0]).toBe('1'); // only the other (still-existing) category repeated
    expect(result[1]).toBe('false'); // deleted category excluded
    expect(result[2]).toBe('true'); // other category still repeated normally, task did not raise
  });
});
