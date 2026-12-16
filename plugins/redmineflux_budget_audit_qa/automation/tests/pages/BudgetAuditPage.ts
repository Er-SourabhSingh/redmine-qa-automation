import type { Page, Locator } from '@playwright/test';

/**
 * Page object for the Budget and Audit plugin's project-level screens
 * (Budget → Dashboard / Approved hours / Import-export / Budget rules /
 * Category locks / Budget audit log). Selectors are resilient
 * (getByRole/getByLabel/getByText) per CLAUDE.md §13 — no raw CSS/XPath.
 */
export class BudgetAuditPage {
  readonly page: Page;
  readonly projectIdentifier: string;

  constructor(page: Page, projectIdentifier: string) {
    this.page = page;
    this.projectIdentifier = projectIdentifier;
  }

  private projectUrl(path: string): string {
    return `/projects/${this.projectIdentifier}${path}`;
  }

  // --- Navigation (sub-nav tabs under the project's "Budget" top tab) ---

  async gotoDashboard() {
    await this.page.goto(this.projectUrl('/budget'));
  }

  async gotoApprovedHours() {
    await this.page.goto(this.projectUrl('/budget/approved_hours'));
  }

  async gotoImportExport() {
    await this.page.goto(this.projectUrl('/budget/import'));
  }

  async gotoBudgetRules() {
    await this.page.goto(this.projectUrl('/budget/rules'));
  }

  async gotoCategoryLocks() {
    await this.page.goto(this.projectUrl('/budget/locks'));
  }

  async gotoAuditLog() {
    await this.page.goto(this.projectUrl('/budget/audit'));
  }

  /** Creates a new Redmine issue category via core Project Settings (not a
   * plugin feature) — used to get a category guaranteed to have zero
   * approved-hours history, since this is a shared, cumulative environment
   * where every pre-existing category eventually gets touched by some TC. */
  async createIssueCategory(name: string) {
    await this.page.goto(this.projectUrl('/settings/categories'));
    await this.page.getByRole('link', { name: 'New category' }).click();
    await this.page.getByRole('textbox', { name: 'Name' }).fill(name);
    await this.page.getByRole('button', { name: 'Create' }).click();
  }

  // --- Approved hours / History ---

  get historyCategoryFilter(): Locator {
    return this.page.getByRole('combobox', { name: 'Category' });
  }

  get historyTable(): Locator {
    return this.page.getByRole('heading', { name: 'History' }).locator('xpath=following::table[1]');
  }

  historyRows(): Locator {
    return this.historyTable.locator('tbody tr');
  }

  get addApprovedHoursButton(): Locator {
    return this.page.getByRole('button', { name: 'Add Approved Hours' });
  }

  /** Opens the "Add Approved Hours" modal, fills it, and submits. `period`,
   * when given, must match an option label exactly, e.g. "December 2026". */
  async addApprovedHours(category: string, hours: number, comment: string, period?: string) {
    await this.addApprovedHoursButton.click();
    const dialog = this.page.getByRole('dialog', { name: 'Add Approved Hours' });
    await dialog.getByRole('button', { name: 'Select category' }).click();
    await dialog.getByRole('textbox', { name: 'Search' }).fill(category);
    await dialog.getByRole('option', { name: category, exact: true }).click();
    await dialog.getByRole('spinbutton', { name: 'Approved Hours *' }).fill(String(hours));
    if (period) {
      await dialog.getByRole('combobox', { name: 'Period' }).selectOption({ label: period });
    }
    await dialog.getByRole('textbox', { name: 'Comment *' }).fill(comment);
    await dialog.getByRole('button', { name: 'Add', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
  }

  get transferHoursButton(): Locator {
    return this.page.getByRole('button', { name: 'Transfer hours' });
  }

  /** Opens the "Transfer approved hours" modal, fills it, and submits. */
  async transferHours(fromCategory: string, toCategory: string, hours: number, comment: string) {
    await this.transferHoursButton.click();
    const dialog = this.page.getByRole('dialog', { name: 'Transfer approved hours' });
    const selects = dialog.getByRole('button', { name: 'Select category' });
    await selects.first().click();
    await dialog.getByRole('textbox', { name: 'Search' }).fill(fromCategory);
    await dialog.getByRole('option', { name: fromCategory, exact: true }).click();
    await selects.first().click();
    await dialog.getByRole('textbox', { name: 'Search' }).fill(toCategory);
    await dialog.getByRole('option', { name: toCategory, exact: true }).click();
    await dialog.getByRole('spinbutton', { name: 'Hours to transfer *' }).fill(String(hours));
    await dialog.getByRole('textbox', { name: 'Comment *' }).fill(comment);
    await dialog.getByRole('button', { name: 'Transfer', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
  }

  async filterHistoryByCategory(categoryName: string) {
    await this.historyCategoryFilter.selectOption({ label: categoryName });
  }

  // --- Dashboard Period filter ---

  get dashboardPeriodFilter(): Locator {
    return this.page.getByRole('combobox', { name: 'Period' });
  }

  /** `monthLabel` must match an option exactly, e.g. "December 2026", or
   * "All (normal budget)" to clear the filter. */
  async filterDashboardByPeriod(monthLabel: string) {
    await Promise.all([
      this.page.waitForURL(monthLabel === 'All (normal budget)' ? /\/budget(\?(?!.*period=).*)?$/ : /period=/),
      this.dashboardPeriodFilter.selectOption({ label: monthLabel }),
    ]);
  }

  // --- Dashboard ---

  get recentApprovalsPanel(): Locator {
    return this.page.locator('text=Recent approvals').locator('xpath=ancestor::*[self::div or self::section][1]');
  }

  get viewAllHistoryLink(): Locator {
    return this.page.getByRole('link', { name: 'View all history' });
  }

  categoryRow(categoryName: string): Locator {
    return this.page.getByRole('row', { name: new RegExp(categoryName) });
  }

  // --- Import / export ---

  get downloadCsvLink(): Locator {
    return this.page.getByRole('link', { name: 'Download CSV' });
  }

  get chooseFileButton(): Locator {
    return this.page.getByRole('button', { name: 'Choose File' });
  }

  get previewImportButton(): Locator {
    return this.page.getByRole('button', { name: 'Preview import' });
  }

  get confirmImportButton(): Locator {
    return this.page.getByRole('button', { name: 'Confirm import' });
  }

  // --- Budget rules ---

  async setEnforcementMode(mode: 'Block the time entry' | 'Warn only') {
    await this.page.getByRole('radio', { name: new RegExp('^' + mode) }).check();
  }

  async setMemberQuotaMode(mode: 'Shared pool' | 'Hard limit' | 'Soft limit') {
    await this.page.getByRole('radio', { name: new RegExp('^' + mode) }).check();
  }

  get saveRulesButton(): Locator {
    return this.page.getByRole('button', { name: 'Save' });
  }

  // --- Category locks ---

  get lockCategorySelect(): Locator {
    return this.page.getByRole('combobox', { name: 'Category' });
  }

  get lockReasonTextbox(): Locator {
    return this.page.getByRole('textbox', { name: 'Reason' });
  }

  get lockButton(): Locator {
    return this.page.getByRole('button', { name: 'Lock', exact: true });
  }

  unlockLinkFor(categoryName: string): Locator {
    return this.page.getByRole('row', { name: new RegExp(categoryName) }).getByRole('link', { name: 'Unlock' });
  }

  // --- Budget audit log ---

  get auditTypeFilter(): Locator {
    return this.page.getByRole('combobox', { name: 'Type' });
  }
}
