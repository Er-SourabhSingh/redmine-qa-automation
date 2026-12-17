import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { projectIdentifier } from '../utilities/env';

/**
 * Mirrors testcases/BUDGET_AUDIT_CATEGORY_LOCK.md (TC-BGA-027..042).
 * Source: production ticket RBA-018 (#132723). Confirmed live 2026-12-16:
 * a locked category refuses a new time entry, an edit to an existing entry,
 * and an issue category-move, in both Block and Warn budget-rule modes;
 * unlock requires an in-page HTML alertdialog, not a native confirm(); lock
 * and unlock both write distinct Budget audit log events; a locked category
 * disappears from the lock form's own dropdown (so the UI gives no path to
 * lock it twice, nor to unlock an already-unlocked one — no Unlock link
 * exists once it's gone). Each Functional-case test creates its own fresh
 * issue category via createIssueCategory() so it never collides with a
 * category any other suite file's TC depends on staying in a particular
 * state (this is a shared, cumulative environment — see
 * BUDGET_AUDIT_HANDOFF.md's Blockers section).
 */

test.describe('Functional Cases', () => {
  test('TC-BGA-027 - lock a category with a reason', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-027 lock-with-reason ${Date.now()}`;
    await budget.createIssueCategory(category);

    await budget.gotoCategoryLocks();
    await budget.lockCategory(category, 'TC-BGA-027 reason text');

    await expect(page.getByText(`${category} is locked.`)).toBeVisible();
    const row = budget.lockedRow(category);
    await expect(row).toContainText('TC-BGA-027 reason text');
    await expect(row.getByRole('link', { name: 'Unlock' })).toBeVisible();

    // Locked categories disappear from the lock form's own dropdown.
    await expect(budget.lockCategorySelect.locator('option', { hasText: category })).toHaveCount(0);
  });

  test('TC-BGA-028 - lock a category with no reason', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-028 lock-no-reason ${Date.now()}`;
    await budget.createIssueCategory(category);

    await budget.gotoCategoryLocks();
    await budget.lockCategory(category);

    const row = budget.lockedRow(category);
    await expect(row).toBeVisible();
    await expect(row.getByRole('link', { name: 'Unlock' })).toBeVisible();
  });

  test('TC-BGA-029 - locked category refuses a brand-new time entry', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-029 new-entry-refusal ${Date.now()}`;
    await budget.createIssueCategory(category);
    const issueId = await budget.createIssue('TC-BGA-029 fixture issue', category);

    await budget.gotoCategoryLocks();
    await budget.lockCategory(category);

    const attempt = await budget.attemptTimeEntry(issueId, 1, 'TC-BGA-029 should be refused');
    expect(attempt.succeeded).toBe(false);
    expect(attempt.message).toContain(`${category} is locked`);
  });

  test('TC-BGA-030 - locked category refuses editing an existing time entry', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-030 edit-refusal ${Date.now()}`;
    await budget.createIssueCategory(category);
    const issueId = await budget.createIssue('TC-BGA-030 fixture issue', category);

    // Log a valid entry BEFORE the category is locked.
    const before = await budget.attemptTimeEntry(issueId, 1, 'TC-BGA-030 pre-lock entry');
    expect(before.succeeded).toBe(true);
    const row = page.locator('tr', { hasText: 'TC-BGA-030 pre-lock entry' });
    const entryHref = await row.locator('a[href*="/time_entries/"]').first().getAttribute('href');
    const entryId = Number(entryHref?.match(/\/time_entries\/(\d+)/)?.[1]);
    expect(entryId).toBeGreaterThan(0);

    await budget.gotoCategoryLocks();
    await budget.lockCategory(category);

    const attempt = await budget.attemptEditTimeEntry(entryId, 2);
    expect(attempt.succeeded).toBe(false);
    expect(attempt.message).toContain(`${category} is locked`);

    // The entry's hours must be unchanged — the refusal is not a silent partial save.
    expect(await budget.timeEntryHours(entryId)).toBe('1:00');
  });

  test('TC-BGA-031 - lock refusal applies in Block rule mode', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-031 block-mode-refusal ${Date.now()}`;
    await budget.createIssueCategory(category);
    const issueId = await budget.createIssue('TC-BGA-031 fixture issue', category);

    await budget.gotoCategoryLocks();
    await budget.lockCategory(category);

    await budget.gotoBudgetRules();
    await budget.setEnforcementMode('Block the time entry');
    await budget.saveRulesButton.click();

    const attempt = await budget.attemptTimeEntry(issueId, 1, 'TC-BGA-031 should be refused under Block');
    expect(attempt.succeeded).toBe(false);
    expect(attempt.message).toContain(`${category} is locked`);

    // Restore the project-wide rule to its default (Warn) so other suites'
    // TCs that assume Warn mode are not affected by this test.
    await budget.gotoBudgetRules();
    await budget.setEnforcementMode('Warn only');
    await budget.saveRulesButton.click();
  });

  test('TC-BGA-032 - lock refusal applies in Warn rule mode too', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-032 warn-mode-refusal ${Date.now()}`;
    await budget.createIssueCategory(category);
    const issueId = await budget.createIssue('TC-BGA-032 fixture issue', category);

    await budget.gotoCategoryLocks();
    await budget.lockCategory(category);

    await budget.gotoBudgetRules();
    await budget.setEnforcementMode('Warn only');
    await budget.saveRulesButton.click();

    const attempt = await budget.attemptTimeEntry(issueId, 1, 'TC-BGA-032 should be refused under Warn');
    expect(attempt.succeeded).toBe(false);
    expect(attempt.message).toContain(`${category} is locked`);
  });

  test('TC-BGA-033 - locked category refuses an issue being moved into it', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-033 move-in-refusal ${Date.now()}`;
    await budget.createIssueCategory(category);
    const issueId = await budget.createIssue('TC-BGA-033 fixture issue'); // no category

    await budget.gotoCategoryLocks();
    await budget.lockCategory(category);

    const attempt = await budget.attemptMoveIssueToCategory(issueId, category);
    expect(attempt.succeeded).toBe(false);
    expect(attempt.message).toContain(`${category} is locked`);

    // The move must not have saved — the issue keeps no category (rendered
    // as a "-" placeholder, not the locked category's name).
    expect(await budget.issueCategoryText(issueId)).not.toContain(category);
  });

  test('TC-BGA-034 - unlock restores normal behaviour via an HTML confirm popup', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-034 unlock-restores ${Date.now()}`;
    await budget.createIssueCategory(category);
    const issueId = await budget.createIssue('TC-BGA-034 fixture issue', category);
    const otherIssueId = await budget.createIssue('TC-BGA-034 move-target issue'); // no category

    await budget.gotoCategoryLocks();
    await budget.lockCategory(category);

    // Clicking Unlock shows an in-page alertdialog, not a native confirm().
    await budget.unlockLinkFor(category).click();
    await expect(budget.unlockConfirmDialog).toBeVisible();
    await expect(budget.unlockConfirmDialog).toContainText(category);
    await budget.unlockConfirmDialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(budget.unlockConfirmDialog).toBeHidden();
    // Cancel must leave the category locked.
    await expect(budget.lockedRow(category)).toBeVisible();

    await budget.unlockLinkFor(category).click();
    await budget.unlockConfirmDialog.getByRole('button', { name: 'Unlock' }).click();
    await expect(budget.lockedRow(category)).toBeHidden();

    // Both a time entry and an issue-move into the now-unlocked category succeed.
    const timeAttempt = await budget.attemptTimeEntry(issueId, 1, 'TC-BGA-034 post-unlock entry');
    expect(timeAttempt.succeeded).toBe(true);

    const moveAttempt = await budget.attemptMoveIssueToCategory(otherIssueId, category);
    expect(moveAttempt.succeeded).toBe(true);
    expect(await budget.issueCategoryText(otherIssueId)).toContain(category);
  });

  test('TC-BGA-035 - lock and unlock both write audit events with who/when/reason', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-035 audit-trail ${Date.now()}`;
    await budget.createIssueCategory(category);

    await budget.gotoCategoryLocks();
    await budget.lockCategory(category, 'TC-BGA-035 audit reason');
    await budget.unlockCategory(category);

    await budget.gotoAuditLog();
    await budget.auditTypeFilter.selectOption({ label: 'All types' });
    const rows = page.locator('tbody tr', { hasText: category });
    await expect(rows).toHaveCount(2);

    const lockedRow = page.locator('tbody tr', { hasText: 'Category locked' }).filter({ hasText: category });
    const unlockedRow = page.locator('tbody tr', { hasText: 'Category unlocked' }).filter({ hasText: category });
    await expect(lockedRow).toContainText('TC-BGA-035 audit reason');
    await expect(lockedRow).toContainText('Redmine Admin');
    await expect(unlockedRow).toContainText('Redmine Admin');
    // Both events carry a real timestamp (not blank).
    await expect(lockedRow.locator('td').first()).not.toHaveText('');
    await expect(unlockedRow.locator('td').first()).not.toHaveText('');
  });

  test('TC-BGA-036 - locking a category does not change existing data', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-036 no-data-change ${Date.now()}`;
    await budget.createIssueCategory(category);
    const issueId = await budget.createIssue('TC-BGA-036 fixture issue', category);

    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 5, 'TC-BGA-036 baseline approval');
    const beforeAttempt = await budget.attemptTimeEntry(issueId, 1, 'TC-BGA-036 baseline time entry');
    expect(beforeAttempt.succeeded).toBe(true);

    await budget.gotoApprovedHours();
    await budget.filterHistoryByCategory(category);
    const beforeRowCount = await budget.historyRows().count();

    await budget.gotoCategoryLocks();
    await budget.lockCategory(category);

    await budget.gotoApprovedHours();
    await budget.filterHistoryByCategory(category);
    const afterRowCount = await budget.historyRows().count();
    expect(afterRowCount).toBe(beforeRowCount);
    await expect(page.locator('table tbody tr', { hasText: 'TC-BGA-036 baseline approval' })).toBeVisible();
  });
});

