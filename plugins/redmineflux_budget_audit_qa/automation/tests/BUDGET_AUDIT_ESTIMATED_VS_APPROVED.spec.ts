import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { projectIdentifier } from '../utilities/env';

/**
 * TC-BGA-081–090 — Estimated vs Approved Check (RBA-019, ztflux `#132724`).
 * Confirmed live via MCP Playwright before writing this spec:
 *  - Dashboard's "Estimated (h)" column sums every issue's Estimated time in
 *    a category, open and closed treated the same (ticket's confirmed default).
 *    A category with no estimated issues shows "—", not 0.
 *  - The warning chip ("Estimate above approved", CSS class
 *    `budget_rf_chip_warning`) appears in the Status cell alongside the
 *    normal status chip only when estimated STRICTLY exceeds approved — its
 *    `title` attribute carries the exact wording
 *    "Issues are estimated at X h, approved is Y h". At estimated == approved
 *    or estimated < approved, the chip is absent.
 *  - A manager-level summary note ("Estimates on issues are higher than the
 *    approved hours in N category (<names>). Consider approving more hours.")
 *    appears site-wide on the dashboard when at least one category has the
 *    gap, and is absent entirely when none does.
 *  - The Add Approved Hours popup shows a live hint once a category is
 *    selected: "Currently approved: X h · spent: Y h · estimated on issues:
 *    Z h. New approved total: W h." — it recalculates "New approved total"
 *    as the Approved Hours field changes, and refreshes fully when the
 *    category selection itself changes (TC-BGA-088).
 *  - This feature introduces no new permission: a role with ONLY "View
 *    budget dashboard" sees the Estimated column/chip exactly like any other
 *    dashboard viewer; a role with neither permission still gets refused
 *    the dashboard itself, unchanged from every other dashboard TC.
 *  - Regression (TC-BGA-090): a category that is both over its approved-hours
 *    budget AND showing the warning chip is still blocked identically under
 *    Block mode ("Hours exceed the approved limit" in #errorExplanation) —
 *    the chip is purely cosmetic and verified live to have zero effect on
 *    enforcement.
 *
 * Serial mode: several TCs build on the same category's approved-hours state
 * in sequence (TC-BGA-081 → 082 → 083), and the suite shares the one project
 * with every other suite file — see BUDGET_AUDIT_HANDOFF.md's Blockers
 * section. Every category created here uses a Date.now() suffix so reruns
 * (the fix-loop, or a future full-suite run) never collide with a prior
 * run's fixtures or another suite file's categories.
 */
test.describe.configure({ mode: 'serial' });

