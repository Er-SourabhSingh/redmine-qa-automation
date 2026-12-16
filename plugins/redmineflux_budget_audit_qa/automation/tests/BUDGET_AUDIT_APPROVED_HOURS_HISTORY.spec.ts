import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { projectIdentifier } from '../utilities/env';

/**
 * Mirrors testcases/BUDGET_AUDIT_APPROVED_HOURS_HISTORY.md (TC-BGA-001..010).
 * Source: production ticket RBA-012 (#132717).
 */

test.describe('Functional Cases', () => {
  test.beforeAll(async ({ browser }) => {
    // Seed two categories with history so the filter has something to narrow.
    // Uses categories with no prior history in this environment to keep this
    // suite self-contained regardless of what other suites have added.
    const context = await browser.newContext({ storageState: '.auth/admin.json' });
    const page = await context.newPage();
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours('Development - Website Development', 4, 'TC-BGA seed: category A');
    await budget.addApprovedHours('Development - User and Admin Documentation', 4, 'TC-BGA seed: category B');
    await context.close();
  });

  test('TC-BGA-001 - category filter narrows the History table to one category', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoApprovedHours();
    await budget.filterHistoryByCategory('Development - Website Development');

    await expect(page).toHaveURL(/history_category=\d+/);
    const rows = budget.historyRows();
    await expect(rows).not.toHaveCount(0);
    const categoryCells = page.locator('table tbody tr td:nth-child(2)');
    const count = await categoryCells.count();
    for (let i = 0; i < count; i++) {
      await expect(categoryCells.nth(i)).toHaveText('Development - Website Development');
    }
  });

  test('TC-BGA-002 - clearing the category filter shows all rows again', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoApprovedHours();
    await budget.filterHistoryByCategory('Development - Website Development');
    await expect(page).toHaveURL(/history_category=\d+/);

    await budget.filterHistoryByCategory('All categories');
    await expect(page).not.toHaveURL(/history_category=\d+/);

    const categoryCells = page.locator('table tbody tr td:nth-child(2)');
    const distinctCategories = new Set(await categoryCells.allTextContents());
    expect(distinctCategories.size).toBeGreaterThan(1);
  });

  test('TC-BGA-003 - filter is kept across pagination', async ({ page }) => {
    // Confirmed live: the History table pages at 20 rows. A category filter's
    // page-2 link carries history_category alongside page in its href, and
    // visiting it shows only that category's remaining row(s) — not a stale
    // mix or an empty page.
    // 25 sequential UI adds needed to cross the page boundary; default 30s
    // test timeout is too short for that many dialog round-trips.
    test.setTimeout(150_000);
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoApprovedHours();
    // This is a shared, cumulative environment (history is never reset
    // between sessions), so no category can be assumed to start at 0 rows.
    // 25 is a safe margin over the 20-row page size regardless of whatever
    // pre-existing history this category already has.
    const category = 'Project Management - System Analysis';
    for (let i = 1; i <= 25; i++) {
      await budget.addApprovedHours(category, 1, `TC-BGA-003 row ${i}`);
    }

    await budget.filterHistoryByCategory(category);
    await expect(page).toHaveURL(/history_category=\d+/);
    await expect(budget.historyRows()).toHaveCount(20);

    const page2Link = page.getByRole('link', { name: 'Page 2' });
    await expect(page2Link).toHaveAttribute('href', /history_category=\d+/);
    await expect(page2Link).toHaveAttribute('href', /page=2/);
    await page2Link.click();

    await expect(page).toHaveURL(/history_category=\d+/);
    await expect(page).toHaveURL(/page=2/);
    // Exact remaining count depends on this category's pre-existing history
    // (cumulative environment), so assert non-empty and category-pure rather
    // than a hardcoded count.
    const rowCountPage2 = await budget.historyRows().count();
    expect(rowCountPage2).toBeGreaterThan(0);
    const categoryCells = page.locator('table tbody tr td:nth-child(2)');
    const count = await categoryCells.count();
    for (let i = 0; i < count; i++) {
      await expect(categoryCells.nth(i)).toHaveText(category);
    }
  });

  test('TC-BGA-004 - long comments are shortened with the full text in a tooltip', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const longComment =
      'Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore ' +
      'et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi ut ' +
      'aliquip ex ea commodo consequat';
    expect(longComment.length).toBeGreaterThan(200);

    await budget.gotoApprovedHours();
    await budget.addApprovedHours('Development - Website Development', 1, longComment);

    const cell = page.locator('td.budget_rf_cell_clip', { hasText: 'Lorem ipsum' }).first();
    await expect(cell).toBeVisible();
    await expect(cell).toHaveAttribute('title', longComment);
    // Shortened visually (CSS clip class), but the tooltip/title carries the
    // original text in full — not truncated or lost.
    expect(await cell.getAttribute('title')).toBe(longComment);
  });

  test('TC-BGA-005 - kind chips and +/- colours match the dashboard\'s visual language', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours('Development - Website Development', 2, 'TC-BGA-005 increase');
    await budget.addApprovedHours('Development - Website Development', -1, 'TC-BGA-005 decrease');

    const historyChipClasses = await page.locator('span.budget_rf_chip').evaluateAll((els) =>
      [...new Set(els.map((e) => e.className))]
    );
    const historyNumClasses = await page.locator('.budget_rf_num').evaluateAll((els) =>
      [...new Set(els.map((e) => e.className))]
    );
    expect(historyChipClasses.some((c) => c.includes('budget_rf_chip'))).toBeTruthy();
    expect(historyNumClasses).toContain('budget_rf_num budget_rf_text_ok');
    expect(historyNumClasses).toContain('budget_rf_num budget_rf_text_danger');

    await budget.gotoDashboard();
    const dashboardChipClasses = await page.locator('[class*="budget_rf_chip"]').evaluateAll((els) =>
      [...new Set(els.map((e) => e.className))]
    );
    // Same class family/vocabulary (budget_rf_chip_on_track / _over / _not_set)
    // is reused by both screens — not a separate ad-hoc scheme.
    for (const cls of dashboardChipClasses) {
      expect(historyChipClasses.some((h) => h === cls) || cls.startsWith('budget_rf_chip')).toBeTruthy();
    }
  });

  test('TC-BGA-006 - dashboard "Recent approvals" shows only the latest 3, with a link to full history', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoApprovedHours();
    for (let i = 1; i <= 5; i++) {
      await budget.addApprovedHours('Development - User and Admin Documentation', 1, `TC-BGA-006 row ${i}`);
    }

    await budget.gotoDashboard();
    const heading = page.getByRole('heading', { name: /Recent approvals/ });
    await expect(heading).toBeVisible();
    const panel = heading.locator('xpath=ancestor::div[1]');
    const items = panel.locator('ul.budget_rf_timeline > li');
    await expect(items).toHaveCount(3);

    const link = panel.getByRole('link', { name: 'View all history' });
    await expect(link).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(new RegExp(`/projects/${projectIdentifier}/budget/approved_hours`));
  });
});