test.describe('Permission Cases', () => {
  test('TC-BGA-037 - Lock budget category is separate from Manage approved hours (approve-only -> 403 on locks)', async ({ browser }) => {
    const context = await browser.newContext({ storageState: '.auth/approveonly.json' });
    const page = await context.newPage();
    const response = await page.goto(`/projects/${projectIdentifier}/budget/locks`);
    expect(response?.status()).toBe(403);
    await context.close();
  });

  test('TC-BGA-038 - a Lock-only role cannot approve hours (-> 403 on approved hours)', async ({ browser }) => {
    const context = await browser.newContext({ storageState: '.auth/lockonly.json' });
    const page = await context.newPage();
    const response = await page.goto(`/projects/${projectIdentifier}/budget/approved_hours`);
    expect(response?.status()).toBe(403);
    await context.close();
  });

  test('TC-BGA-039 - a Lock-only role lands directly on Category locks from the Budget tab', async ({ browser }) => {
    const context = await browser.newContext({ storageState: '.auth/lockonly.json' });
    const page = await context.newPage();
    await page.goto(`/projects/${projectIdentifier}`);
    await page.locator('a.budget-rf-dashboard').click();
    await expect(page).toHaveURL(new RegExp(`/projects/${projectIdentifier}/budget/locks$`));
    await expect(page.getByRole('heading', { name: 'Category locks' })).toBeVisible();
    // No other Budget sub-nav entries are reachable for this role.
    await expect(page.getByRole('link', { name: 'Approved hours' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Dashboard', exact: true })).toHaveCount(0);
    await context.close();
  });

  test('TC-BGA-040 - a member with no Budget permissions sees no lock controls and is refused directly', async ({ browser }) => {
    const context = await browser.newContext({ storageState: '.auth/noperm.json' });
    const page = await context.newPage();
    await page.goto(`/projects/${projectIdentifier}`);
    await expect(page.locator('a.budget-rf-dashboard')).toHaveCount(0);

    const response = await page.goto(`/projects/${projectIdentifier}/budget/locks`);
    expect(response?.status()).toBe(403);
    await context.close();
  });
});

test.describe('Negative Cases', () => {
  test('TC-BGA-041 - no whole-project lock or scheduled/automatic lock control exists', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);

    await budget.gotoDashboard();
    // The Budget sub-nav links are icon-only SVGs with no text node — their
    // accessible name comes entirely from aria-label/title, so a text-content
    // filter on the list (e.g. getByRole('list').filter({hasText})) can never
    // match them even though the accessibility tree shows the name correctly.
    // Scope to the sub-nav's own <ul> via the known "Category locks" link,
    // then assert on accessible names directly instead of raw text content.
    const subNav = page.getByRole('link', { name: 'Category locks' }).locator('xpath=ancestor::ul[1]');
    await expect(subNav.getByRole('link', { name: 'Dashboard' })).toBeVisible();
    await expect(subNav.getByRole('link', { name: 'Category locks' })).toBeVisible();
    await expect(subNav.getByRole('link', { name: /whole.?project/i })).toHaveCount(0);
    await expect(subNav.getByRole('link', { name: /schedul/i })).toHaveCount(0);

    await page.goto(`/projects/${projectIdentifier}/settings`);
    await expect(page.getByRole('link', { name: /lock/i })).toHaveCount(0);
  });

  test('TC-BGA-042 - locking an already-locked category and unlocking an already-unlocked one are handled cleanly', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-042 idempotent ${Date.now()}`;
    await budget.createIssueCategory(category);

    await budget.gotoCategoryLocks();
    await budget.lockCategory(category, 'TC-BGA-042 first lock');

    // The UI itself gives no path to lock it a second time: it disappears
    // from the lock form's own category dropdown once locked.
    await expect(budget.lockCategorySelect.locator('option', { hasText: category })).toHaveCount(0);
    // Still exactly one locked row for this category — no duplicate.
    await expect(page.locator('tbody tr', { hasText: category })).toHaveCount(1);

    await budget.unlockCategory(category);
    // Once unlocked, this category's row (and its Unlock link) is gone from
    // the locked list — the UI gives no path to a double-unlock on it either.
    // (Not asserting zero Unlock links on the whole page: other tests' own
    // locked categories can legitimately have one at the same moment, since
    // this suite runs fullyParallel.)
    await expect(budget.lockedRow(category)).toBeHidden();

    // No duplicate or misleading audit noise: exactly one lock + one unlock event.
    await budget.gotoAuditLog();
    await expect(page.locator('tbody tr', { hasText: category })).toHaveCount(2);
  });
});
