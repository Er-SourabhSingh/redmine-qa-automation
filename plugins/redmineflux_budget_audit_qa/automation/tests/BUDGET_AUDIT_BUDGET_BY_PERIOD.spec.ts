import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { projectIdentifier } from '../utilities/env';

/**
 * Mirrors testcases/BUDGET_AUDIT_BUDGET_BY_PERIOD.md (TC-BGA-011..026).
 * Source: production ticket RBA-020 (#132725). Confirmed live 2026-12-16:
 * approving with a Period does not add to the category's normal approved
 * total; the Dashboard's Period filter (?period=YYYY-MM) scopes
 * approved/spent/remaining to only that month, and only lists categories
 * with a budget set for that month; transfers and their undo only ever
 * touch the normal total, never the period figure; History shows a period
 * chip (class budget_rf_period_chip) only on period-carrying rows.
 */

test.describe('Functional Cases', () => {
  test('TC-BGA-011 - approve hours with a month period', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(
      'Project Management - Project Management',
      8,
      'TC-BGA-011 period approval',
      'December 2026'
    );

    // Tests run in parallel against a shared environment, so the History
    // table's top row may belong to another test — find this test's own
    // row by its comment instead of assuming table position.
    const row = page.locator('table tbody tr', { hasText: 'TC-BGA-011 period approval' });
    const categoryCell = row.locator('td').nth(1);
    await expect(categoryCell.locator('.budget_rf_period_chip')).toHaveText('December 2026');
  });

  test('TC-BGA-012 - dashboard Period filter scopes approved/spent/remaining to that month', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    // Not "Project Management - System Analysis": that category is also used
    // by TC-BGA-003 (pagination fixture, in the other suite file) with no
    // period, and both suites' files can run concurrently.
    const category = 'Development - Quality Assurance & Testing';
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 12, 'TC-BGA-012 period approval', 'December 2026');

    await budget.gotoDashboard();
    await budget.filterDashboardByPeriod('December 2026');
    await expect(page).toHaveURL(/period=2026-12/);
    await expect(page.getByText(/Showing the budgets set for December 2026/)).toBeVisible();

    // Scoped view only lists categories with a budget set for that month.
    const categoryCells = page.locator('table tbody tr td:nth-child(1)');
    await expect(categoryCells.filter({ hasText: category })).toHaveCount(1);
  });

  test('TC-BGA-015 - categories that never use periods are unaffected (regression)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    // A freshly created category, guaranteed to never have a period
    // approval this run — this is a shared, cumulative environment where
    // any pre-existing category could pick one up from another TC.
    const category = `TC-BGA-015 no-period ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 5, 'TC-BGA-015 plain approval, no period');

    await budget.gotoDashboard();
    await budget.filterDashboardByPeriod('December 2026');

    // A category that has never had a period approval must not appear in
    // the period-scoped table at all.
    const categoryCells = page.locator('table tbody tr td:nth-child(1)');
    await expect(categoryCells.filter({ hasText: category })).toHaveCount(0);
  });

  test('TC-BGA-016 - two different months never blend together', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = 'UI/UX - Design & Prototype';

    // This is a shared, cumulative environment (re-running the suite stacks
    // fixtures), so read each month's starting figure before adding, and
    // assert the delta rather than an absolute final value.
    const readApproved = async (monthLabel: string) => {
      await budget.gotoDashboard();
      // A month nobody has ever approved hours against isn't a dropdown
      // option yet, so its figure is definitionally 0 - see
      // filterDashboardByPeriod()'s own comment.
      if (!(await budget.filterDashboardByPeriod(monthLabel))) return 0;
      const row = page.locator('table tbody tr', { hasText: category });
      if ((await row.count()) === 0) return 0;
      const text = await row.locator('td').nth(1).textContent();
      return text ? Number(text) : 0;
    };

    const octBefore = await readApproved('October 2026');
    const novBefore = await readApproved('November 2026');

    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 7, 'TC-BGA-016 month A', 'October 2026');
    await budget.addApprovedHours(category, 3, 'TC-BGA-016 month B', 'November 2026');

    const octAfter = await readApproved('October 2026');
    const novAfter = await readApproved('November 2026');

    expect(octAfter - octBefore).toBe(7);
    expect(novAfter - novBefore).toBe(3);
  });

  test('TC-BGA-017 - clearing the Period filter shows the normal aggregate', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoDashboard();
    await budget.filterDashboardByPeriod('December 2026');
    await expect(page).toHaveURL(/period=2026-12/);

    await budget.filterDashboardByPeriod('All (normal budget)');
    await expect(page).not.toHaveURL(/period=/);
    await expect(page.getByText(/Showing the budgets set for/)).toHaveCount(0);
  });

  test('TC-BGA-018 - History shows a period chip only on period-carrying rows', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    // Not "Digital Marketing - SEO and SMO": TC-BGA-010 (other suite file)
    // depends on that category staying at zero history.
    const category = 'Development - Chrome Extention';
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 2, 'TC-BGA-018 plain row');
    await budget.addApprovedHours(category, 4, 'TC-BGA-018 period row', 'December 2026');

    const rows = budget.historyRows();
    const periodRow = rows.filter({ hasText: 'TC-BGA-018 period row' }).first();
    const plainRow = rows.filter({ hasText: 'TC-BGA-018 plain row' }).first();
    await expect(periodRow.locator('.budget_rf_period_chip')).toHaveText('December 2026');
    await expect(plainRow.locator('.budget_rf_period_chip')).toHaveCount(0);
  });
});

test.describe('Workflow Cases', () => {
  test('TC-BGA-019/020 - transfer and its undo on a period-budgeted category only touch the normal total', async ({ page }) => {
    // One extra round trip beyond the original (the transfer-source baseline
    // added above) pushed this comfortably past the default 30s on a single,
    // serially-run container.
    test.setTimeout(60_000);
    const budget = new BudgetAuditPage(page, projectIdentifier);
    // A category not reused by any other TC in this suite, so a parallel
    // run can't pollute its totals.
    const category = 'Development - Desktop Application';

    const readPeriodApproved = async () => {
      await budget.gotoDashboard();
      if (!(await budget.filterDashboardByPeriod('December 2026'))) return 0;
      const row = page.locator('table tbody tr', { hasText: category });
      if ((await row.count()) === 0) return 0;
      const text = await row.locator('td').nth(1).textContent();
      return text ? Number(text) : 0;
    };
    const periodBefore = await readPeriodApproved();

    await budget.gotoApprovedHours();
    await budget.addApprovedHours(
      category,
      10,
      'TC-BGA-019/020 period baseline',
      'December 2026'
    );

    // The transfer's source category needs a normal-budget baseline to
    // transfer FROM. On the long-lived environment this suite was originally
    // written against, other TCs had already given it hours by the time this
    // one ran; a fresh environment has no such history, so the test supplies
    // its own baseline rather than assuming one exists elsewhere.
    await budget.addApprovedHours(
      'Development - Web Application - Backend',
      5,
      'TC-BGA-019/020 transfer-source baseline'
    );

    await budget.transferHours(
      'Development - Web Application - Backend',
      category,
      5,
      'TC-BGA-019 transfer into period-budgeted category'
    );

    // Normal total now reflects the transfer (this category's normal total
    // is always 0 before this test, since only this test ever gives it
    // plain/non-period hours, and its own undo below restores it to 0
    // every run); the period figure is untouched by the transfer.
    await budget.gotoDashboard();
    const normalRow = page.locator('table tbody tr', { hasText: category });
    await expect(normalRow.locator('td').nth(1)).toHaveText('5');

    const periodAfterTransfer = await readPeriodApproved();
    expect(periodAfterTransfer - periodBefore).toBe(10);

    // Undo the transfer: normal total reverts to 0, period figure unaffected
    // by the undo too.
    await budget.gotoApprovedHours();
    const undoRow = budget.historyRows().filter({ hasText: 'TC-BGA-019 transfer into period-budgeted category' }).first();
    await undoRow.getByRole('link', { name: 'Undo' }).click();
    await page.getByRole('button', { name: 'Undo transfer' }).click();

    await budget.gotoDashboard();
    const normalRowAfter = page.locator('table tbody tr', { hasText: category });
    await expect(normalRowAfter.locator('td').nth(1)).toHaveText('0');

    const periodAfterUndo = await readPeriodApproved();
    expect(periodAfterUndo - periodBefore).toBe(10);
  });
});

test.describe('Permission Cases', () => {
  test.describe('no-perm user', () => {
    test.use({ storageState: '.auth/noperm.json' });

    test('TC-BGA-022 - setting a period requires the same permission as a plain approval', async ({ page }) => {
      // Approved hours is already gated end-to-end for this role (confirmed
      // in TC-BGA-007): no separate, weaker gate exists just for the Period
      // field, since the Period control lives inside the same Add Approved
      // Hours modal/endpoint that is already refused with 403.
      const response = await page.goto(`/projects/${projectIdentifier}/budget/approved_hours`);
      expect(response?.status()).toBe(403);
    });
  });
});

test.describe('Negative Cases', () => {
  test('TC-BGA-025 - a future period is accepted and starts at zero spend', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = 'DevOps - Cloud and Server';

    const readApproved = async () => {
      await budget.gotoDashboard();
      if (!(await budget.filterDashboardByPeriod('December 2027'))) return 0;
      const row = page.locator('table tbody tr', { hasText: category });
      if ((await row.count()) === 0) return 0;
      const text = await row.locator('td').nth(1).textContent();
      return text ? Number(text) : 0;
    };
    const before = await readApproved();

    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 6, 'TC-BGA-025 future period', 'December 2027');

    await budget.gotoDashboard();
    // Guaranteed to exist now - just created above.
    await budget.filterDashboardByPeriod('December 2027');
    const row = page.locator('table tbody tr', { hasText: category });
    const afterText = await row.locator('td').nth(1).textContent();
    expect(Number(afterText) - before).toBe(6);
    // No time has ever been logged against this far-future month, so Spent
    // stays 0 regardless of how many times this test has run.
    await expect(row.locator('td').nth(2)).toHaveText('0');
  });

  test('TC-BGA-026 - an approval\'s period cannot be edited after saving (append-only history)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(
      'Development - Mobile Application',
      3,
      'TC-BGA-026 period, no edit path',
      'December 2026'
    );

    // History is append-only everywhere else in this plugin (confirmed for
    // the plain-approval case in TC-BGA-001..010); a period-carrying row is
    // no different — no edit control of any kind on its row, only the
    // comment tooltip (title attribute) and, for a transfer-kind row, an
    // Undo link, which is a new entry, not a mutation of the existing one.
    const row = budget.historyRows().filter({ hasText: 'TC-BGA-026 period, no edit path' }).first();
    await expect(row.getByRole('button')).toHaveCount(0);
    await expect(row.getByRole('link', { name: /edit/i })).toHaveCount(0);
  });
});
