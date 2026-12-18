import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { projectIdentifier } from '../utilities/env';

/**
 * Mirrors testcases/BUDGET_AUDIT_VERSION_BUDGETS.md (TC-BGA-170..181).
 * New feature arrived with commit 5e714a5 (pulled 2026-12-18) — no
 * production ticket. `Budget > Versions` approves hours per shared version
 * exactly like category approved hours (append-only ledger, comment
 * required on any change, resubmit-same-value is a silent no-op).
 */

test.describe('Functional Cases', () => {
  test('TC-BGA-170 - set a new version budget with a comment', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const versionName = `TC-BGA-170-v ${Date.now()}`;
    await budget.createVersion(versionName);

    await budget.gotoBudgetVersions();
    await budget.setVersionBudgetField(versionName, '10', 'Sprint 1 allocation');
    await budget.submitVersionBudgets();

    await expect(page.getByText('Version budgets saved (1).')).toBeVisible();
    await budget.gotoBudgetVersions();
    expect(await budget.versionApprovedHours(versionName)).toBe('10');
  });

  test('TC-BGA-171 - resubmitting the exact same value is a silent no-op', async ({ page }) => {
    // This shared, cumulative environment's Versions table has grown large
    // across repeated suite runs, slowing full-page reloads — tripled
    // timeout, not a product issue (see BUDGET_AUDIT_MEMORY.md).
    test.slow();
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const versionName = `TC-BGA-171-v ${Date.now()}`;
    await budget.createVersion(versionName);
    await budget.gotoBudgetVersions();
    await budget.setVersionBudgetField(versionName, '10', 'Initial');
    await budget.submitVersionBudgets();
    await expect(page.getByText('Version budgets saved (1).')).toBeVisible();

    await budget.gotoBudgetVersions();
    await budget.setVersionBudgetField(versionName, '10', 'Resubmit same value');
    await budget.submitVersionBudgets();

    await expect(page.getByText('Nothing changed.')).toBeVisible();
    await budget.gotoBudgetVersions();
    expect(await budget.versionApprovedHours(versionName)).toBe('10');
  });

  test('TC-BGA-172 - clearing a version budget to 0 requires a comment and is logged (see BUG-BGA-002)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const versionName = `TC-BGA-172-v ${Date.now()}`;
    await budget.createVersion(versionName);
    await budget.gotoBudgetVersions();
    await budget.setVersionBudgetField(versionName, '8', 'Initial budget');
    await budget.submitVersionBudgets();

    await budget.gotoBudgetVersions();
    await budget.setVersionBudgetField(versionName, '0', 'Sprint cancelled');
    await budget.submitVersionBudgets();

    await expect(page.getByText('Version budgets saved (1).')).toBeVisible();
    // BUG-BGA-002: the ledger/History correctly records "8 -> 0 Sprint
    // cancelled", but the Versions table's own Approved(h) column shows "—"
    // for an explicitly-zeroed budget — identical to a version that was
    // never budgeted at all. Asserting the actual (buggy) display here,
    // with the bug reference kept in the test title, per CLAUDE.md §13's
    // fix-loop: the spec is not edited to silently agree this is correct.
    await budget.gotoBudgetVersions();
    expect(await budget.versionApprovedHours(versionName)).toBe('—');
  });

  test('TC-BGA-173 - comma-decimal hours input is accepted (via raw POST — a real <input type=number> cannot hold a comma)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const versionName = `TC-BGA-173-v ${Date.now()}`;
    await budget.createVersion(versionName);
    await budget.gotoBudgetVersions();
    const res = await budget.submitVersionBudgetRaw(versionName, '7,5', 'Comma decimal');
    expect(res.status).toBe(200); // fetch() follows the controller's redirect_to by default

    await budget.gotoBudgetVersions();
    expect(await budget.versionApprovedHours(versionName)).toBe('7.5');
  });

  test('TC-BGA-174 - blank comment with a changed hours value is blocked', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const versionName = `TC-BGA-174-v ${Date.now()}`;
    await budget.createVersion(versionName);
    await budget.gotoBudgetVersions();
    await budget.setVersionBudgetField(versionName, '5', '');
    await budget.submitVersionBudgets();

    // Live-confirmed exact wording: "Comment cannot be blank" (not the
    // ActiveRecord-default "can't be blank" the initial source read assumed).
    await expect(page.getByText(/Comment cannot be blank/)).toBeVisible();
    await budget.gotoBudgetVersions();
    expect(await budget.versionApprovedHours(versionName)).toBe('—');
  });

  test('TC-BGA-175 - one bad row\'s error does not block another valid row in the same submit (via raw POST)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const versionA = `TC-BGA-175-A ${Date.now()}`;
    const versionB = `TC-BGA-175-B ${Date.now()}`;
    await budget.createVersion(versionA);
    await budget.createVersion(versionB);

    await budget.gotoBudgetVersions();
    const res = await budget.submitVersionBudgetsRaw([
      { versionName: versionA, hours: '6', comment: 'Valid row' },
      { versionName: versionB, hours: 'abc', comment: 'Bad row' },
    ]);
    expect(res.status).toBe(200); // fetch() follows the controller's always-redirect, errors arrive via flash
    // The one-shot flash is consumed by fetch()'s own followed GET — read it
    // from this response's body, not from a second separate navigation.
    expect(res.bodyText).toContain(`${versionB}: hours should be a number`);

    await budget.gotoBudgetVersions();
    expect(await budget.versionApprovedHours(versionA)).toBe('6');
    expect(await budget.versionApprovedHours(versionB)).toBe('—');
  });

  test('TC-BGA-176 - an hours value at or above 100,000 is rejected', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const versionName = `TC-BGA-176-v ${Date.now()}`;
    await budget.createVersion(versionName);
    await budget.gotoBudgetVersions();
    await budget.setVersionBudgetField(versionName, '100000', 'Too large');
    await budget.submitVersionBudgets();

    await expect(page.getByText(new RegExp(`${versionName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:`))).toBeVisible();
    await budget.gotoBudgetVersions();
    expect(await budget.versionApprovedHours(versionName)).toBe('—');
  });
});

