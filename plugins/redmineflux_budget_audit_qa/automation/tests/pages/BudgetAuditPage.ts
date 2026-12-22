import type { Page, Locator } from '@playwright/test';
import { getAdminCredentials } from '../../utilities/env';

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

  /** Reads an issue category's numeric id off the Settings > Categories
   * list, by its exact name — used by TC-BGA-138 to build the Spent-time
   * filter URL directly, without a prior UI click to derive the id from. */
  async issueCategoryId(name: string): Promise<number> {
    await this.page.goto(this.projectUrl('/settings/categories'));
    const link = this.page.getByRole('row', { name }).getByRole('link', { name: 'Edit' });
    const href = await link.getAttribute('href');
    const match = href?.match(/\/issue_categories\/(\d+)\/edit/);
    if (!match) throw new Error(`Could not find category id for "${name}" (href: ${href})`);
    return Number(match[1]);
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
   * "All (normal budget)" to clear the filter.
   *
   * The dropdown only ever lists periods that already have at least one
   * ApprovedHour record (`ApprovedHour.periods(@project.id)` server-side) —
   * a month nobody has ever approved hours against simply isn't an option
   * yet. `selectOption({label})` silently no-ops when the label doesn't
   * match any option (it neither throws nor navigates), so calling this
   * for such a month would otherwise hang the paired `waitForURL` for the
   * full test timeout. Returns false without navigating in that case —
   * callers should treat that as "this period has never existed, so its
   * figure is definitionally 0" rather than reading the (still unfiltered)
   * table. */
  async filterDashboardByPeriod(monthLabel: string): Promise<boolean> {
    const hasOption = (await this.dashboardPeriodFilter.locator('option', { hasText: monthLabel }).count()) > 0;
    if (!hasOption) return false;
    await Promise.all([
      this.page.waitForURL(monthLabel === 'All (normal budget)' ? /\/budget(\?(?!.*period=).*)?$/ : /period=/),
      this.dashboardPeriodFilter.selectOption({ label: monthLabel }),
    ]);
    return true;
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
   * `projectIdentifier`) and returns its identifier — used by TC-BGA-050 to
   * check the plugin's default budget-rule mode for a project that has
   * never had its rules touched, and by the Security suite's cross-project
   * isolation TCs (TC-BGA-157/158/159) to get a genuine second project with
   * its own categories/records. `idPrefix` keeps each caller's identifiers
   * distinguishable in the environment. */
  async createProject(name: string, idPrefix = 'tc-bga-050'): Promise<string> {
    await this.page.goto('/projects/new');
    await this.page.getByRole('textbox', { name: 'Name' }).fill(name);
    // Redmine's own "auto-fill Identifier from Name" behaviour is driven by a
    // keyup/keypress JS listener that Playwright's fill() never fires (it sets
    // the value directly) — confirmed live: Identifier stays blank and the
    // create is refused with "Identifier cannot be blank". Fill it explicitly.
    const identifier = `${idPrefix}-${Date.now()}`;
    await this.page.getByRole('textbox', { name: 'Identifier' }).fill(identifier);
    await this.page.getByRole('button', { name: 'Create', exact: true }).click();
    const match = this.page.url().match(/\/projects\/([^/]+)/);
    if (!match) throw new Error(`Project creation did not redirect to /projects/:id (got ${this.page.url()})`);
    return match[1];
  }

  /** Enables a tracker on a fresh project — new projects have none enabled
   * by default in this environment (`/issues/new` 500s with Redmine's own
   * "No tracker is associated to this project" otherwise, not a plugin bug —
   * see `BUDGET_AUDIT_SCOPE.md`'s Provisioning note). Call right after
   * `createProject()`, before creating any issue in it. */
  async enableTracker(name = 'Bug') {
    await this.page.goto(this.projectUrl('/settings/issues'));
    await this.page.getByRole('checkbox', { name, exact: true }).check();
    await this.page.getByRole('button', { name: 'Save' }).click();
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

  // --- Dashboard → Timesheet link-through (RBA-021) ---

  /** Reads the Dashboard's category table for Timesheet-link-related state:
   * whether a "Logged by" column header exists at all (hidden entirely for a
   * viewer without "View spent time" — TC-BGA-135/136), and, for the named
   * category's row, whether its "Spent (h)" cell is rendered as a link
   * (Timesheet installed + permission) or plain text (either gate missing —
   * TC-BGA-134/136). */
  async dashboardSpentAndLoggedByState(categoryName: string): Promise<{ loggedByColumnPresent: boolean; spentIsLink: boolean; spentHref: string | null }> {
    await this.gotoDashboard();
    return this.page.evaluate((name) => {
      const headerCells = Array.from(document.querySelectorAll('table tr th'));
      const loggedByColumnPresent = headerCells.some((h) => (h.textContent ?? '').trim() === 'Logged by');
      const rows = Array.from(document.querySelectorAll('table tbody tr'));
      const row = rows.find((r) => r.textContent?.includes(name));
      if (!row) throw new Error(`Dashboard row for category "${name}" not found`);
      const cells = row.querySelectorAll('td');
      const spentCell = cells[2];
      const link = spentCell?.querySelector('a') as HTMLAnchorElement | null;
      return { loggedByColumnPresent, spentIsLink: !!link, spentHref: link ? link.href : null };
    }, categoryName);
  }

  /** Attempts to open a project's Budget dashboard directly by URL (not via
   * nav link) — used by TC-BGA-137 to confirm a user without "View budget
   * dashboard" is refused before the Timesheet-link feature is ever reached.
   * Returns whether the dashboard's own content rendered vs. a
   * refusal (403 page / redirect to login or project overview). */
  async attemptDirectDashboardAccess(): Promise<{ refused: boolean }> {
    await this.page.goto(this.projectUrl('/budget'));
    const forbidden = this.page.getByText(/You are not authorized to access this page|403/);
    const refused = await forbidden.first().isVisible().catch(() => false);
    return { refused };
  }

  /** Fetches Redmine's core Spent-time list URL (filtered by project +
   * category, the same destination the Dashboard's Spent-figure link would
   * open) directly as the currently-authenticated session, bypassing the
   * Dashboard link entirely — used by TC-BGA-138 to confirm Redmine's own
   * "View spent time" permission check independently refuses a guessed URL,
   * not just that the Dashboard hides the link. */
  async fetchSpentTimeListDirect(categoryId: number): Promise<{ status: number }> {
    const url = this.projectUrl(`/time_entries?set_filter=1&f[]=category_id&op[category_id]=%3D&v[category_id][]=${categoryId}`);
    // fetch() resolves a relative URL against the current page — a brand-new
    // page (storageState-only, never navigated) is still about:blank, which
    // has no valid base to resolve against ("Failed to parse URL from
    // /projects/..."). Land on the project first so the relative URL has a
    // real origin/path to resolve relative to.
    await this.gotoOverview();
    return this.page.evaluate(async (u) => {
      const res = await fetch(u, { credentials: 'same-origin', redirect: 'manual' });
      // redirect: 'manual' surfaces Redmine's redirect-to-login/403 as an
      // opaque response (status 0) rather than silently following it, so a
      // refusal is distinguishable from a genuine 200.
      return { status: res.status };
    }, url);
  }

  // --- Undo transfer (RBA-? / BUDGET_AUDIT_UNDO_TRANSFER, TC-BGA-139-150) ---

  /** Locates a History row by its exact comment text — the table is
   * paginated (20 rows) but every fixture comment in this suite is unique
   * and created just before being read, so this always lands on the
   * current page without needing a category filter first. */
  historyRowByComment(comment: string): Locator {
    return this.historyRows().filter({ hasText: comment });
  }

  /** The row's Undo link, if any — scoped to `getByRole('link')` so it never
   * matches the "Reverted"/"Undo row" `<span>` chips the same cell can hold
   * instead (see `_history.html.erb`'s kind-cell markup). */
  undoLinkForComment(comment: string): Locator {
    return this.historyRowByComment(comment).getByRole('link', { name: /undo/i });
  }

  /** Reads the `group` query param straight off a transfer_in row's Undo
   * link href (`approved_hour_undo_transfer_path(project_id:, group:)`) —
   * this is the same transfer_group the direct-POST helpers below need, so a
   * caller can capture it once right after creating the transfer and reuse
   * it later even after the row's own Undo link has disappeared (post-undo,
   * already-undone, or orphaned-category cases — TC-BGA-144/145/149). */
  async transferGroupFromUndoLink(comment: string): Promise<string> {
    const href = await this.undoLinkForComment(comment).getAttribute('href');
    const match = href?.match(/[?&]group=([^&]+)/);
    if (!match) throw new Error(`Could not find transfer group for comment "${comment}" (href: ${href})`);
    return decodeURIComponent(match[1]);
  }

  /** Clicks a transfer_in row's real Undo link and confirms the plugin's own
   * HTML `role="dialog"` ("Undo transfer", not a native `confirm()`) via its
   * "Undo transfer" button — see TC-BGA-139/140. */
  async clickUndoLinkAndConfirm(comment: string) {
    await this.undoLinkForComment(comment).click();
    // Rendered with role="alertdialog" (confirmed live), not "dialog" — same
    // as the Category Lock unlock-confirm popup elsewhere in this plugin.
    const dialog = this.page.getByRole('alertdialog', { name: 'Undo transfer' });
    await dialog.getByRole('button', { name: 'Undo transfer' }).click();
    await dialog.waitFor({ state: 'hidden' });
  }

  /** The chip texts shown in a History row's Type cell (kind chip plus, for
   * a transfer row, the Undo-row/Reverted chip alongside it) — see
   * TC-BGA-141/150. */
  async historyRowChipTexts(comment: string): Promise<string[]> {
    const typeCell = this.historyRowByComment(comment).locator('td').nth(2);
    return typeCell.locator('.budget_rf_chip').allTextContents();
  }

  /** Reads a Dashboard category row's Approved(h) and Spent(h) columns as
   * numbers — see TC-BGA-140/143 (totals restored exactly after an undo). */
  async categoryApprovedAndSpent(name: string): Promise<{ approved: number; spent: number }> {
    await this.gotoDashboard();
    return this.page.evaluate((catName) => {
      const rows = Array.from(document.querySelectorAll('table tbody tr'));
      const row = rows.find((r) => r.textContent?.includes(catName));
      if (!row) throw new Error(`Dashboard row for category "${catName}" not found`);
      const cells = row.querySelectorAll('td');
      return { approved: parseFloat(cells[1]?.textContent ?? '0'), spent: parseFloat(cells[2]?.textContent ?? '0') };
    }, name);
  }

  /** Deletes a project issue category via core Settings > Categories —
   * used by TC-BGA-149 to orphan a transfer's source category and confirm
   * Undo refuses cleanly rather than crashing. Core Redmine's own delete
   * link uses a native `confirm()`, not the plugin's HTML dialog, so the
   * native dialog handler is armed just before the click. */
  async deleteIssueCategory(name: string) {
    await this.page.goto(this.projectUrl('/settings/categories'));
    this.page.once('dialog', (d) => d.accept());
    await this.page.getByRole('row', { name }).getByRole('link', { name: 'Delete' }).click();
  }

  /** Submits a real (non-fetch) POST to the undo-transfer endpoint as the
   * current session — a hidden form + `form.submit()`, matching exactly how
   * the real Undo link itself works (`method: :post` via Rails UJS), so the
   * resulting flash message lands on the page the same way it would for a
   * real user click. Used by TC-BGA-144/145/149 to replay an undo attempt
   * against a transfer_group whose own UI Undo link is no longer available
   * (already used, or the row no longer offers one). */
  async submitUndoTransferForm(group: string): Promise<{ flashText: string; url: string }> {
    await this.page.evaluate(({ projectIdentifier, group }) => {
      const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null)?.content ?? '';
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = `/approved_hour_undo_transfer?project_id=${encodeURIComponent(projectIdentifier)}&group=${encodeURIComponent(group)}`;
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = 'authenticity_token';
      input.value = token;
      form.appendChild(input);
      document.body.appendChild(form);
      form.submit();
    }, { projectIdentifier: this.projectIdentifier, group });
    await this.page.waitForLoadState();
    const flash = this.page.locator('#flash_notice, #flash_error, .flash');
    const flashText = (await flash.first().textContent().catch(() => '')) ?? '';
    return { flashText: flashText.trim(), url: this.page.url() };
  }

  /** Fetches the undo-transfer endpoint directly (not via the UI link) as
   * the current session — used by TC-BGA-146 to confirm a user lacking
   * "Manage approved hours" is refused (403) independent of the link being
   * hidden in the UI. `redirect: 'manual'` and a dummy-but-well-formed group
   * are fine here: `require_manage_approved_hours` runs before any
   * group/business-logic lookup, so the 403 fires regardless of whether the
   * group is real. */
  async fetchUndoTransferDirect(group: string): Promise<{ status: number; bodyText: string }> {
    await this.gotoOverview();
    return this.page.evaluate(async ({ projectIdentifier, group }) => {
      const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null)?.content ?? '';
      const res = await fetch('/approved_hour_undo_transfer', {
        method: 'POST',
        headers: { 'X-CSRF-Token': token, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ project_id: projectIdentifier, group }).toString(),
        redirect: 'manual',
      });
      let bodyText = '';
      try {
        bodyText = await res.text();
      } catch {
        // opaque/manual-redirect responses can't always be read as text — fine, status alone proves the refusal
      }
      return { status: res.status, bodyText };
    }, { projectIdentifier: this.projectIdentifier, group });
  }

  /** The Budget audit log's full visible body text — see TC-BGA-142
   * ("Transfer undone" event naming the actual user). */
  async auditLogBodyText(): Promise<string> {
    await this.gotoAuditLog();
    return this.page.evaluate(() => document.body.innerText);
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

  // --- Security (BUDGET_AUDIT_SECURITY, TC-BGA-151-163) ---

  /** Redmine core REST API's own project id for an identifier — the MCP
   * API's project-scoped routes (`dashboard`, `budget_status`) take the
   * *numeric* id, not the friendly identifier the web UI uses everywhere
   * else, so this is needed anywhere this suite calls those routes
   * directly. */
  async projectNumericId(identifier: string): Promise<number> {
    return this.page.evaluate(async (identifier) => {
      const res = await fetch(`/projects/${identifier}.json`, { credentials: 'same-origin' });
      const json = await res.json();
      return json.project.id as number;
    }, identifier);
  }

  /** Generic authenticated direct form POST (bypassing any UI control) as
   * the current session, with a real CSRF token so Rails' authenticity
   * check passes — used by the endpoint-authorization TCs (TC-BGA-154/155/
   * 156) to confirm a permission is enforced server-side, not merely by a
   * hidden button, exactly as `submitUndoTransferForm`/
   * `fetchUndoTransferDirect` already do for the Undo-transfer suite. */
  async fetchFormPostDirect(path: string, body: Record<string, string>): Promise<{ status: number; bodyText: string }> {
    return this.page.evaluate(async ({ path, body }) => {
      const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null)?.content ?? '';
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'X-CSRF-Token': token, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(body).toString(),
        redirect: 'manual',
        credentials: 'same-origin',
      });
      let bodyText = '';
      try {
        bodyText = await res.text();
      } catch {
        // opaque/manual-redirect responses can't always be read as text — status alone proves the refusal
      }
      return { status: res.status, bodyText };
    }, { path, body });
  }

  /** Generic MCP API call (`/redmineflux_budget_audit/mcp/...`) authenticated
   * via REST API key, not the browser's own session cookie. Confirmed live:
   * these routes force `defaults: { format: :json }`, which makes Redmine's
   * own `user_setup` authenticate strictly via API key/Basic auth for every
   * request here — a logged-in browser session's cookie is simply never
   * consulted, so a cookie-only fetch always gets 401 regardless of being
   * logged in (see `BUDGET_AUDIT_MEMORY.md`). `apiKey` is required for every
   * call this suite makes to these routes; the one unauthenticated-access
   * check (TC-BGA-152) covers the no-key case separately via a bare
   * `request` fixture instead of this method. Used by the cross-project MCP
   * isolation TCs (TC-BGA-157/158/159). */
  async fetchMcpDirect(path: string, apiKey: string, options?: { method?: 'GET' | 'POST'; body?: Record<string, unknown> }): Promise<{ status: number; json: any }> {
    return this.page.evaluate(async ({ path, apiKey, options }) => {
      const init: RequestInit = {
        method: options?.method ?? 'GET',
        headers: { 'X-Redmine-API-Key': apiKey },
      };
      if (options?.body) {
        init.headers = { ...(init.headers as Record<string, string>), 'Content-Type': 'application/json' };
        init.body = JSON.stringify(options.body);
      }
      const res = await fetch(path, init);
      let json: any = null;
      try {
        json = await res.json();
      } catch {
        // a refusal response may have no JSON body at all (e.g. a plain redirect) — status alone still proves it
      }
      return { status: res.status, json };
    }, { path, apiKey, options });
  }

  /** Reads the raw HTML source of the current page (not the rendered DOM
   * text) — used by the script-injection TCs (TC-BGA-160/161) to confirm a
   * payload appears escaped (`&lt;script&gt;`) in the actual markup, not
   * just absent from `innerText` (which would also be true of an
   * executed, now-invisible script tag). */
  async rawHtmlSource(): Promise<string> {
    return this.page.content();
  }

  // --- Budget Versions (TC-BGA-170–181) ---

  async gotoBudgetVersions() {
    await this.page.goto(this.projectUrl('/budget/versions'));
  }

  /** Sets a version's "New budget (h)" + "Why" comment fields and submits the
   * single page-wide form. Row inputs are named `"<version> New budget (h)"`
   * / `"<version> Comment"` (confirmed live — no `id`/`name` based lookup
   * needed). Pass `hours: ''` to leave the hours field blank (a no-op row per
   * the controller). */
  async setVersionBudgetField(versionName: string, hours: string, comment?: string) {
    const hoursBox = this.page.getByRole('spinbutton', { name: `${versionName} New budget (h)` });
    if (hours !== '') {
      // A real <input type="number"> refuses a non-numeric or
      // comma-decimal string even via a direct DOM `.value =` assignment
      // (confirmed live — the browser blanks it before it reaches any
      // event handler). Use `submitVersionBudgetRaw()` instead for those
      // cases — see its own comment.
      await hoursBox.fill(hours);
    }
    if (comment !== undefined) {
      await this.page.getByRole('textbox', { name: `${versionName} Comment` }).fill(comment);
    }
  }

  async submitVersionBudgets() {
    await this.page.getByRole('button', { name: 'Save' }).click();
  }

  /** Raw-POST escape hatch for TC-BGA-173/175 — the hours field is a real
   * `<input type="number">`, which the browser (and even a direct DOM
   * `.value =` assignment) silently blanks for a non-numeric or
   * comma-decimal string before it would ever reach the server. The
   * server's own `tr(',', '.')`/`Float(...)` parsing is therefore only
   * reachable via a raw request (a non-browser API client, or a browser
   * with the input's `type` attribute itself changed first) — this method
   * exercises that real server path directly, the same way such a client
   * would, rather than silently treating the case as blocked because the
   * rendered `<input>` happens to reject it. */
  async submitVersionBudgetRaw(versionName: string, hours: string, comment: string): Promise<{ status: number; bodyText: string }> {
    return this.submitVersionBudgetsRaw([{ versionName, hours, comment }]);
  }

  /** Multi-row variant of the above — submits every given version's
   * hours/comment in ONE request, like the real form does, so a per-row
   * failure's isolation from other rows in the same submit (TC-BGA-175) is
   * genuinely exercised rather than approximated with separate requests. */
  async submitVersionBudgetsRaw(rows: { versionName: string; hours: string; comment: string }[]): Promise<{ status: number; bodyText: string }> {
    // `fetch()` auto-follows the controller's `redirect_to`, and that
    // followed GET is what actually displays (and consumes) the one-shot
    // Rails flash — a *separate* subsequent `page.goto()` would find the
    // flash already read/cleared. So the flash/error text must be read from
    // THIS call's own response body, not re-checked after navigating again.
    return this.page.evaluate(async (rows) => {
      const tokenEl = document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null;
      const token = tokenEl?.content ?? '';
      const body = new URLSearchParams();
      body.set('authenticity_token', token);
      for (const { versionName, hours, comment } of rows) {
        const input = document.querySelector<HTMLInputElement>(`input[aria-label="${versionName} New budget (h)"]`);
        if (!input) throw new Error(`version hours input not found for ${versionName}`);
        const match = input.name.match(/^budgets\[(\d+)\]\[hours\]$/);
        if (!match) throw new Error(`unexpected input name: ${input.name}`);
        const versionId = match[1];
        body.set(`budgets[${versionId}][hours]`, hours);
        body.set(`budgets[${versionId}][comment]`, comment);
      }
      const res = await fetch(window.location.pathname, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-CSRF-Token': token, 'X-HTTP-Method-Override': 'PATCH' },
        body: body.toString(),
        credentials: 'same-origin',
      });
      return { status: res.status, bodyText: await res.text() };
    }, rows);
  }

  versionRow(versionName: string): Locator {
    return this.page.getByRole('row', { name: new RegExp(`^${versionName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} `) });
  }

  async versionApprovedHours(versionName: string): Promise<string> {
    const cells = this.versionRow(versionName).getByRole('cell');
    return (await cells.nth(2).textContent())?.trim() ?? '';
  }

  get versionsEmptyState(): Locator {
    return this.page.getByText('This project has no versions yet.');
  }

  versionHistoryRows(): Locator {
    return this.page.getByRole('row').filter({ has: this.page.getByRole('cell', { name: /Repeated from|budget/ }) });
  }

  // --- Budget rules: new 2026-12-18 fields (Issue estimate / Repeat monthly / E-mail) ---

  async setIssueEstimateRule(mode: 'Off' | 'Warn' | 'Block') {
    const fullText: Record<string, string> = {
      Off: 'The estimate of an issue is not checked.',
      Warn: 'The entry is saved; the audit log',
      Block: 'The entry is refused when the issue would go over its estimate.',
    };
    await this.page.locator('label').filter({ hasText: fullText[mode] }).click();
  }

  async setRepeatMonthly(enabled: boolean) {
    // same hidden 0x0 toggle-switch pattern as setEmailAlertsEnabled — click the visible slider.
    const checkbox = this.page.getByRole('checkbox', { name: 'Repeat the month budgets every month' });
    if (await checkbox.isChecked() !== enabled) {
      await checkbox.locator('xpath=ancestor::span[contains(@class,"budget_rf_switch")][1]/span[contains(@class,"budget_rf_switch_slider")]').click();
    }
  }

  async setEmailAlertsEnabled(enabled: boolean) {
    // the real <input id="rules_email_alerts"> is a visually hidden 0x0 node (no <label for>
    // either) inside <span class="budget_rf_switch">...<span class="budget_rf_switch_slider">
    // — the slider span is the actual clickable toggle surface.
    const checkbox = this.page.getByRole('checkbox', { name: 'Also send alerts by e-mail' });
    if (await checkbox.isChecked() !== enabled) {
      await checkbox.locator('xpath=ancestor::span[contains(@class,"budget_rf_switch")][1]/span[contains(@class,"budget_rf_switch_slider")]').click();
    }
  }

  async setDigestCadence(value: 'Off' | 'Every week' | 'Every month') {
    await this.page.getByRole('combobox', { name: 'Summary e-mail' }).selectOption(value);
  }

  /** Toggles a recipient checkbox by the member's display name (the checkbox's
   * accessible name is "<Name> <email>", so a partial/name-only match via
   * getByRole is used). */
  async setRecipientChecked(memberName: string, checked: boolean) {
    const checkbox = this.page.getByRole('checkbox', { name: new RegExp('^' + memberName) });
    if (await checkbox.isChecked() !== checked) {
      await checkbox.click();
    }
  }

  get noRecipientsChosenNote(): Locator {
    return this.page.getByText('Nobody is chosen yet, so no e-mail is sent.');
  }

  get recipientsNotListedNote(): Locator {
    return this.page.getByText(/more member\(s\) of this project are not listed/);
  }

  // --- Admin Settings page (Configure) — default categories & master switch ---

  async gotoPluginConfigure() {
    await this.page.goto('/settings/plugin/redmineflux_budget_and_audit');
    // Redmine 7's "Confirm your password to continue" step-up gate (new in
    // 7, not present in 6) expires after a time window, not just once per
    // login — auth.setup.ts clears it up front, but a long serial suite can
    // still hit it again on a later visit once that window has passed.
    // Clear it inline, every visit, rather than relying on setup alone.
    const confirmField = this.page.getByRole('textbox', { name: 'Password*' });
    if (await confirmField.isVisible().catch(() => false)) {
      const admin = getAdminCredentials();
      await confirmField.fill(admin.password);
      await this.page.getByRole('button', { name: 'Submit' }).click();
    }
  }

  async setSendBudgetEmails(enabled: boolean) {
    const checkbox = this.page.getByRole('checkbox', { name: 'Send budget e-mails' });
    if (await checkbox.isChecked() !== enabled) {
      await checkbox.click();
    }
  }

  async setDefaultCategoriesMode(mode: 'Built-in list' | 'My own list') {
    const fullText = mode === 'Built-in list'
      ? 'Built-in list (13 categories)Our standard set for software projects'
      : 'My own listChoose exactly the categories your projects need';
    await this.page.locator('label').filter({ hasText: fullText }).click();
  }

  get addCustomCategoryInput(): Locator {
    return this.page.getByRole('textbox', { name: /New category name/ });
  }

  async addCustomCategory(name: string) {
    await this.addCustomCategoryInput.fill(name);
    await this.page.getByRole('button', { name: 'Add' }).click();
  }

  async applyPluginSettings() {
    await this.page.getByRole('button', { name: 'Apply' }).click();
  }

  /** Raw-textarea escape hatch for TC-BGA-217/218/219/220 — bypasses the JS
   * category-list editor entirely (duplicate/length/count checks are
   * client-side only) by writing `settings[default_categories]` directly via
   * a same-origin `fetch()` POST, same pattern as `fetchFormPostDirect`. */
  async applyPluginSettingsRaw(defaultCategoriesRaw: string, sendEmail: boolean): Promise<{ status: number }> {
    return this.page.evaluate(async ({ cats, sendEmail }) => {
      const tokenEl = document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null;
      const token = tokenEl?.content ?? '';
      const body = new URLSearchParams();
      body.set('authenticity_token', token);
      body.set('settings[send_email]', sendEmail ? '1' : '0');
      body.set('settings[default_categories]', cats);
      const res = await fetch('/settings/plugin/redmineflux_budget_and_audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-CSRF-Token': token },
        body: body.toString(),
        credentials: 'same-origin',
      });
      return { status: res.status };
    }, { cats: defaultCategoriesRaw, sendEmail });
  }

  // --- Dashboard: Pace / Forecast / Trend (RBA-025) ---

  /** Reads the Dashboard's "At current pace, lasts" card: its value+unit text
   * and its sub-label (a "until about <date>" forecast, the generic
   * "based on the last 4 weeks" note, or "no recent time logged" when there
   * is no pace at all). Found by its own label text, since the card has no
   * id — the icon/tone are shared styling, not unique selectors. */
  async paceCard(): Promise<{ valueText: string; subText: string }> {
    return this.page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.budget_rf_card'));
      const card = cards.find((c) => c.querySelector('.budget_rf_card_label')?.textContent?.trim() === 'At current pace, lasts');
      if (!card) throw new Error('Pace card not found on Dashboard');
      return {
        valueText: (card.querySelector('.budget_rf_card_value')?.textContent ?? '').trim(),
        subText: (card.querySelector('.budget_rf_card_sub')?.textContent ?? '').trim(),
      };
    });
  }

  /** The Categories table row's own "runs out ~ <date>" forecast note next
   * to its Remaining cell — `null` when absent (no forecast, or a forecast
   * further out than 180 days, per the view's own cutoff). */
  async categoryForecastText(categoryName: string): Promise<string | null> {
    const note = this.categoryRow(categoryName).locator('.budget_rf_forecast');
    return (await note.count()) > 0 ? ((await note.textContent())?.trim() ?? null) : null;
  }

  /** Whether the Dashboard's "Spent vs approved, last 12 weeks" trend chart
   * section is present (absent entirely under a Period filter, or when
   * neither approved nor spent totals are positive). */
  async trendSectionVisible(): Promise<boolean> {
    return (await this.page.locator('#budget_rf_trend').count()) > 0;
  }

  /** The Dashboard's own "Budget by version" section row for `versionName`
   * (distinct from the separate Budget > Versions management page, which has
   * no Forecast column at all) — scoped to `#budget_rf_versions` so the two
   * never get confused when read from the same page. */
  dashboardVersionRow(versionName: string): Locator {
    return this.page.locator('#budget_rf_versions').getByRole('row', { name: new RegExp(`^${versionName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} `) });
  }

  /** The Dashboard Versions section's own Forecast column text for one
   * version — a "runs out ~ <date>" string, or "—" when there's no pace or
   * no remaining budget. Column order: Version, Approved, Spent, Remaining,
   * Usage, Forecast, Status (index 5). */
  async dashboardVersionForecastText(versionName: string): Promise<string> {
    const cells = this.dashboardVersionRow(versionName).getByRole('cell');
    return (await cells.nth(5).textContent())?.trim() ?? '';
  }

  // --- Time-entry form: live budget hints while logging time (RBA-025) ---

  /** Creates a core Redmine issue with both a category and a Target version
   * assigned — used so the issue's version carries its own approved budget
   * (set separately via `setVersionBudgetField()`/`submitVersionBudgets()`)
   * for the time-entry form's version-budget hint TCs. Returns the issue's
   * numeric id. */
  async createIssueWithVersion(subject: string, versionName: string, categoryName?: string): Promise<number> {
    await this.page.goto(this.projectUrl('/issues/new'));
    await this.page.getByRole('textbox', { name: 'Subject' }).fill(subject);
    if (categoryName) {
      await this.page.getByRole('combobox', { name: 'Category' }).selectOption({ label: categoryName });
    }
    await this.page.getByRole('combobox', { name: 'Target version' }).selectOption({ label: versionName });
    await this.page.locator('input[value="Create"]').click();
    const match = this.page.url().match(/\/issues\/(\d+)/);
    if (!match) throw new Error(`Issue creation did not redirect to /issues/:id (got ${this.page.url()})`);
    return Number(match[1]);
  }

  /** Opens the "New time entry" form for an issue — the real Redmine
   * time-log page the plugin's `TimeEntryHintHook` renders its live budget
   * hints into (`view_timelog_edit_form_bottom`) — WITHOUT submitting, so
   * the hints can be read before any entry is created. */
  async gotoNewTimeEntry(issueId: number) {
    await this.page.goto(`/issues/${issueId}/time_entries/new`);
  }

  /** The time-entry form's version-budget hint/warning (`#budget_rf_version_hint`)
   * — `null` when absent (the issue's version has no approved budget, or a
   * restricted viewer is below the plugin's 90% threshold). Covers both the
   * full "<version>: version budget: Xh left of Yh approved" hint a
   * dashboard-permitted user sees, and the figure-free short notice a
   * non-permitted user sees once usage crosses 90%. */
  async versionHintText(): Promise<string | null> {
    const hint = this.page.locator('#budget_rf_version_hint');
    return (await hint.count()) > 0 ? ((await hint.textContent())?.trim() ?? null) : null;
  }
}
