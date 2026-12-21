import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { projectIdentifier } from '../utilities/env';

/**
 * TC-BGA-164–169 — Performance (`SENIOR_QA_STANDARDS.md` §29, mandatory every cycle).
 *
 * This is a real, shared, cumulative environment that has grown to roughly 1,000+ issue categories across every
 * earlier suite's own fixtures (confirmed live — the Dashboard's own category count, e.g. "APPROVED ... across
 * 1007 categories"). That existing volume is used directly as this suite's large-data fixture: no TC here
 * creates its own synthetic bulk data, since the environment already represents genuine accumulated growth.
 *
 * There is no previously-agreed numeric SLA for this plugin — each TC records the actual observed duration
 * (printed via `console.log` so it lands in the Playwright run's own `--reporter=line` output and can be copied
 * into the day's report) and applies a generous sanity ceiling via `test.setTimeout()`, catching a hang/timeout
 * rather than nitpicking a few hundred ms, per the standard's own stated rule.
 */

test.describe.configure({ mode: 'serial' });

test.describe('Performance Cases', () => {
  test('TC-BGA-164 - Dashboard load time at real large-category volume stays responsive', async ({ page }) => {
    test.setTimeout(60_000);
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const start = Date.now();
    await budget.gotoDashboard();
    await page.waitForLoadState('load');
    const rowCount = await page.locator('table tbody tr').count();
    const duration = Date.now() - start;
    console.log(`TC-BGA-164: Dashboard load with ${rowCount} category rows took ${duration}ms`);
    expect(rowCount).toBeGreaterThan(100);
    expect(duration).toBeLessThan(30_000);
  });

  test('TC-BGA-165 - Approved Hours History filter-by-category stays responsive at large row volume', async ({ page }) => {
    test.setTimeout(60_000);
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoApprovedHours();
    const start = Date.now();
    // Any pre-existing category from this shared environment works — the point is the full, large unfiltered
    // history being narrowed, not this specific category's own data.
    const firstCategoryOption = await page.locator('select[name="history_category"] option').nth(1).textContent();
    if (firstCategoryOption) {
      await budget.filterHistoryByCategory(firstCategoryOption.trim());
    }
    const duration = Date.now() - start;
    console.log(`TC-BGA-165: History filter-by-category took ${duration}ms`);
    expect(duration).toBeLessThan(30_000);
  });

  test('TC-BGA-166 - Audit Log page load stays responsive at large entry volume', async ({ page }) => {
    test.setTimeout(60_000);
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const start = Date.now();
    await budget.gotoAuditLog();
    await page.waitForLoadState('load');
    const duration = Date.now() - start;
    console.log(`TC-BGA-166: Audit Log load took ${duration}ms`);
    expect(duration).toBeLessThan(30_000);
  });

  test('TC-BGA-167 - Dashboard CSV export generation time stays responsive at large category volume', async ({ page }) => {
    test.setTimeout(60_000);
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoDashboard();
    // Scoped to the Categories section's own table specifically — the plain
    // `table tbody tr` locator also catches the Member Quota table's rows
    // (one per member-per-category, can far outnumber the category rows
    // themselves) and the Versions table, so comparing it directly against
    // the category-only CSV export is an apples-to-oranges count once the
    // environment has accumulated enough quota rows.
    const dashboardRowCount = await page
      .locator('.budget_rf_section', { has: page.getByRole('heading', { name: 'Budget by category' }) })
      .locator('table tbody tr')
      .count();
    const start = Date.now();
    const { status, text } = await budget.fetchExportCsv();
    const duration = Date.now() - start;
    const csvRowCount = text.trim().split('\n').length - 1; // minus header
    console.log(`TC-BGA-167: Dashboard CSV export (${csvRowCount} rows) took ${duration}ms`);
    expect(status).toBe(200);
    expect(duration).toBeLessThan(30_000);
    expect(csvRowCount).toBeGreaterThanOrEqual(dashboardRowCount);
  });

  test('TC-BGA-168 - Dashboard PDF export generation time stays responsive at large category volume', async ({ page }) => {
    test.setTimeout(60_000);
    const budget = new BudgetAuditPage(page, projectIdentifier);
    // A freshly-created test page starts at about:blank — fetch() needs a same-origin page already loaded to
    // resolve a relative URL against (the known fresh-page gotcha, see BUDGET_AUDIT_MEMORY.md).
    await budget.gotoOverview();
    const start = Date.now();
    const { status, contentType, length } = await budget.fetchExportPdf();
    const duration = Date.now() - start;
    console.log(`TC-BGA-168: Dashboard PDF export (${length} bytes) took ${duration}ms`);
    expect(status).toBe(200);
    expect(contentType).toContain('application/pdf');
    expect(length).toBeGreaterThan(1000);
    expect(duration).toBeLessThan(30_000);
  });

  test('TC-BGA-169 - global cross-project Budget Report stays responsive across every visible project', async ({ page }) => {
    test.setTimeout(60_000);
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const start = Date.now();
    await page.goto('/budget_report');
    await page.waitForLoadState('load');
    const rowCount = await page.locator('table tbody tr').count();
    const duration = Date.now() - start;
    console.log(`TC-BGA-169: Budget Report load with ${rowCount} project rows took ${duration}ms`);
    expect(rowCount).toBeGreaterThan(0);
    expect(duration).toBeLessThan(30_000);
  });
});
