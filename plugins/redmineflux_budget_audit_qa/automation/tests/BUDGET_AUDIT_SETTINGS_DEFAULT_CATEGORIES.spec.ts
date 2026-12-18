import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { runRailsScript } from '../utilities/permissionsRake';

/**
 * Mirrors testcases/BUDGET_AUDIT_SETTINGS_DEFAULT_CATEGORIES.md (TC-BGA-212..221).
 * New feature, commit `5e714a5` — no production ticket.
 *
 * Every project created here is checked via `rails runner` (`issue_categories.reorder(:id).pluck(:name)`),
 * the plugin's own insertion order, rather than scraping the Issue categories admin page — simpler and
 * exactly what `create_default_categories` actually wrote.
 */

const BUILT_IN_NAMES = [
  'Development - Chrome Extention', 'Development - Desktop Application', 'Development - Mobile Application',
  'Development - Quality Assurance & Testing', 'Development - User and Admin Documentation',
  'Development - Web Application - Backend', 'Development - Web Application - Frontend',
  'Development - Website Development', 'DevOps - Cloud and Server', 'Digital Marketing - SEO and SMO',
  'Project Management - Project Management', 'Project Management - System Analysis', 'UI/UX - Design & Prototype',
];

function categoryNames(identifier: string): string[] {
  const out = runRailsScript(
    `p = Project.find_by(identifier: "${identifier}"); ` +
    `puts p.issue_categories.reorder(:id).pluck(:name).to_json`
  ).trim();
  return JSON.parse(out);
}

test.describe.configure({ mode: 'serial' }); // shares the plugin-wide default_categories setting

test.describe('Functional Cases', () => {
  test('TC-BGA-212 - Built-in list (13 categories) is applied to a brand-new project by default', async ({ page }) => {
    const budget = new BudgetAuditPage(page, 'n/a');
    await budget.gotoPluginConfigure();
    await budget.setDefaultCategoriesMode('Built-in list');
    await budget.applyPluginSettings();

    const identifier = await budget.createProject(`TC-BGA-212 ${Date.now()}`, 'tc-bga-212');
    expect(categoryNames(identifier)).toEqual(BUILT_IN_NAMES);
  });

  test('TC-BGA-213 - "My own list" applies the admin\'s custom categories, in saved order, to a new project', async ({ page }) => {
    const budget = new BudgetAuditPage(page, 'n/a');
    await budget.gotoPluginConfigure();
    await budget.setDefaultCategoriesMode('My own list');
    await budget.addCustomCategory('Design');
    await budget.addCustomCategory('Backend');
    await budget.addCustomCategory('QA');
    await budget.applyPluginSettings();

    const identifier = await budget.createProject(`TC-BGA-213 ${Date.now()}`, 'tc-bga-213');
    expect(categoryNames(identifier)).toEqual(['Design', 'Backend', 'QA']);
  });

  test('TC-BGA-214 - existing projects are never touched by a category-defaults change', async ({ page }) => {
    const budget = new BudgetAuditPage(page, 'n/a');
    // the project from TC-BGA-213 already exists with ['Design', 'Backend', 'QA']
    const identifier = await budget.createProject(`TC-BGA-214 existing ${Date.now()}`, 'tc-bga-214');
    const before = categoryNames(identifier);
    expect(before).toEqual(['Design', 'Backend', 'QA']);

    await budget.gotoPluginConfigure();
    await budget.setDefaultCategoriesMode('Built-in list');
    await budget.applyPluginSettings();

    const after = categoryNames(identifier);
    expect(after).toEqual(before); // completely unchanged by the setting change
  });

  test('TC-BGA-215 - "My own list" emptied to zero items still saves cleanly, falls back to built-in', async ({ page }) => {
    const budget = new BudgetAuditPage(page, 'n/a');
    await budget.gotoPluginConfigure();
    const res = await budget.applyPluginSettingsRaw('', true);
    expect(res.status).toBe(200); // normal Apply redirect, not an error

    const identifier = await budget.createProject(`TC-BGA-215 ${Date.now()}`, 'tc-bga-215');
    expect(categoryNames(identifier)).toEqual(BUILT_IN_NAMES);
  });

  test('TC-BGA-216 - adding/reordering custom categories persists in the saved order', async ({ page }) => {
    const budget = new BudgetAuditPage(page, 'n/a');
    await budget.gotoPluginConfigure();
    const res = await budget.applyPluginSettingsRaw('Gamma\nAlpha\nBeta', true);
    expect(res.status).toBe(200);

    await budget.gotoPluginConfigure();
    await expect(budget.page.getByLabel('Default categories for new')).toHaveValue('Gamma\nAlpha\nBeta');

    const identifier = await budget.createProject(`TC-BGA-216 ${Date.now()}`, 'tc-bga-216');
    expect(categoryNames(identifier)).toEqual(['Gamma', 'Alpha', 'Beta']);
  });
});