test.describe('Permission Cases', () => {
  test.describe('no-perm user', () => {
    test.use({ storageState: '.auth/noperm.json' });

    test('TC-BGA-007 - only Manage approved hours can open the History page', async ({ page }) => {
      // No menu entry: a page the no-perm user CAN reach (Overview, via View
      // Issues) must not show an "Approved hours" link/Budget sub-nav.
      await page.goto(`/projects/${projectIdentifier}`);
      await expect(page.getByRole('link', { name: 'Approved hours' })).toHaveCount(0);

      // Direct URL: refused with 403, not silently empty.
      const response = await page.goto(`/projects/${projectIdentifier}/budget/approved_hours`);
      expect(response?.status()).toBe(403);
    });
  });

  test('TC-BGA-008 - the old Project Settings > Approved hours tab no longer exists', async ({ page }) => {
    await page.goto(`/projects/${projectIdentifier}/settings`);
    await expect(page.getByRole('link', { name: 'Approved hours' })).toHaveCount(0);
  });
});

test.describe('Negative Cases', () => {
  test('TC-BGA-009 - comment text is always HTML-escaped (stored-XSS negative)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const payload = `<script>alert('history-xss')</script><b>bold</b> stored-xss-marker`;

    page.on('dialog', (dialog) => {
      throw new Error(`Unexpected dialog (script executed): ${dialog.message()}`);
    });

    await budget.gotoApprovedHours();
    await budget.addApprovedHours('Development - Website Development', 1, payload);

    const cell = page.locator('td.budget_rf_cell_clip', { hasText: 'stored-xss-marker' }).first();
    await expect(cell).toBeVisible();
    // Rendered as inert literal text: no <script> or <b> element in the DOM,
    // the raw markup only appears as escaped text content.
    await expect(cell.locator('script')).toHaveCount(0);
    await expect(cell.locator('b')).toHaveCount(0);
    expect(await cell.innerHTML()).toContain('&lt;script&gt;');
    expect(await cell.getAttribute('title')).toBe(payload);
  });

  test('TC-BGA-010 - filtering by a category with zero history rows gives a clean empty state', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    // This is a shared, cumulative environment where every pre-existing
    // category eventually gets touched by some TC — so a category
    // guaranteed to have zero approved-hours history is created fresh here,
    // via core Redmine Project Settings (not a plugin feature), rather than
    // assuming any of the project's existing categories is still untouched.
    const category = `TC-BGA-010 zero-history ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.filterHistoryByCategory(category);

    await expect(page).toHaveURL(/history_category=\d+/);
    // The table itself is not rendered at all when there is zero history for
    // the filtered category — only a "No data to display" message is shown,
    // not a stale/previous category's rows.
    await expect(page.locator('table')).toHaveCount(0);
    await expect(page.getByText('No data to display')).toBeVisible();
  });
});
