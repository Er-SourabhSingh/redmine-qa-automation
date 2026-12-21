import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { projectIdentifier } from '../utilities/env';

/**
 * Mirrors testcases/BUDGET_AUDIT_FORECAST_TREND_WARNINGS.md (TC-BGA-222..233).
 * Closes RBA-025's two previously-uncovered items, found via a 2026-12-21
 * source read: Dashboard trend/forecast (Pace card, per-category/version
 * forecast notes, 12-week trend chart) and the time-entry form's own
 * version-budget warning hint (`TimeEntryHintHook`).
 *
 * Both describe blocks run serial: the Trend/Forecast cases read the shared
 * `budget-qa` project's own Dashboard (Pace card, category/version forecast
 * notes), which several tests mutate via fresh categories/versions/time
 * entries on that same project — run concurrently (the suite's default
 * parallel workers), two tests' dashboard reads/modal interactions race each
 * other and intermittently time out. Confirmed via repeated runs: every
 * failure seen at the default worker count passed cleanly under
 * `--workers=1`, and no assertion ever disagreed with the real app state.
 */

test.describe.configure({ mode: 'serial' });

test.describe('Trend / Forecast Cases', () => {
  test('TC-BGA-222 - Pace card shows "no recent time logged" with zero activity', async ({ page }) => {
    const admin = new BudgetAuditPage(page, projectIdentifier);
    const identifier = await admin.createProject(`TC-BGA-222 pace none ${Date.now()}`, 'tc-bga-222');
    const budget = new BudgetAuditPage(page, identifier);
    const category = `TC-BGA-222-cat-${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 10, 'TC-BGA-222 budget, never spent');

    await budget.gotoDashboard();
    const pace = await budget.paceCard();
    expect(pace.valueText).toBe('—');
    expect(pace.subText).toBe('no recent time logged');
  });

  test('TC-BGA-223 - Pace card shows a weeks-left value and a forecast date with recent pace', async ({ page }) => {
    const admin = new BudgetAuditPage(page, projectIdentifier);
    const identifier = await admin.createProject(`TC-BGA-223 pace active ${Date.now()}`, 'tc-bga-223');
    const budget = new BudgetAuditPage(page, identifier);
    await budget.enableTracker();
    const category = `TC-BGA-223-cat-${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 20, 'TC-BGA-223 budget');
    const issueId = await budget.createIssue('TC-BGA-223 fixture issue', category);
    const entry = await budget.attemptTimeEntry(issueId, 2, 'TC-BGA-223 recent entry');
    expect(entry.succeeded).toBe(true);

    await budget.gotoDashboard();
    const pace = await budget.paceCard();
    // approved 20, spent 2 (today, so within the 4-week window) → remaining 18;
    // pace 2h/4weeks = 0.5h/week → 36 weeks left, a real forecast date. The
    // value cell concatenates the number and unit with no separating space
    // (`budget_rf_card`'s own markup), hence "36weeks" not "36 weeks".
    expect(pace.valueText).toBe('36weeks');
    expect(pace.subText).toMatch(/^until about .+ \(last 4 weeks pace\)$/);
  });

  test('TC-BGA-224 - Pace card falls back to the generic sub-label once the budget is already used up', async ({ page }) => {
    const admin = new BudgetAuditPage(page, projectIdentifier);
    const identifier = await admin.createProject(`TC-BGA-224 pace exhausted ${Date.now()}`, 'tc-bga-224');
    const budget = new BudgetAuditPage(page, identifier);
    await budget.enableTracker();
    const category = `TC-BGA-224-cat-${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 5, 'TC-BGA-224 budget');
    const issueId = await budget.createIssue('TC-BGA-224 fixture issue', category);
    const entry = await budget.attemptTimeEntry(issueId, 5, 'TC-BGA-224 exhausting entry');
    expect(entry.succeeded).toBe(true);

    await budget.gotoDashboard();
    const pace = await budget.paceCard();
    // Remaining is exactly 0 — weeks_left resolves to 0.0 (not nil), so a
    // value still shows (with its "weeks" unit, same no-space markup as
    // TC-BGA-223), but runs_out_on is nil once remaining <= 0, so the
    // sub-label falls back to the generic note, not a date.
    expect(pace.valueText).toBe('0weeks');
    expect(pace.subText).toBe('based on the last 4 weeks');
  });

  test('TC-BGA-225 - a category forecast note only shows within a 180-day horizon', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const near = `TC-BGA-225-near-${Date.now()}`;
    await budget.createIssueCategory(near);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(near, 18, 'TC-BGA-225 near-term budget');
    const nearIssueId = await budget.createIssue('TC-BGA-225 near-term issue', near);
    await budget.attemptTimeEntry(nearIssueId, 8, 'TC-BGA-225 recent pace');

    const far = `TC-BGA-225-far-${Date.now()}`;
    await budget.createIssueCategory(far);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(far, 64, 'TC-BGA-225 far-out budget');
    const farIssueId = await budget.createIssue('TC-BGA-225 far-out issue', far);
    await budget.attemptTimeEntry(farIssueId, 4, 'TC-BGA-225 slow pace');

    await budget.gotoDashboard();
    // Near: 18h approved, 8h spent in the last 4 weeks → pace 2h/week, remaining
    // 10h → ~5 weeks (35 days) out — within the 180-day cutoff.
    expect(await budget.categoryForecastText(near)).toMatch(/^runs out ~/);
    // Far: 64h approved, 4h spent in the last 4 weeks → pace 1h/week, remaining
    // 60h → 60 weeks (420 days) out — well beyond the 180-day cutoff, so no
    // note at all even though a forecast technically exists internally.
    expect(await budget.categoryForecastText(far)).toBeNull();
  });

  test('TC-BGA-226 - the Dashboard Versions Forecast column mirrors the category logic, per version', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const active = `TC-BGA-226-active-v ${Date.now()}`;
    await budget.createVersion(active);
    await budget.gotoBudgetVersions();
    await budget.setVersionBudgetField(active, '20', 'TC-BGA-226 active version budget');
    await budget.submitVersionBudgets();
    const activeCategory = `TC-BGA-226-active-cat-${Date.now()}`;
    await budget.createIssueCategory(activeCategory);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(activeCategory, 100, 'TC-BGA-226 category budget, so logging is not blocked');
    const activeIssueId = await budget.createIssueWithVersion('TC-BGA-226 active-version issue', active, activeCategory);
    const entry = await budget.attemptTimeEntry(activeIssueId, 4, 'TC-BGA-226 recent pace');
    expect(entry.succeeded, entry.message).toBe(true);

    const idle = `TC-BGA-226-idle-v ${Date.now()}`;
    await budget.createVersion(idle);
    await budget.gotoBudgetVersions();
    await budget.setVersionBudgetField(idle, '15', 'TC-BGA-226 idle version budget');
    await budget.submitVersionBudgets();
    await budget.createIssueWithVersion('TC-BGA-226 idle-version issue', idle); // never logged against

    await budget.gotoDashboard();
    expect(await budget.dashboardVersionForecastText(active)).toMatch(/^runs out ~/);
    expect(await budget.dashboardVersionForecastText(idle)).toBe('—');
  });

  test('TC-BGA-227 - the 12-week Trend chart is present normally and absent under a Period filter', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoDashboard();
    expect(await budget.trendSectionVisible()).toBe(true);
    await expect(page.locator('#budget_rf_trend')).toContainText('Approved');
    await expect(page.locator('#budget_rf_trend')).toContainText('Spent');

    const category = `TC-BGA-227-period-${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 6, 'TC-BGA-227 period budget', 'December 2026');

    await budget.gotoDashboard();
    await budget.filterDashboardByPeriod('December 2026');
    expect(await budget.trendSectionVisible()).toBe(false);
  });
});