test.describe('Negative Cases', () => {
  test('TC-BGA-217 - a category name over 60 characters is silently truncated, not rejected', async ({ page }) => {
    const budget = new BudgetAuditPage(page, 'n/a');
    await budget.gotoPluginConfigure();
    const longName = 'X'.repeat(80);
    const res = await budget.applyPluginSettingsRaw(longName, true);
    expect(res.status).toBe(200);

    const identifier = await budget.createProject(`TC-BGA-217 ${Date.now()}`, 'tc-bga-217');
    const names = categoryNames(identifier);
    expect(names).toEqual([longName.slice(0, 60)]);
    expect(names[0].length).toBe(60);
  });

  test('TC-BGA-218 - duplicate names differing only by case both survive (case-sensitive dedup)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, 'n/a');
    await budget.gotoPluginConfigure();
    const res = await budget.applyPluginSettingsRaw('QA\nqa', true);
    expect(res.status).toBe(200);

    const identifier = await budget.createProject(`TC-BGA-218 ${Date.now()}`, 'tc-bga-218');
    expect(categoryNames(identifier)).toEqual(['QA', 'qa']);
  });

  test('TC-BGA-219 - a raw submit with more than 60 category lines is not rejected server-side', async ({ page }) => {
    const budget = new BudgetAuditPage(page, 'n/a');
    await budget.gotoPluginConfigure();
    const lines = Array.from({ length: 75 }, (_, i) => `Cat-${i + 1}`);
    const res = await budget.applyPluginSettingsRaw(lines.join('\n'), true);
    expect(res.status).toBe(200);

    const identifier = await budget.createProject(`TC-BGA-219 ${Date.now()}`, 'tc-bga-219');
    expect(categoryNames(identifier)).toEqual(lines); // every line, no server-side count cap
  });

  test('TC-BGA-220 - a script-bearing custom category name renders as literal text everywhere (stored-XSS negative)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, 'n/a');
    await budget.gotoPluginConfigure();
    const payload = '<script>alert(1)</script>';
    const res = await budget.applyPluginSettingsRaw(payload, true);
    expect(res.status).toBe(200);

    const identifier = await budget.createProject(`TC-BGA-220 ${Date.now()}`, 'tc-bga-220');
    expect(categoryNames(identifier)).toEqual([payload]); // stored verbatim (not stripped)

    await page.goto(`/projects/${identifier}/settings/categories`);
    const html = await page.content();
    expect(html).not.toContain('<script>alert(1)</script>'); // never unescaped in the rendered DOM
    await expect(page.getByText(payload)).toBeVisible(); // but still shown as literal text
  });
});

test.describe('Scope / Regression Cases', () => {
  test('TC-BGA-221 - "Send budget e-mails" is read correctly from this Configure page (cross-reference)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, 'n/a');
    await budget.gotoPluginConfigure();
    await budget.setSendBudgetEmails(false);
    await budget.applyPluginSettings();

    await budget.gotoPluginConfigure();
    await expect(page.getByRole('checkbox', { name: 'Send budget e-mails' })).not.toBeChecked();

    // restore — functional effect itself is covered by TC-BGA-182/193 in the e-mail suite
    await budget.setSendBudgetEmails(true);
    await budget.applyPluginSettings();
  });
});

test.describe('Cleanup', () => {
  test('restore the plugin-wide default_categories setting to Built-in for later suites', async ({ page }) => {
    const budget = new BudgetAuditPage(page, 'n/a');
    await budget.gotoPluginConfigure();
    const res = await budget.applyPluginSettingsRaw('', true);
    expect(res.status).toBe(200);
  });
});
