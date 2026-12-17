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

  /** Creates a core Redmine issue in `categoryName` with a given Estimated
   * time (h), optionally closing it afterward in a second edit — used by the
   * Estimated vs Approved suite (RBA-019) to build the open/closed issue
   * fixtures its "sum includes closed issues" TCs depend on. Returns the
   * issue's numeric id. */
  async createIssueWithEstimate(subject: string, categoryName: string, estimatedHours: number, close = false): Promise<number> {
    const id = await this.createIssue(subject, categoryName);
    await this.page.goto(`/issues/${id}/edit`);
    await this.page.locator('#issue_estimated_hours').fill(String(estimatedHours));
    if (close) {
      await this.page.getByRole('combobox', { name: 'Status' }).selectOption({ label: 'Closed' });
    }
    await this.page.getByRole('button', { name: 'Submit' }).click();
    return id;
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

  /** Opens the "Add Approved Hours" modal and selects a category, without
   * filling hours/comment or submitting — used to read the estimate hint
   * line (RBA-019: "Currently approved: X h · spent: Y h · estimated on
   * issues: Z h. New approved total: W h.") for TC-BGA-087/088, which must
   * be checked before Save is clicked. Caller is responsible for closing the
   * dialog afterward (`cancelAddApprovedHoursDialog()`) if not proceeding to
   * submit. */
  async openAddApprovedHoursAndSelectCategory(category: string) {
    await this.addApprovedHoursButton.click();
    await this.changeAddApprovedHoursCategory(category);
  }

  /** Re-opens the category combo within an already-open Add Approved Hours
   * dialog and picks a different category — used by TC-BGA-088 to confirm
   * the estimate hint updates rather than keeping a stale value. The combo
   * button's own accessible name becomes the previously-selected category's
   * name once one is chosen (confirmed live via DOM inspection), so it can't
   * be matched by a fixed role name on a second change — its CSS class
   * (`budget_rf_combo_btn`) stays stable across selections and is used
   * instead, per CLAUDE.md §13's resilient-locator fallback. */
  async changeAddApprovedHoursCategory(category: string) {
    const dialog = this.page.getByRole('dialog', { name: 'Add Approved Hours' });
    await dialog.locator('.budget_rf_combo_btn').click();
    await dialog.getByRole('textbox', { name: 'Search' }).fill(category);
    await dialog.getByRole('option', { name: category, exact: true }).click();
  }

  /** The Add Approved Hours dialog's estimate-hint line, read after
   * `openAddApprovedHoursAndSelectCategory()` (or after changing the
   * category/hours within an already-open dialog) — see TC-BGA-087/088. */
  get addApprovedHoursEstimateHint(): Locator {
    return this.page.getByRole('dialog', { name: 'Add Approved Hours' }).getByText(/estimated on issues:/);
  }

  /** Dismisses an open Add Approved Hours dialog without submitting, via its
   * own "Cancel" button (confirmed live: a clean close with no side effect,
   * distinct from the "×" Close button which is also available). */
  async cancelAddApprovedHoursDialog() {
    await this.page.getByRole('dialog', { name: 'Add Approved Hours' }).getByRole('button', { name: 'Cancel' }).click();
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
    // This environment's category dropdown has grown very large (a shared,
    // cumulative project touched by many suites over many sessions) and the
    // navigation occasionally gets aborted under that load (net::ERR_ABORTED
    // on `waitForURL`, confirmed live) rather than the app behaving
    // incorrectly — one retry clears it every time this was reproduced.
    try {
      await Promise.all([
        this.page.waitForURL(/history_category=/),
        this.historyCategoryFilter.selectOption({ label: categoryName }),
      ]);
    } catch {
      await this.gotoApprovedHours();
      await Promise.all([
        this.page.waitForURL(/history_category=/),
        this.historyCategoryFilter.selectOption({ label: categoryName }),
      ]);
    }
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

  /** Reads a category's Dashboard row as structured data: the "Estimated
   * (h)" column text (a number, or "—" when no issue in the category has an
   * estimate) and, if present, the "Estimate above approved" warning chip's
   * visible text and its `title` tooltip (which carries the exact
   * "Issues are estimated at X h, approved is Y h" wording — RBA-019). Reads
   * directly off the row's HTML rather than individual locators, since the
   * Status cell holds both the normal status chip and the warning chip
   * side by side with no distinguishing accessible name. */
  async estimatedVsApprovedRow(categoryName: string): Promise<{ estimatedText: string; chipText: string | null; chipTitle: string | null }> {
    return this.page.evaluate((name) => {
      const rows = Array.from(document.querySelectorAll('table tr'));
      const row = rows.find((r) => r.textContent?.includes(name));
      if (!row) throw new Error(`Dashboard row for category "${name}" not found`);
      const cells = row.querySelectorAll('td');
      const estimatedText = (cells[3]?.textContent ?? '').trim();
      const chip = row.querySelector('.budget_rf_chip_warning');
      return {
        estimatedText,
        chipText: chip ? (chip.textContent ?? '').trim() : null,
        chipTitle: chip ? chip.getAttribute('title') : null,
      };
    }, categoryName);
  }

  /** The Dashboard's manager-level summary note surfaced above/around the
   * category table when at least one category has estimated > approved
   * (RBA-019) — `null` when no such note is present. */
  async estimateWarningSummaryText(): Promise<string | null> {
    const text = await this.page.evaluate(() => document.body.innerText);
    const match = text.match(/Estimates on issues are higher than the approved hours[^\n]*/);
    return match ? match[0] : null;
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

  /** Downloads the CSV template (Import/export page's "Download CSV" link)
   * and returns its full text content. */
  async downloadTemplateCsv(): Promise<string> {
    await this.gotoImportExport();
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      this.downloadCsvLink.click(),
    ]);
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString('utf-8');
  }

  /** Uploads raw CSV content as the import file and clicks "Preview
   * import" — the actual per-category changes (or line-level errors) land
   * on the resulting preview page, read via `previewResultText()`. */
  async uploadImportCsv(content: string, filename = 'import.csv') {
    await this.gotoImportExport();
    await this.page.locator('#file').setInputFiles({
      name: filename,
      mimeType: 'text/csv',
      buffer: Buffer.from(content, 'utf-8'),
    });
    await this.previewImportButton.click();
  }

  /** The Import preview page's full visible body text — either the
   * success table (one row per changed category) or the "The file has
   * errors" block with its per-line messages — read as one string so
   * callers can assert with a single regex/`.toContain()` rather than
   * branching on which case rendered. */
  async previewResultText(): Promise<string> {
    return this.page.locator('#content').innerText();
  }

  /** Clicks "Confirm import" on an already-previewed, error-free upload. */
  async confirmImportUpload() {
    await this.confirmImportButton.click();
  }

  /** Fetches the plain CSV export of current approved/spent/etc totals
   * (Budget dashboard's own "Export CSV" link, `?format=csv` — distinct
   * from the Import/export page's template download) as the
   * currently-authenticated session, via `fetch()` rather than triggering
   * a real browser download, so a permission refusal (403) can be read
   * directly off the response instead of racing a download event that
   * will never fire. */
  async fetchExportCsv(): Promise<{ status: number; text: string }> {
    return this.page.evaluate(async (url) => {
      const res = await fetch(url, { credentials: 'same-origin' });
      const text = await res.text();
      return { status: res.status, text };
    }, this.projectUrl('/budget?format=csv'));
  }

  // --- Project Overview card ("Hours approved per category", RBA-011) ---

  /** Navigates to Redmine's own core project Overview page (not a plugin
   * sub-nav tab) — where the "Hours approved per category" card lives. */
  async gotoOverview() {
    await this.page.goto(this.projectUrl(''));
  }

  /** Reads the Overview page's "Hours approved per category" card as
   * structured data: whether the card is present at all (absent entirely
   * for a role without "View budget dashboard" — TC-BGA-111/112), the
   * category rows actually rendered (name/approved/spent/whether the Usage
   * cell shows a red "No budget" chip instead of the normal bar+%), and the
   * "N more categories have no approved hours" line's count. Reads directly
   * off the card's own DOM (`.budget_rf_category_box`) rather than
   * individual locators, since a missing card has nothing to query a
   * locator against in the first place. */
  async overviewCard(): Promise<{
    present: boolean;
    rows: { category: string; approved: number; spent: number; hasNoBudgetChip: boolean; spentIsDanger: boolean }[];
    hiddenCount: number | null;
  }> {
    return this.page.evaluate(() => {
      const heading = Array.from(document.querySelectorAll('h3')).find((h) => h.textContent?.includes('Hours approved per category'));
      const container = heading?.closest('.budget_rf_category_box') as HTMLElement | null;
      if (!container) return { present: false, rows: [], hiddenCount: null };
      const rows = Array.from(container.querySelectorAll('tbody tr')).map((r) => {
        const cells = r.querySelectorAll('td');
        return {
          category: (cells[0]?.textContent ?? '').trim(),
          approved: parseFloat(cells[1]?.textContent ?? '0'),
          spent: parseFloat(cells[2]?.textContent ?? '0'),
          hasNoBudgetChip: /no budget/i.test(cells[3]?.textContent ?? ''),
          spentIsDanger: (cells[2]?.className ?? '').includes('danger'),
        };
      });
      const hiddenMatch = container.textContent?.match(/(\d+) more categories have no approved hours/);
      return { present: true, rows, hiddenCount: hiddenMatch ? Number(hiddenMatch[1]) : null };
    });
  }

  /** Fetches the Budget dashboard's PDF export (`?format=pdf`) as the
   * currently-authenticated session, same rationale as `fetchExportCsv()` —
   * read status/content-type/length directly rather than racing a download
   * event, since a 403 never triggers a download at all. Body length is used
   * as a cheap multi-page / non-empty proxy; the PDF's own text isn't parsed
   * client-side. */
  async fetchExportPdf(): Promise<{ status: number; contentType: string | null; length: number }> {
    return this.page.evaluate(async (url) => {
      const res = await fetch(url, { credentials: 'same-origin' });
      const buf = await res.arrayBuffer();
      return { status: res.status, contentType: res.headers.get('content-type'), length: buf.byteLength };
    }, this.projectUrl('/budget?format=pdf'));
  }

  /** Fetches the global, all-projects Budget report (`/budget_report`) in
   * either HTML, CSV or PDF form, optionally with a `status` filter
   * (`over`, `warning`, `on_track` — confirmed live against the UI's own
   * status <select>, which posts `status=over` for its "Over budget" option
   * rather than the more guessable `over_budget`). Used for TC-BGA-095/096/097
   * and the two permission-negative cases (TC-BGA-099/100), which need the
   * raw status code more than any rendered content. */
  async fetchBudgetReport(format?: 'csv' | 'pdf', status?: string): Promise<{ status: number; contentType: string | null; text?: string; length?: number }> {
    const params = new URLSearchParams();
    if (format) params.set('format', format);
    if (status) params.set('status', status);
    const qs = params.toString();
    const url = `/budget_report${qs ? `?${qs}` : ''}`;
    return this.page.evaluate(async (u) => {
      const res = await fetch(u, { credentials: 'same-origin' });
      const contentType = res.headers.get('content-type');
      if (contentType && contentType.includes('text')) {
        const text = await res.text();
        return { status: res.status, contentType, text };
      }
      const buf = await res.arrayBuffer();
      return { status: res.status, contentType, length: buf.byteLength };
    }, url);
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

  // --- RBA-010 category-move budget check / bulk-edit / core view patches ---

  /** Bulk-edits the given issue ids' Category in one submit. Returns, per
   * issue id, whether it was refused and (if so) the message shown — Redmine
   * renders a combined "Failed to save N issue(s)..." banner plus one list
   * item per refused id, e.g. "<msg>: #46". */
  async bulkSetCategory(issueIds: number[], categoryName: string): Promise<Map<number, { succeeded: boolean; message: string }>> {
    const idsParam = issueIds.map((id) => `ids[]=${id}`).join('&');
    await this.page.goto(`/issues/bulk_edit?${idsParam}`);
    await this.page.getByRole('combobox', { name: 'Category' }).selectOption({ label: categoryName });
    await this.page.getByRole('button', { name: 'Submit' }).click();

    const result = new Map<number, { succeeded: boolean; message: string }>();
    const failureItems = this.page.locator('ul li', { hasText: '#' });
    const failureCount = await failureItems.count().catch(() => 0);
    const failedIds = new Set<number>();
    for (let i = 0; i < failureCount; i++) {
      const text = (await failureItems.nth(i).textContent()) ?? '';
      const match = text.match(/:\s*#(\d+)\s*$/);
      if (match) {
        const id = Number(match[1]);
        failedIds.add(id);
        result.set(id, { succeeded: false, message: text.replace(/:\s*#\d+\s*$/, '').trim() });
      }
    }
    for (const id of issueIds) {
      if (!failedIds.has(id)) result.set(id, { succeeded: true, message: '' });
    }
    return result;
  }

  /** Navigates to Spent time, grouped by issue, optionally filtered to a
   * single issue id. Returns the page's top-level "Estimated time: X" total
   * text (e.g. "8:00") — see TC-BGA-051/055/056. */
  async spentTimeEstimatedTotal(issueId?: number): Promise<string> {
    const url = issueId
      ? `/projects/${this.projectIdentifier}/time_entries?set_filter=1&group_by=issue&f[]=issue_id&op[issue_id]=%3D&v[issue_id][]=${issueId}`
      : `/projects/${this.projectIdentifier}/time_entries?set_filter=1&group_by=issue`;
    await this.page.goto(url);
    // Redmine renders a plain "No data to display" message instead of any
    // "Estimated time:" total when zero time entries match the filter
    // (confirmed live — see TC-BGA-056) — treat that as a 0:00 total rather
    // than waiting forever for text that will never appear.
    const noData = this.page.getByText('No data to display');
    if (await noData.isVisible().catch(() => false)) {
      return '0:00';
    }
    // The label "Estimated time:" and its value live in separate DOM nodes
    // (a leaf <span>"Estimated time:"</span> next to a sibling text node
    // holding the value) — confirmed live via DOM inspection — so reading a
    // single locator's textContent only ever returns the bare label. Read
    // the rendered body text instead and extract the value by regex.
    await this.page.getByText(/Estimated time:/).first().waitFor();
    const bodyText = await this.page.evaluate(() => document.body.innerText);
    const match = bodyText.match(/Estimated time:\s*([\d:]+)/);
    if (!match) throw new Error('"Estimated time:" total not found on Spent time page');
    return match[1];
  }

  async createVersion(name: string) {
    await this.page.goto(this.projectUrl('/versions/new'));
    await this.page.getByRole('textbox', { name: 'Name' }).fill(name);
    await this.page.getByRole('button', { name: 'Create' }).click();
  }

  /** Returns version names in the order the Roadmap page's own "Versions"
   * sidebar list shows them — this is the user-facing display RBA-017's
   * "newest version first" patch targets (the admin Settings > Versions
   * table is a separate, unpatched, alphabetically-sorted listing). */
  async roadmapVersionOrder(): Promise<string[]> {
    await this.page.goto(this.projectUrl('/roadmap'));
    const items = this.page.getByRole('heading', { name: 'Versions' }).locator('xpath=following::ul[1]/li/a');
    return items.allTextContents();
  }

  async gotoAdminPlugins() {
    await this.page.goto('/admin/plugins');
  }

  /** Creates a brand-new core Redmine project (not this page object's own
   * `projectIdentifier`) and returns its identifier — used only by
   * TC-BGA-050 to check the plugin's default budget-rule mode for a project
   * that has never had its rules touched. */
  async createProject(name: string): Promise<string> {
    await this.page.goto('/projects/new');
    await this.page.getByRole('textbox', { name: 'Name' }).fill(name);
    // Redmine's own "auto-fill Identifier from Name" behaviour is driven by a
    // keyup/keypress JS listener that Playwright's fill() never fires (it sets
    // the value directly) — confirmed live: Identifier stays blank and the
    // create is refused with "Identifier cannot be blank". Fill it explicitly.
    const identifier = `tc-bga-050-${Date.now()}`;
    await this.page.getByRole('textbox', { name: 'Identifier' }).fill(identifier);
    await this.page.getByRole('button', { name: 'Create', exact: true }).click();
    const match = this.page.url().match(/\/projects\/([^/]+)/);
    if (!match) throw new Error(`Project creation did not redirect to /projects/:id (got ${this.page.url()})`);
    return match[1];
  }

  /** Reads the currently-saved enforcement-mode radio on Budget rules
   * ("Block the time entry" vs "Warn only") without changing it. */
  async currentEnforcementMode(): Promise<string> {
    await this.gotoBudgetRules();
    // The radio has no `for`-linked <label> — it is itself the child of its
    // own enclosing <label class="budget_rf_tile"> (confirmed live via DOM
    // inspection), so read that ancestor's text instead of looking up a
    // separate label element by id.
    const checked = this.page.locator('input[type="radio"][name="rules[over_budget_mode]"]:checked').first();
    const tile = checked.locator('xpath=ancestor::label[1]');
    return ((await tile.textContent()) ?? '').trim();
  }

  /** Every link in the Plugins table pointing at an external (non-Redmine)
   * URL for this plugin's row, with target/rel — see TC-BGA-053/059. */
  async pluginExternalLinks(): Promise<{ href: string; target: string; rel: string }[]> {
    return this.page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('a[href^="http"]'));
      return links
        .filter((a) => !(a as HTMLAnchorElement).href.includes(location.host))
        .map((a) => ({
          href: (a as HTMLAnchorElement).href,
          target: (a as HTMLAnchorElement).target,
          rel: (a as HTMLAnchorElement).rel,
        }));
    });
  }
}
