import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { projectIdentifier } from '../utilities/env';

/**
 * TC-BGA-129–138 — Dashboard → Timesheet Link-Through (RBA-021, ztflux `#132726`).
 *
 * Confirmed live before writing this spec: `/admin/plugins` on this environment lists only the Redmineflux
 * Budget and Audit plugin — the Timesheet plugin is **not installed** here. This naturally covers the
 * Timesheet-missing negative cases (TC-BGA-134/136) for real, but makes the positive link-through cases
 * (TC-BGA-129–133, which all require Timesheet installed) and TC-BGA-135 (which specifically needs Timesheet
 * installed + permission missing, to isolate from the "both missing" case) impossible to execute here — same
 * class of environment gap as TC-BGA-110/054/060-062 (Scarlet theme / old Redmine versions) elsewhere in this
 * plugin: Blocked, not a defect.
 *
 * Also confirmed live: the "Budget View Only" role (role #9, backing `.auth/viewonly.json`) has "View budget
 * dashboard" checked but NOT "View time entries" (core "View spent time") — the exact fixture TC-BGA-135/136/138
 * need. The Dashboard's Spent (h) column currently renders as plain text (no `<a>`) for every row, matching
 * TC-BGA-134's expected fallback already, with the "Logged by" column header still present (showing "—" per
 * row) — Timesheet-missing alone does not hide that column; only missing "View spent time" does (TC-BGA-136).
 */
test.describe.configure({ mode: 'serial' });

test.describe('Functional Cases — Timesheet link-through (requires Timesheet plugin)', () => {
  test.skip('TC-BGA-129 - Dashboard Spent figure links to the Spent-time list, filtered by project + category', () => {
    // Blocked: Timesheet plugin is not installed in this environment (confirmed via /admin/plugins) — this
    // feature has no way to render its positive (linked) state here.
  });

  test.skip('TC-BGA-130 - "Logged by" member name links to the Spent-time list, filtered by project + category + that user', () => {
    // Blocked: same environment gap as TC-BGA-129.
  });

  test.skip('TC-BGA-131 - "Logged by" shows round initials badges + "N people" summary, not a long name list', () => {
    // Blocked: same environment gap as TC-BGA-129.
  });

  test.skip('TC-BGA-132 - "Logged by" with 10+ contributors keeps the row to one row height and opens a full list', () => {
    // Blocked: same environment gap as TC-BGA-129.
  });
});

test.describe('Workflow Cases', () => {
  test.skip('TC-BGA-133 - "Open in Spent time" from the people-list lands on the same filtered list as the direct Spent-figure link', () => {
    // Blocked: same environment gap as TC-BGA-129 (requires the people-list popup, which requires Timesheet).
  });
});

test.describe('Negative Cases', () => {
  let budget: BudgetAuditPage;
  const category = `TC-BGA-timesheet-link-${Date.now()}`;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(60_000);
    const page = await browser.newPage({ storageState: '.auth/admin.json' });
    budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.createIssueCategory(category);
  });

  test.afterAll(async () => {
    await budget.page.close();
  });

  test('TC-BGA-134 - Timesheet plugin not installed — Spent figure is plain text, no link, no error', async ({ browser }) => {
    test.setTimeout(60_000);
    const page = await browser.newPage({ storageState: '.auth/admin.json' });
    const b = new BudgetAuditPage(page, projectIdentifier);
    const state = await b.dashboardSpentAndLoggedByState(category);
    expect(state.spentIsLink).toBe(false);
    expect(state.spentHref).toBeNull();
    const errorList = page.locator('#errorExplanation, .flash.error');
    expect(await errorList.first().isVisible().catch(() => false)).toBe(false);
    await page.close();
  });

  test.skip('TC-BGA-135 - viewer lacks "View spent time" — Spent figure is plain text, "Logged by" column is hidden entirely', () => {
    // Blocked: this TC specifically requires Timesheet installed + "View spent time" missing, to isolate from
    // TC-BGA-136's "both missing" case — Timesheet is not installed in this environment, so the two cannot be
    // distinguished here. TC-BGA-136 below covers the "both missing" combination that IS executable.
  });

  test('TC-BGA-136 - both Timesheet missing and permission missing — same safe plain-text fallback, no error', async ({ browser }) => {
    test.setTimeout(60_000);
    const page = await browser.newPage({ storageState: '.auth/viewonly.json' });
    const b = new BudgetAuditPage(page, projectIdentifier);
    const state = await b.dashboardSpentAndLoggedByState(category);
    expect(state.spentIsLink).toBe(false);
    expect(state.loggedByColumnPresent).toBe(false);
    const errorList = page.locator('#errorExplanation, .flash.error');
    expect(await errorList.first().isVisible().catch(() => false)).toBe(false);
    await page.close();
  });

  test('TC-BGA-137 - a user without "View budget dashboard" at all cannot reach this feature via any URL', async ({ browser }) => {
    test.setTimeout(60_000);
    const page = await browser.newPage({ storageState: '.auth/noperm.json' });
    const b = new BudgetAuditPage(page, projectIdentifier);
    const { refused } = await b.attemptDirectDashboardAccess();
    expect(refused).toBe(true);
    await page.close();
  });

  test('TC-BGA-138 - direct navigation to the filtered Spent-time URL without "View spent time" is independently refused', async ({ browser }) => {
    test.setTimeout(60_000);
    const adminPage = await browser.newPage({ storageState: '.auth/admin.json' });
    const adminBudget = new BudgetAuditPage(adminPage, projectIdentifier);
    const categoryId = await adminBudget.issueCategoryId(category);
    await adminPage.close();

    const page = await browser.newPage({ storageState: '.auth/viewonly.json' });
    const b = new BudgetAuditPage(page, projectIdentifier);
    const { status } = await b.fetchSpentTimeListDirect(categoryId);
    // redirect:'manual' surfaces Redmine's redirect-to-login/403 as an opaque
    // response (status 0) rather than a genuine 200 — either is a refusal.
    expect(status === 0 || status === 403).toBe(true);
    await page.close();
  });
});
