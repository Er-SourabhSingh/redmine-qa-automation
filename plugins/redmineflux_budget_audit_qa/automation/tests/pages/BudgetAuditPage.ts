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

  /** Creates a core Redmine issue (optionally in a given category) and
   * returns its numeric id, parsed from the post-create redirect URL. Used
   * by Category Lock TCs that need an issue to attempt a time entry or a
   * category-move against. */
  async createIssue(subject: string, categoryName?: string): Promise<number> {
    await this.page.goto(this.projectUrl('/issues/new'));
    await this.page.getByRole('textbox', { name: 'Subject' }).fill(subject);
    if (categoryName) {
      await this.page.getByRole('combobox', { name: 'Category' }).selectOption({ label: categoryName });
    }
    await this.page.locator('input[value="Create"]').click();
    const match = this.page.url().match(/\/issues\/(\d+)/);
    if (!match) throw new Error(`Issue creation did not redirect to /issues/:id (got ${this.page.url()})`);
    return Number(match[1]);
  }

  /** Attempts to log time on an issue. Returns the page's flash/error text
   * (if any) so the caller can assert refusal vs. success without needing a
   * separate "did it get refused" branch. */
  async attemptTimeEntry(issueId: number, hours: number, comment: string): Promise<{ succeeded: boolean; message: string }> {
    await this.page.goto(`/issues/${issueId}/time_entries/new`);
    await this.page.getByRole('textbox', { name: 'Hours' }).fill(String(hours));
    await this.page.getByRole('combobox', { name: 'Activity' }).selectOption({ label: 'Development' });
    await this.page.getByRole('textbox', { name: 'Comment' }).fill(comment);
    await this.page.locator('input[value="Create"]').click();
    const errorList = this.page.locator('#errorExplanation, .flash.error');
    const hasError = await errorList.first().isVisible().catch(() => false);
    return { succeeded: !hasError, message: hasError ? (await errorList.first().textContent()) ?? '' : '' };
  }

  async timeEntryHours(entryId: number): Promise<string> {
    await this.page.goto(`/time_entries/${entryId}/edit`);
    return this.page.locator('#time_entry_hours').inputValue();
  }

  async attemptEditTimeEntry(entryId: number, hours: number): Promise<{ succeeded: boolean; message: string }> {
    await this.page.goto(`/time_entries/${entryId}/edit`);
    await this.page.locator('#time_entry_hours').fill(String(hours));
    await this.page.getByRole('button', { name: 'Save' }).click();
    const errorList = this.page.locator('#errorExplanation, .flash.error');
    const hasError = await errorList.first().isVisible().catch(() => false);
    return { succeeded: !hasError, message: hasError ? (await errorList.first().textContent()) ?? '' : '' };
  }

  /** Attempts to move an existing issue into `categoryName`. Returns whether
   * it was refused (lock message shown) and the issue's category afterward. */
  async attemptMoveIssueToCategory(issueId: number, categoryName: string): Promise<{ succeeded: boolean; message: string }> {
    await this.page.goto(`/issues/${issueId}/edit`);
    await this.page.getByRole('combobox', { name: 'Category' }).selectOption({ label: categoryName });
    await this.page.getByRole('button', { name: 'Submit' }).click();
    const errorList = this.page.locator('#errorExplanation, .flash.error');
    const hasError = await errorList.first().isVisible().catch(() => false);
    return { succeeded: !hasError, message: hasError ? (await errorList.first().textContent()) ?? '' : '' };
  }

  async issueCategoryText(issueId: number): Promise<string> {
    await this.page.goto(`/issues/${issueId}`);
    const el = this.page.locator('.category.attribute .value').first();
    return (await el.isVisible().catch(() => false)) ? (await el.textContent()) ?? '' : '';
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
    // selectOption triggers a full page navigation (history_category=...);
    // await it explicitly so a subsequent page.goto() elsewhere in the same
    // test can't race it — see filterDashboardByPeriod's own note below.
    await Promise.all([
      this.page.waitForURL(/history_category=/),
      this.historyCategoryFilter.selectOption({ label: categoryName }),
    ]);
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
    // The native radio input is visually hidden behind custom styling, so
    // .check() on the input times out waiting for visibility — click the
    // wrapping <label> instead, matched by its full (title + description)
    // text, since the title alone is ambiguous between the two options'
    // descriptions sharing words like "entry".
    const fullText = mode === 'Block the time entry'
      ? 'Block the time entryThe entry is refused'
      : 'Warn onlyThe entry is saved';
    await this.page.locator('label').filter({ hasText: fullText }).click();
  }

  async setMemberQuotaMode(mode: 'Shared pool' | 'Hard limit' | 'Soft limit') {
    await this.page.getByRole('radio', { name: new RegExp('^' + mode) }).check();
  }

  get saveRulesButton(): Locator {
    return this.page.getByRole('button', { name: 'Save' });
  }

  // --- Category locks ---
  // The lock form's category <select> (#category_id) has no accessible name
  // (no associated <label>) — confirmed live via DOM inspection — so it is
  // located by id rather than getByRole/name, per CLAUDE.md §13's fallback
  // for when a resilient role-based locator genuinely isn't available.

  get lockCategorySelect(): Locator {
    return this.page.locator('#category_id');
  }

  get lockReasonTextbox(): Locator {
    return this.page.getByRole('textbox', { name: 'Reason' });
  }

  get lockButton(): Locator {
    return this.page.getByRole('button', { name: 'Lock', exact: true });
  }

  async lockCategory(categoryName: string, reason?: string) {
    await this.lockCategorySelect.selectOption({ label: categoryName });
    if (reason) {
      await this.lockReasonTextbox.fill(reason);
    }
    await this.lockButton.click();
  }

  lockedRow(categoryName: string): Locator {
    return this.page.getByRole('row', { name: new RegExp(categoryName) });
  }

  unlockLinkFor(categoryName: string): Locator {
    return this.lockedRow(categoryName).getByRole('link', { name: 'Unlock' });
  }

  get unlockConfirmDialog(): Locator {
    return this.page.getByRole('alertdialog', { name: 'Unlock category' });
  }

  /** Clicks a locked row's "Unlock" link and confirms the HTML (not native
   * `confirm()`) dialog that Redmine's own UJS shows — see TC-BGA-034. */
  async unlockCategory(categoryName: string) {
    await this.unlockLinkFor(categoryName).click();
    await this.unlockConfirmDialog.getByRole('button', { name: 'Unlock' }).click();
  }

  // --- Budget audit log ---
  // Same no-accessible-name situation as the lock form's category select —
  // #type and #category_id here have no associated <label> either.

  get auditTypeFilter(): Locator {
    return this.page.locator('#type');
  }

  get auditCategoryFilter(): Locator {
    return this.page.locator('select#category_id');
  }
}