test.describe('Functional Cases — Estimated Column and Warning Chip', () => {
  let budget: BudgetAuditPage;
  const category = `TC-BGA-081-estvsapp-${Date.now()}`;

  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: '.auth/admin.json' });
    budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.createIssueCategory(category);
    await budget.createIssueWithEstimate('open issue 1 (20h)', category, 20);
    await budget.createIssueWithEstimate('open issue 2 (30h)', category, 30);
    await budget.createIssueWithEstimate('closed issue 3 (40h)', category, 40, true);
  });

  test.afterAll(async () => {
    await budget.page.close();
  });

  test('TC-BGA-081 - Estimated column sums a category\'s issue estimates correctly, including closed issues', async () => {
    test.setTimeout(60_000);
    await budget.gotoDashboard();
    const row = await budget.estimatedVsApprovedRow(category);
    expect(row.estimatedText).toBe('90');
  });

  test('TC-BGA-085 - Closed issues\' estimates are included in the sum', async () => {
    test.setTimeout(60_000);
    // Same fixture as TC-BGA-081 (20h open + 30h open + 40h CLOSED = 90h) —
    // this TC asserts specifically that the closed issue's 40h is not
    // excluded, per the ticket's confirmed default ("yes, same as spent").
    await budget.gotoDashboard();
    const row = await budget.estimatedVsApprovedRow(category);
    expect(row.estimatedText).toBe('90');
  });

  test('TC-BGA-082 - Warning chip appears only when estimated exceeds approved', async () => {
    // This environment's shared "Budget by category" table has grown very
    // large across many sessions' accumulated categories — a plain
    // Dashboard/Approved hours reload occasionally exceeds the default 30s
    // under that load (confirmed live, not an app defect — see
    // BUDGET_AUDIT_HANDOFF.md's environment-hygiene note).
    test.setTimeout(90_000);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 60, 'TC-BGA-082 approve 60h, below estimate 90h');
    await budget.gotoDashboard();
    const row = await budget.estimatedVsApprovedRow(category);
    expect(row.chipText).toBe('Estimate above approved');
    expect(row.chipTitle).toBe('Issues are estimated at 90 h, approved is 60 h');
  });

  test('TC-BGA-083 - Warning chip is absent when estimated is at or below approved', async () => {
    test.setTimeout(90_000);
    // Boundary: approve the remaining 30h to reach exactly 90 (== estimated).
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 30, 'TC-BGA-083 approve to exactly 90h (equal to estimate)');
    await budget.gotoDashboard();
    let row = await budget.estimatedVsApprovedRow(category);
    expect(row.estimatedText).toBe('90');
    expect(row.chipText).toBeNull();

    // Then above: approve 10h more to reach 100 (> estimated).
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 10, 'TC-BGA-083 approve above estimate (100h > 90h)');
    await budget.gotoDashboard();
    row = await budget.estimatedVsApprovedRow(category);
    expect(row.chipText).toBeNull();
  });

  test('TC-BGA-084 - Category with no estimated hours shows "—", not a warning', async () => {
    test.setTimeout(90_000);
    const emptyCategory = `TC-BGA-084-no-estimate-${Date.now()}`;
    await budget.createIssueCategory(emptyCategory);
    await budget.createIssue('issue with no estimate', emptyCategory);

    await budget.gotoDashboard();
    let row = await budget.estimatedVsApprovedRow(emptyCategory);
    expect(row.estimatedText).toBe('—');
    expect(row.chipText).toBeNull();

    // No chip even once approved/spent numbers exist on the category.
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(emptyCategory, 15, 'TC-BGA-084 approve hours on a zero-estimate category');
    await budget.gotoDashboard();
    row = await budget.estimatedVsApprovedRow(emptyCategory);
    expect(row.estimatedText).toBe('—');
    expect(row.chipText).toBeNull();
  });

  test('TC-BGA-086 - A manager-level summary note appears when any category has the gap, and disappears once it doesn\'t', async () => {
    test.setTimeout(90_000);
    const noteCategory = `TC-BGA-086-summary-${Date.now()}`;
    await budget.createIssueCategory(noteCategory);
    await budget.createIssueWithEstimate('issue needing the summary gap', noteCategory, 50);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(noteCategory, 20, 'TC-BGA-086 approve below estimate, to trigger the summary note');

    await budget.gotoDashboard();
    let note = await budget.estimateWarningSummaryText();
    expect(note).not.toBeNull();
    expect(note).toContain(noteCategory);

    // Close the gap (approve up to the estimate) and confirm the note is
    // gone — by this point in the serial run, TC-BGA-081's chain (083) and
    // TC-BGA-084's category are already both gap-free, so this category is
    // the only source of the summary note; closing its own gap must remove
    // it from the dashboard entirely (confirmed live, not just "fewer
    // categories mentioned").
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(noteCategory, 30, 'TC-BGA-086 approve the remaining 30h to close the gap');
    await budget.gotoDashboard();
    note = await budget.estimateWarningSummaryText();
    expect(note).toBeNull();
  });
});

test.describe('Functional Cases — Add Approved Hours Popup Hint', () => {
  let budget: BudgetAuditPage;
  const categoryA = `TC-BGA-087-hint-a-${Date.now()}`;
  const categoryB = `TC-BGA-087-hint-b-${Date.now()}`;

  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: '.auth/admin.json' });
    budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.createIssueCategory(categoryA);
    await budget.createIssueWithEstimate('categoryA issue (90h)', categoryA, 90);
    await budget.createIssueCategory(categoryB);
    await budget.createIssueWithEstimate('categoryB issue (25h)', categoryB, 25);
  });

  test.afterAll(async () => {
    // Cleanup: TC-087/088 only read the popup's hint and Cancel — they
    // never submit an approval — so categoryA/B are left with a permanent
    // estimated-vs-approved gap (90h/25h estimated, 0h approved) unless
    // closed here. Left open, this is not just cosmetic: it is exactly the
    // kind of leftover that broke TC-BGA-086's "summary note is absent"
    // check on a later run of this same spec file (confirmed live — the
    // note listed a prior run's own never-closed categoryA/categoryB).
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(categoryA, 90, 'Cleanup: close the gap left by reading the popup hint only');
    await budget.addApprovedHours(categoryB, 25, 'Cleanup: close the gap left by reading the popup hint only');
    await budget.page.close();
  });

  test('TC-BGA-087 - Add Approved Hours popup shows the selected category\'s estimate hint', async () => {
    await budget.gotoApprovedHours();
    await budget.openAddApprovedHoursAndSelectCategory(categoryA);
    await expect(budget.addApprovedHoursEstimateHint).toHaveText(
      'Currently approved: 0 h · spent: 0 h · estimated on issues: 90 h. New approved total: 0 h.'
    );
    await budget.cancelAddApprovedHoursDialog();
  });

  test('TC-BGA-088 - Popup hint updates when the selected category changes', async () => {
    await budget.gotoApprovedHours();
    await budget.openAddApprovedHoursAndSelectCategory(categoryA);
    await expect(budget.addApprovedHoursEstimateHint).toContainText('estimated on issues: 90 h');

    await budget.changeAddApprovedHoursCategory(categoryB);
    await expect(budget.addApprovedHoursEstimateHint).toContainText('estimated on issues: 25 h');
    await expect(budget.addApprovedHoursEstimateHint).not.toContainText('90 h');
    await budget.cancelAddApprovedHoursDialog();
  });
});