test.describe('Warnings While Logging Time Cases', () => {
  test('TC-BGA-228 - a dashboard-permitted user sees the full version-budget hint while logging time', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const versionName = `TC-BGA-228-v ${Date.now()}`;
    await budget.createVersion(versionName);
    await budget.gotoBudgetVersions();
    await budget.setVersionBudgetField(versionName, '10', 'TC-BGA-228 full budget');
    await budget.submitVersionBudgets();
    const issueId = await budget.createIssueWithVersion('TC-BGA-228 fixture issue', versionName);

    await budget.gotoNewTimeEntry(issueId);
    const hint = await budget.versionHintText();
    expect(hint).toContain(versionName);
    expect(hint).toContain('10h left of 10h');
  });

  test('TC-BGA-229 - editing an existing entry excludes its own hours from the version hint', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const versionName = `TC-BGA-229-v ${Date.now()}`;
    await budget.createVersion(versionName);
    await budget.gotoBudgetVersions();
    await budget.setVersionBudgetField(versionName, '10', 'TC-BGA-229 full budget');
    await budget.submitVersionBudgets();
    const category = `TC-BGA-229-cat-${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 100, 'TC-BGA-229 category budget, so logging is not blocked');
    const issueId = await budget.createIssueWithVersion('TC-BGA-229 fixture issue', versionName, category);
    const otherIssueId = await budget.createIssueWithVersion('TC-BGA-229 other issue (decoy spend)', versionName, category);

    // A decoy 3h entry on a different issue under the same version, so the
    // version's total spend (5h) is NOT entirely the entry being edited —
    // this is what makes "own hours excluded" observable at all.
    const decoy = await budget.attemptTimeEntry(otherIssueId, 3, 'TC-BGA-229 decoy entry');
    expect(decoy.succeeded).toBe(true);

    const comment = `TC-BGA-229 entry ${Date.now()}`;
    const entry = await budget.attemptTimeEntry(issueId, 2, comment);
    expect(entry.succeeded).toBe(true);
    const row = page.locator('tr', { hasText: comment });
    const entryHref = await row.locator('a[href*="/time_entries/"]').first().getAttribute('href');
    const entryId = Number(entryHref?.match(/\/time_entries\/(\d+)/)?.[1]);
    expect(entryId).toBeGreaterThan(0);

    await page.goto(`/time_entries/${entryId}/edit`);
    // Total version spend is 5h (3h decoy + 2h own). Own 2h excluded from
    // "spent" while editing it: spent-for-the-hint = 5 - 2 = 3h, so
    // remaining = 10 - 3 = 7h left of 10h — not 10 - 5 = 5h left, which is
    // what it would read if "own" were NOT excluded.
    const hint = await budget.versionHintText();
    expect(hint).toContain('7h left of 10h');
  });

  test('TC-BGA-230 - a user without "View budget dashboard" sees no version hint below the 90% threshold', async ({ browser }) => {
    const adminPage = await browser.newPage({ storageState: '.auth/admin.json' });
    const admin = new BudgetAuditPage(adminPage, projectIdentifier);
    const versionName = `TC-BGA-230-v ${Date.now()}`;
    await admin.createVersion(versionName);
    await admin.gotoBudgetVersions();
    await admin.setVersionBudgetField(versionName, '10', 'TC-BGA-230 budget');
    await admin.submitVersionBudgets();
    const category230 = `TC-BGA-230-cat-${Date.now()}`;
    await admin.createIssueCategory(category230);
    await admin.gotoApprovedHours();
    await admin.addApprovedHours(category230, 100, 'TC-BGA-230 category budget, so logging is not blocked');
    const issueId = await admin.createIssueWithVersion('TC-BGA-230 fixture issue', versionName, category230);
    const entry = await admin.attemptTimeEntry(issueId, 5, 'TC-BGA-230 under-90 entry');
    expect(entry.succeeded).toBe(true);
    await adminPage.close();

    const restrictedPage = await browser.newPage({ storageState: '.auth/lognodashboard.json' });
    const restricted = new BudgetAuditPage(restrictedPage, projectIdentifier);
    await restricted.gotoNewTimeEntry(issueId);
    expect(await restricted.versionHintText()).toBeNull();
    await restrictedPage.close();
  });

  test('TC-BGA-231 - that same restricted user sees a short "almost used up" notice at 90%+', async ({ browser }) => {
    const adminPage = await browser.newPage({ storageState: '.auth/admin.json' });
    const admin = new BudgetAuditPage(adminPage, projectIdentifier);
    const versionName = `TC-BGA-231-v ${Date.now()}`;
    await admin.createVersion(versionName);
    await admin.gotoBudgetVersions();
    await admin.setVersionBudgetField(versionName, '10', 'TC-BGA-231 budget');
    await admin.submitVersionBudgets();
    const category231 = `TC-BGA-231-cat-${Date.now()}`;
    await admin.createIssueCategory(category231);
    await admin.gotoApprovedHours();
    await admin.addApprovedHours(category231, 100, 'TC-BGA-231 category budget, so logging is not blocked');
    const issueId = await admin.createIssueWithVersion('TC-BGA-231 fixture issue', versionName, category231);
    const entry = await admin.attemptTimeEntry(issueId, 9, 'TC-BGA-231 90-percent entry');
    expect(entry.succeeded).toBe(true);
    await adminPage.close();

    const restrictedPage = await browser.newPage({ storageState: '.auth/lognodashboard.json' });
    const restricted = new BudgetAuditPage(restrictedPage, projectIdentifier);
    await restricted.gotoNewTimeEntry(issueId);
    const hint = await restricted.versionHintText();
    expect(hint).toContain(versionName);
    expect(hint).toContain('its budget is almost used up');
    expect(hint).not.toContain('h left of');
    await restrictedPage.close();
  });

  test("TC-BGA-232 - the restricted user's notice changes wording once the version is fully used up", async ({ browser }) => {
    const adminPage = await browser.newPage({ storageState: '.auth/admin.json' });
    const admin = new BudgetAuditPage(adminPage, projectIdentifier);
    const versionName = `TC-BGA-232-v ${Date.now()}`;
    await admin.createVersion(versionName);
    await admin.gotoBudgetVersions();
    await admin.setVersionBudgetField(versionName, '10', 'TC-BGA-232 budget');
    await admin.submitVersionBudgets();
    const category232 = `TC-BGA-232-cat-${Date.now()}`;
    await admin.createIssueCategory(category232);
    await admin.gotoApprovedHours();
    await admin.addApprovedHours(category232, 100, 'TC-BGA-232 category budget, so logging is not blocked');
    const issueId = await admin.createIssueWithVersion('TC-BGA-232 fixture issue', versionName, category232);
    const entry = await admin.attemptTimeEntry(issueId, 10, 'TC-BGA-232 fully-used entry');
    expect(entry.succeeded).toBe(true);
    await adminPage.close();

    const restrictedPage = await browser.newPage({ storageState: '.auth/lognodashboard.json' });
    const restricted = new BudgetAuditPage(restrictedPage, projectIdentifier);
    await restricted.gotoNewTimeEntry(issueId);
    const hint = await restricted.versionHintText();
    expect(hint).toContain(versionName);
    expect(hint).toContain('its budget is used up');
    expect(hint).not.toContain('almost used up');
    await restrictedPage.close();
  });

  test('TC-BGA-233 - no version hint renders at all for a version with no approved budget, for either role', async ({ browser }) => {
    const adminPage = await browser.newPage({ storageState: '.auth/admin.json' });
    const admin = new BudgetAuditPage(adminPage, projectIdentifier);
    const versionName = `TC-BGA-233-v ${Date.now()}`;
    await admin.createVersion(versionName);
    const issueId = await admin.createIssueWithVersion('TC-BGA-233 fixture issue (no version budget)', versionName);
    await admin.gotoNewTimeEntry(issueId);
    expect(await admin.versionHintText()).toBeNull();
    await adminPage.close();

    const restrictedPage = await browser.newPage({ storageState: '.auth/lognodashboard.json' });
    const restricted = new BudgetAuditPage(restrictedPage, projectIdentifier);
    await restricted.gotoNewTimeEntry(issueId);
    expect(await restricted.versionHintText()).toBeNull();
    await restrictedPage.close();
  });
});