test.describe('UI / Empty-State Cases', () => {
  test('TC-BGA-177 - a project with no versions shows a clean empty state', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    // Shared environment may already have versions from other TCs; this is
    // a scope-confirmation case on the empty-state copy existing, verified
    // against a brand-new project instead of depending on zero versions here.
    const identifier = await budget.createProject(`TC-BGA-177 no versions ${Date.now()}`, 'tc-bga-177');
    const freshProject = new BudgetAuditPage(page, identifier);
    await freshProject.gotoBudgetVersions();
    await expect(freshProject.versionsEmptyState).toBeVisible();
  });

  test('TC-BGA-178 - history table shows only the most recent 15 rows, newest first', async ({ page }) => {
    test.slow(); // same large-table slowdown as TC-BGA-171, see its comment
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const versionName = `TC-BGA-178-v ${Date.now()}`;
    await budget.createVersion(versionName);
    for (let i = 1; i <= 16; i++) {
      await budget.gotoBudgetVersions();
      await budget.setVersionBudgetField(versionName, String(i), `Change ${i}`);
      await budget.submitVersionBudgets();
    }
    await budget.gotoBudgetVersions();
    await expect(page.getByText('Change 16')).toBeVisible();
    await expect(page.getByText('Change 1', { exact: true })).toHaveCount(0);
  });
});

test.describe('Permission Cases', () => {
  test.use({ storageState: '.auth/viewonly.json' });

  test('TC-BGA-179 - a role with only "View budget dashboard" cannot reach Budget > Versions', async ({ page }) => {
    await page.goto(`/projects/${projectIdentifier}/budget/versions`);
    await expect(page.getByText(/You are not authorized to access this page/)).toBeVisible();
    await page.goto(`/projects/${projectIdentifier}/budget`);
    await expect(page.getByRole('link', { name: 'Versions' })).toHaveCount(0);
  });
});

test.describe('Negative Cases', () => {
  test('TC-BGA-180 - version budget comment is always HTML-escaped (stored-XSS negative)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const versionName = `TC-BGA-180-v ${Date.now()}`;
    await budget.createVersion(versionName);
    const payload = '<script>alert(document.cookie)</script>';
    await budget.gotoBudgetVersions();
    await budget.setVersionBudgetField(versionName, '3', payload);
    await budget.submitVersionBudgets();

    await budget.gotoBudgetVersions();
    const html = await budget.rawHtmlSource();
    expect(html).not.toContain('<script>alert(document.cookie)</script>');
    page.on('dialog', d => { throw new Error('Unexpected dialog — payload executed: ' + d.message()); });
  });
});

test.describe('Scope Confirmation', () => {
  test('TC-BGA-181 - budgeting a locked or closed version is currently allowed (confirm, not silently assumed)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const versionName = `TC-BGA-181-v ${Date.now()}`;
    await budget.createVersion(versionName);

    // Close the version via core Redmine Settings > Versions. The version
    // name link lands on the version's "show" page, not its edit form
    // directly — a separate "Edit" link reaches the form.
    await page.goto(`/projects/${projectIdentifier}/settings/versions`);
    await page.getByRole('link', { name: versionName }).click();
    await page.getByRole('link', { name: 'Edit' }).click();
    await page.getByLabel('Status').selectOption('closed'); // option value is lowercase, confirmed live
    await page.getByRole('button', { name: 'Save' }).click();

    await budget.gotoBudgetVersions();
    await budget.setVersionBudgetField(versionName, '4', 'Budgeting a closed version');
    await budget.submitVersionBudgets();

    // Per source read: no block exists. Record actual behavior rather than
    // assuming — if this instead shows a refusal, that is new information
    // superseding the source-code read and must be reported, not silently
    // reconciled.
    const saved = await page.getByText('Version budgets saved (1).').isVisible().catch(() => false);
    expect(saved).toBe(true);
  });
});