test.describe('Permission Cases', () => {
  test('TC-BGA-089 - Estimated column/chip/hint require only the existing view permission — no new permission exists', async ({ browser }) => {
    // Role (a): View budget dashboard only (no Manage approved hours, no
    // Lock) — must see the dashboard, including the Estimated column,
    // exactly like any other viewer.
    const viewOnlyPage = await browser.newPage({ storageState: '.auth/viewonly.json' });
    const viewOnlyBudget = new BudgetAuditPage(viewOnlyPage, projectIdentifier);
    await viewOnlyBudget.gotoDashboard();
    await expect(viewOnlyPage.getByRole('columnheader', { name: 'Estimated (h)' })).toBeVisible();
    await viewOnlyPage.close();

    // Role (b): neither permission — refused the dashboard itself, exactly
    // as for every other dashboard TC; this feature adds no new access path.
    const noPermPage = await browser.newPage({ storageState: '.auth/noperm.json' });
    const response = await noPermPage.goto(`/projects/${projectIdentifier}/budget`);
    expect(response?.status()).toBe(403);
    await noPermPage.close();
  });
});

test.describe('Negative / Regression Cases', () => {
  let budget: BudgetAuditPage;
  const category = `TC-BGA-090-regression-${Date.now()}`;
  let issueId: number;

  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: '.auth/admin.json' });
    budget = new BudgetAuditPage(page, projectIdentifier);
    // Force Block mode explicitly rather than assuming another suite left it
    // that way — TC-BGA-046 (Core View Overrides) does restore it after its
    // own Warn-mode test, but this TC's own regression claim shouldn't rest
    // on cross-suite-file ordering.
    await budget.gotoBudgetRules();
    await budget.setEnforcementMode('Block the time entry');
    await budget.saveRulesButton.click();

    await budget.createIssueCategory(category);
    issueId = await budget.createIssueWithEstimate('TC-BGA-090 issue (50h estimate)', category, 50);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 10, 'TC-BGA-090 approve 10h, below estimate 50h, for block-mode regression check');
  });

  test.afterAll(async () => {
    await budget.page.close();
  });

  test('TC-BGA-090 - The warning chip changes nothing about blocking, quotas or alerts', async () => {
    test.setTimeout(60_000);
    // Confirm the category is both over-estimated (chip showing) and, per
    // the project's existing Block rule (set by an earlier suite and left
    // unchanged — enforcement mode is itself covered by other suites, not
    // re-asserted here), about to be refused for exceeding its 10h approved
    // budget.
    await budget.gotoDashboard();
    const row = await budget.estimatedVsApprovedRow(category);
    expect(row.chipText).toBe('Estimate above approved');

    const result = await budget.attemptTimeEntry(issueId, 11, 'TC-BGA-090 regression check');
    expect(result.succeeded).toBe(false);
    expect(result.message).toContain('Hours exceed the approved limit');

    // Cleanup: close this category's own estimate-vs-approved gap so a
    // later run of this suite (or TC-BGA-086's "summary note is absent"
    // check on its own next run) never finds a dangling gap left over from
    // this test — see BUDGET_AUDIT_HANDOFF.md's environment-hygiene note.
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 40, 'Cleanup: close the gap this TC deliberately created');
  });
});
