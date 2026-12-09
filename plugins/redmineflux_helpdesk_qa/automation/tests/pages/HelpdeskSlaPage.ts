import { Page, expect } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * Helpdesk Settings › SLA policies (/rf_helpdesk/setting?tab=global_slas,
 * backed by `RfHelpdeskGlobalSla` / `/rf_helpdesk_global_slas`).
 *
 * REWRITTEN 2026-12-09 (Feature #129811, "Connected setup flow with global
 * SLA, Service plans and guided Get started"). SLAs are no longer managed
 * per-project via a project's own "Helpdesk SLA" sidebar item — that item no
 * longer exists at all (confirmed live, `HELPDESK_CONNECTED_SETUP.md`
 * TC-HLP-528: project Helpdesk rail is Dashboard/Tickets/Knowledgebase/
 * Organizations/Settings only). SLAs are now created/managed in ONE place —
 * Helpdesk Command Center → Helpdesk Settings → "SLA policies" tab — and a
 * single SLA can still apply to just one project (not only globally): the
 * New/Edit form has an "Applies to" dropdown (`All projects (global)` or a
 * specific project name), replacing the old hidden `project_id` field that
 * used to be set implicitly by which project's own SLA tab you arrived from.
 * The list itself (confirmed live, TC-HLP-527) has no "Applies to" column and
 * no filter chips — just a search box — so this page object's `exists()`
 * checks by Name only (Name is still refused as a duplicate server-side
 * regardless of which project a new SLA would apply to, so Name alone is a
 * reliable global existence check).
 *
 * The OLD `/rf_slas` routes this page object used to bypass-test (BUG-HLP-005,
 * closed 2026-08-31 — confirmed via direct URL that they return a genuine
 * 404) are doubly dead now: not just unreachable via nav, but backed by a
 * different, now-removed model entirely (`RfHelpdeskGlobalSla` replaced
 * whatever `Sla`/`RfSla` model `/rf_slas` used). Not reproduced here — that
 * bug's own closure evidence lives in `bugs/closed/BUG-HLP-005.md`, and
 * re-verifying an already-closed historical bug isn't this page object's job.
 *
 * Confirmed live 2026-08-24 (pre-rewrite, still true post-rewrite):
 * - Duplicate Name refused with "SLA Name has already been taken" (TC-HLP-343).
 * - Cross-field validation: "Resolution Time must be greater than or equal to
 *   the Response Time" (TC-HLP-118).
 * - Active checkbox: BUG-HLP-003's Edit-form-checkbox-doesn't-persist defect
 *   was for Organization/SLA/Canned Response and was CLOSED 2026-08-27 (fix
 *   confirmed on all three via the real Edit form) — `edit()` below now
 *   exposes `active` directly; no separate list-toggle workaround needed.
 * - "SLA Agreement" is Redmine's standard AJAX multi-attachment widget
 *   (`input[type="file"][name="attachments[dummy][file]"]`).
 */
type WeekDay = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';

export class HelpdeskSlaPage extends BasePage {
  private readonly nameInput = this.page.getByLabel('SLA Name *');
  private readonly appliesToSelect = this.page.getByLabel('Applies to');
  private readonly descriptionInput = this.page.getByLabel('Description');
  private readonly firstResponseTimeInput = this.page.getByLabel('First Response Time *');
  private readonly resolutionTimeInput = this.page.getByLabel('Resolution Time *');
  private readonly activeCheckbox = this.page.getByLabel('Active');
  private readonly saveButton = this.page.getByRole('button', { name: 'Save' });

  // "SLA Agreement" — Redmine's standard AJAX attachment widget, not a plain
  // file input. The visible "Choose File" button triggers this hidden
  // native input; do not target the button itself with setInputFiles().
  private readonly agreementFileInput = this.page.locator('input[name="attachments[dummy][file]"]');

  // List view (/rf_helpdesk/setting?tab=global_slas) — real <table>, columns
  // S.No/SLA Name/First Response Time/Resolution Time/Active/Action, no
  // "Applies to" column, no filter chips (confirmed live, TC-HLP-527). The
  // Settings page's several tabs' search boxes all share id="search" (same
  // accessibility quirk as Canned Responses/Holiday/Products) — disambiguate
  // via placeholder text, never `#search` directly.
  private readonly searchInput = this.page.getByPlaceholder('Search SLA policies...');
  private readonly applyFiltersButton = this.page.getByRole('button', { name: 'Apply Filters' });
  private readonly clearFiltersLink = this.page.getByRole('link', { name: 'Clear' });

  private readonly workingDayCheckboxes = {
    monday: this.page.getByLabel('Monday'),
    tuesday: this.page.getByLabel('Tuesday'),
    wednesday: this.page.getByLabel('Wednesday'),
    thursday: this.page.getByLabel('Thursday'),
    friday: this.page.getByLabel('Friday'),
    saturday: this.page.getByLabel('Saturday'),
    sunday: this.page.getByLabel('Sunday'),
  };

  /**
   * Real nav path: Helpdesk Command Center rail → "Helpdesk Settings" →
   * "SLA policies" tab.
   *
   * BUG FIX 2026-12-09: a fresh Playwright test starts on a blank page even
   * with a restored auth session (storageState only restores cookies, not
   * navigation state) — goto('/') is the one sanctioned entry-point
   * navigation BasePage's own policy allows, landing on the authenticated
   * home page so the top nav actually exists to click. This was missing
   * here (every other page object's openList()-equivalent already has it) —
   * confirmed live via a real failing test: calling this as the very first
   * navigation of a fresh test timed out waiting for "Helpdesk Command
   * Center" on an empty page. Previously unnoticed because every existing
   * caller (provision.setup.ts, HELPDESK_CUSTOMERS_ORGANIZATIONS.spec.ts)
   * happened to call this only after some other navigation had already
   * loaded a real page first.
   */
  async openGlobalList() {
    await this.goto('/');
    await this.clickTopNav('Helpdesk Command Center');
    await this.clickHelpdeskSubNav('Helpdesk Settings');
    await this.clickSettingsTab('SLA policies');
  }

  /**
   * Call after openGlobalList() — clicks "New SLA policy".
   *
   * Same empty-state duplicate-link pattern seen elsewhere in this plugin
   * (HelpdeskCustomerPage.openNew() etc.) is NOT assumed fixed here since not
   * yet re-confirmed against this screen specifically — `.first()` is safe
   * either way (header button is always first in DOM order).
   */
  async openNew() {
    await this.openGlobalList();
    await this.page.getByRole('link', { name: 'New SLA policy' }).first().click();
  }

  /** Real nav path: openGlobalList() first, then this clicks the named row's "Edit" link. */
  async openEdit(slaName: string) {
    await this.openGlobalList();
    await this.row(slaName).getByRole('link', { name: 'Edit' }).click();
  }

  /** Reads the "Active" column for the named row — call after openGlobalList(). */
  async getActiveStatus(slaName: string): Promise<string | null> {
    return this.getRowCellText(slaName, 'Active');
  }

  /**
   * True if an SLA with this Name already exists ANYWHERE (global list has no
   * per-project filter, and Name is a server-side-unique field regardless of
   * which project the SLA applies to) — used by provisioning's
   * check-before-create (Customer Project Access silently requires at least
   * one SLA selectable for the project, or customer creation fails — see
   * provision.setup.ts's baseline-data step).
   */
  async exists(slaName: string): Promise<boolean> {
    await this.openGlobalList();
    return this.row(slaName).isVisible().catch(() => false);
  }

  /** Real nav path: openGlobalList() → New SLA policy → fill form → Save. */
  async create(options: {
    name: string;
    /** A project name (e.g. "Helpdesk QA Alpha") to scope this SLA to, or omit for "All projects (global)" (the form's own default). */
    appliesToProject?: string;
    description?: string;
    firstResponse: { value: number; unit: 'Minutes' | 'Hours' };
    resolution: { value: number; unit: 'Minutes' | 'Hours' | 'Days' };
    workingDays?: WeekDay[];
    active?: boolean;
    agreementFilePath?: string;
  }) {
    await this.openNew();
    await this.nameInput.fill(options.name);
    if (options.appliesToProject) await this.appliesToSelect.selectOption({ label: options.appliesToProject });
    if (options.description) await this.descriptionInput.fill(options.description);
    await this.setFirstResponseTime(options.firstResponse.value, options.firstResponse.unit);
    await this.setResolutionTime(options.resolution.value, options.resolution.unit);
    if (options.workingDays) await this.setWorkingDays(options.workingDays);
    if (options.active === false) await this.activeCheckbox.uncheck();
    if (options.agreementFilePath) await this.uploadAgreement(options.agreementFilePath);
    await this.saveButton.click();
  }

  /** Call after openEdit(). Only fills what's provided — leaves other fields untouched. */
  async edit(options: {
    name?: string;
    appliesToProject?: string;
    description?: string;
    firstResponse?: { value: number; unit: 'Minutes' | 'Hours' };
    resolution?: { value: number; unit: 'Minutes' | 'Hours' | 'Days' };
    active?: boolean;
    agreementFilePath?: string;
  }) {
    if (options.name) await this.nameInput.fill(options.name);
    if (options.appliesToProject) await this.appliesToSelect.selectOption({ label: options.appliesToProject });
    if (options.description) await this.descriptionInput.fill(options.description);
    if (options.firstResponse) await this.setFirstResponseTime(options.firstResponse.value, options.firstResponse.unit);
    if (options.resolution) await this.setResolutionTime(options.resolution.value, options.resolution.unit);
    if (options.active === true) await this.activeCheckbox.check();
    if (options.active === false) await this.activeCheckbox.uncheck();
    if (options.agreementFilePath) await this.uploadAgreement(options.agreementFilePath);
    await this.saveButton.click();
  }

  /**
   * Confirmed live 2026-08-24 — full delete flow actually exercised against a
   * throwaway "CRUD Test SLA": click opens the "Delete SLA? Are you sure..."
   * modal, clicking its own Delete button removes the row. Same
   * a.rf-delete-btn[data-item-name] pattern as every other Helpdesk Settings
   * entity. Not re-confirmed against this rewritten screen yet — flagged for
   * a follow-up live pass before relying on it in a new spec.
   */
  async delete(slaName: string) {
    await this.page.locator(`a.rf-delete-btn[data-item-name="${slaName}"]`).click();
    await this.page.getByRole('button', { name: 'Delete' }).click();
  }

  /** Confirmed live 2026-08-24 — exact message: "SLA Name has already been taken". */
  async assertDuplicateNameRefused() {
    await expect(this.page.getByText(/already been taken/i)).toBeVisible();
  }

  /** Confirmed live 2026-08-24 — exact message when Resolution < First Response Time. */
  async assertResolutionMustBeGreaterThanResponse() {
    await expect(this.page.getByText(/Resolution Time must be greater than or equal to the Response Time/i)).toBeVisible();
  }

  /**
   * TC-HLP-426: confirms the Global SLAs New form's "Applies to" dropdown is
   * a live, selectable field (not locked/hidden to one forced project) — the
   * whole point of the Connected Setup Flow's shared New/Edit SLA form
   * replacing the old per-project creation route. Call after openNew().
   */
  async assertAppliesToSelectable() {
    await expect(this.appliesToSelect).toBeVisible();
    await expect(this.appliesToSelect).toBeEnabled();
  }

  /**
   * Response/resolution unit dropdowns are plain <select> siblings of their
   * spinbutton, not independently labeled — select by visible option text.
   */
  async setFirstResponseTime(value: number, unit: 'Minutes' | 'Hours') {
    await this.firstResponseTimeInput.fill(String(value));
    await this.firstResponseTimeInput.locator('xpath=following-sibling::select[1]').selectOption({ label: unit });
  }

  async setResolutionTime(value: number, unit: 'Minutes' | 'Hours' | 'Days') {
    await this.resolutionTimeInput.fill(String(value));
    await this.resolutionTimeInput.locator('xpath=following-sibling::select[1]').selectOption({ label: unit });
  }

  async setWorkingDays(days: WeekDay[]) {
    for (const day of days) {
      await this.workingDayCheckboxes[day].check();
    }
  }

  /**
   * Uploads a file to "SLA Agreement". Waits for the widget's post-upload
   * state (filename + "Optional description" textboxes) before returning, so
   * a caller can immediately click Save without racing the async
   * /uploads.js request.
   */
  async uploadAgreement(filePath: string) {
    await this.agreementFileInput.setInputFiles(filePath);
    await this.page.getByPlaceholder('Optional description').waitFor({ state: 'visible' });
  }

  async assertRowVisible(name: string) {
    await expect(this.page.getByRole('link', { name })).toBeVisible();
  }

  async assertEmptyState() {
    await expect(this.page.getByText('No SLA policies yet')).toBeVisible();
  }

  async search(term: string) {
    await this.searchInput.fill(term);
    await this.applyFiltersButton.click();
  }

  async clearFilters() {
    await this.clearFiltersLink.click();
  }
}
