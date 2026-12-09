import { Page, expect } from '@playwright/test';

/**
 * Shared behavior for every page object in this plugin's suite.
 * Plugin-specific page objects (e.g. HelpdeskTicketPage) should extend this.
 *
 * NAVIGATION POLICY (added 2026-08-25): an audit found every page object's
 * open*() method navigated via goto(deepUrl) exclusively — zero clicks
 * through real nav links/tabs/menus anywhere in this suite. That means the
 * automation could never catch a broken or missing nav link (e.g.
 * BUG-HLP-005: `/rf_slas` and `/rf_support_levels` are reachable by URL but
 * have NO link to them anywhere in the UI), and doesn't exercise the app the
 * way a real user/agent/customer does.
 *
 * From now on, page objects should reach a screen by clicking through
 * clickTopNav()/clickProjectTab()/clickHelpdeskSubNav()/clickSettingsTab()
 * below, chained from a plain entry-point goto() (logging in, or landing on
 * a project's Overview) — NOT by goto()-ing straight to the target URL.
 * The one deliberate exception: a method whose entire point is to prove a
 * screen is reachable ONLY by direct URL with no nav path to it (see
 * HelpdeskSlaPage.openGlobalListViaDirectUrl() /
 * HelpdeskSupportLevelPage.openGlobalListViaDirectUrl(), both tied to
 * BUG-HLP-005) — those keep goto() on purpose and are named ...ViaDirectUrl
 * so the distinction is never ambiguous at the call site.
 */
export class BasePage {
  constructor(protected readonly page: Page) {}

  /**
   * RETRY ADDED 2026-09-14 (found live via provision.setup.ts, first time
   * this suite ever ran a long unbroken chain of goto() calls one after
   * another with no intervening user-paced clicks): occasionally throws
   * `net::ERR_ABORTED; maybe frame was detached?` — Playwright's own
   * navigation racing against some in-page async activity from the
   * PREVIOUS page (e.g. a still-settling redirect/AJAX call) that hadn't
   * fully quiesced yet. Retrying once resolves it every time observed live;
   * a real 404/permission error still surfaces normally on the retry.
   */
  async goto(path: string) {
    try {
      await this.page.goto(path);
    } catch (err) {
      if (String(err).includes('ERR_ABORTED')) {
        await this.page.goto(path);
      } else {
        throw err;
      }
    }
  }

  async isVisible(selector: string): Promise<boolean> {
    return this.page.locator(selector).isVisible().catch(() => false);
  }

  /** Asserts a named row/link is genuinely absent from the current page — the negative counterpart to the assertRowVisible()-style checks each entity page object exposes (e.g. after a filter that should exclude it). */
  async assertRowNotVisible(name: string) {
    await expect(this.page.getByRole('link', { name, exact: true })).toHaveCount(0);
  }

  /** Shared click-by-accessible-name helper backing all four nav methods below. */
  protected async clickNavLink(label: string) {
    await this.page.getByRole('link', { name: label, exact: true }).click();
  }

  /**
   * Redmine's persistent top application menu — Home / My page / Projects /
   * "Helpdesk Command Center" / Administration / Help. Present on every page
   * for Admin/Agent roles; NOT present for the Customer role, whose top nav
   * collapses to just My account/Sign out/"My Helpdesk" (confirmed live
   * 2026-08-24 testing the Customer login flow — see BUG-HLP-006).
   *
   * DELIBERATELY scoped to `#top-menu` (added 2026-09-14, found live via
   * provision.setup.ts): a project's own Settings > Issue tracking tab
   * renders ITS OWN unrelated "Administration" links (to /trackers and
   * /custom_fields, next to the Trackers/Custom fields permission tables) —
   * an unscoped getByRole('link', {name:'Administration'}) matches all 3 and
   * throws a strict-mode ambiguity error. #top-menu is unique to the real
   * top nav bar (confirmed via the live error's own locator resolution).
   */
  async clickTopNav(label: string) {
    await this.page.locator('#top-menu').getByRole('link', { name: label, exact: true }).click();
  }

  /**
   * A project's own standard menu tabs — Overview/Activity/Issues/.../
   * Helpdesk/Settings/etc. Call after landing on any page within that
   * project (e.g. after goto(`/projects/${identifier}`) as the one
   * acceptable entry-point goto, or after clickTopNav('Projects') and
   * picking the project from the list).
   */
  async clickProjectTab(label: string) {
    await this.clickNavLink(label);
  }

  /**
   * An item in the Helpdesk sub-nav. Shared markup between two different
   * contexts with DIFFERENT label sets — pick the right one per page object:
   *  - Command Center rail (6 items, confirmed 2026-12-09): Helpdesk
   *    Dashboard, Helpdesk Tickets, Reports, People, Helpdesk Settings, Help.
   *  - A project's own Helpdesk tab (5 items, confirmed 2026-12-09 —
   *    UPDATED, "Helpdesk SLA" removed entirely by Feature #129811's
   *    Connected Setup Flow; SLAs are now global-only, see HelpdeskSlaPage.ts):
   *    Helpdesk Dashboard, Helpdesk Tickets, Knowledgebase, Organization, Settings.
   *
   * DELIBERATELY scoped to the `<ul>` containing "Helpdesk Dashboard"
   * (added 2026-08-25), NOT a bare page-wide link lookup: a project's own
   * Helpdesk tab renders the standard Redmine project menu (which has its
   * OWN "Settings" tab, e.g. `/projects/:id/settings`) at the same time as
   * this sub-nav (whose "Settings" is a DIFFERENT link, e.g.
   * `/projects/:id/helpdesk/settings`) — an unscoped
   * getByRole('link', {name:'Settings'}) would match both and throw a
   * strict-mode ambiguity error. Scoping to the list containing "Helpdesk
   * Dashboard" (unique to this sub-nav in both its contexts) resolves it.
   */
  async clickHelpdeskSubNav(label: string) {
    const subNav = this.page
      .getByRole('list')
      .filter({ has: this.page.getByRole('link', { name: 'Helpdesk Dashboard', exact: true }) });
    await subNav.getByRole('link', { name: label, exact: true }).click();
  }

  /**
   * A tab within whichever Helpdesk Settings screen is currently loaded.
   * Two different Settings screens exist with DIFFERENT tab sets:
   *  - Global (Command Center → "Helpdesk Settings", confirmed 2026-12-09):
   *    Holiday, Products, Email Configuration, Status Notifications, Canned
   *    Responses, Support Packages, SLA policies.
   *  - Project-level (project's Helpdesk tab → "Settings", UPDATED
   *    2026-12-09 — "Holiday" removed here too by the Connected Setup Flow,
   *    holidays are reachable only via the global screen now): Products,
   *    Support Level.
   *
   * CORRECTION 2026-12-09: the "Products" ambiguity warning below is STALE —
   * the Command Center rail no longer has its own "Products" link at all
   * (rail is now Dashboard/Tickets/Reports/People/Helpdesk Settings/Help
   * only, confirmed live), so `clickSettingsTab('Products')` is unambiguous.
   * HelpdeskProductPage.openList() now goes via Helpdesk Settings → Products
   * tab using this method.
   */
  async clickSettingsTab(label: string) {
    await this.clickNavLink(label);
  }

  /**
   * A table row identified by matching text anywhere in it — the shared
   * pattern every Settings-entity list table uses (Organization/SLA/Support
   * Level/Product/Customer/Canned Response/Holiday) to find "the row for
   * this named record" before clicking its Edit link or reading another
   * column. Added 2026-08-25 to replace the same `this.page.locator('tr', {
   * hasText: ... })` expression that was previously duplicated inline in
   * every page object's openEdit()-style method.
   */
  protected row(rowIdentifier: string) {
    return this.page.locator('tr', { hasText: rowIdentifier });
  }

  /**
   * Reads one column's text from the row identified by `rowIdentifier`, by
   * column header label rather than a hardcoded index — works for any of
   * the Settings-entity list tables since they're all standard
   * `<table>/<th>/<td>` markup with cells in the same order as their
   * headers (confirmed live 2026-08-24/25 across Organization, SLA, Support
   * Level, Product, Customer). Added 2026-08-25: previously these page
   * objects could click a named row's Edit/Delete link but had no way to
   * read any OTHER column's value (e.g. Support Level's "Escalation To",
   * Organization's "User Count") without opening Edit first.
   *
   * Scopes to the specific `<table>` containing that row so a page with
   * multiple tables (none currently, but Ticket List's filter/column UI is
   * a good example of a page with more than one collection) can't match the
   * wrong one's header row.
   */
  protected async getRowCellText(rowIdentifier: string, columnHeader: string): Promise<string | null> {
    const table = this.page.locator('table').filter({ has: this.page.locator('tr', { hasText: rowIdentifier }) });
    const headers = await table.locator('th').allTextContents();
    const columnIndex = headers.findIndex(h => h.trim() === columnHeader);
    if (columnIndex === -1) {
      throw new Error(`Column header "${columnHeader}" not found in this table. Available headers: ${headers.map(h => h.trim()).join(', ')}`);
    }
    return table.locator('tr', { hasText: rowIdentifier }).locator('td').nth(columnIndex).textContent();
  }

  /**
   * Reads a label/value pair from this plugin's shared "detail page" markup.
   *
   * REWRITTEN 2026-12-09: the old `.rf_helpdesk_fact` structure is GONE —
   * confirmed live, both the Organization detail page and Customer 360 now
   * render this as a real `<dl class="rf_helpdesk_def">` with one
   * `<div class="rf_helpdesk_def_item"><dt>label</dt><dd>value</dd></div>`
   * per field (Organization: Website, Phone Number, Number of Employees,
   * Organization Address, ...; Customer 360: Login, Email, Organization
   * Name, Customer since, Last Login, ...). The whole page's prior "Basic
   * Information" card layout changed too (new tabs: Overview/Customers/
   * Service plans/Prepaid hours history on Organization), but this method
   * only needs the item markup itself.
   *
   * `dt`'s own text match is exact (not substring) so `getFactValue('Login')`
   * can't also match "Last Login" — the same strict-mode risk the old
   * `.rf_helpdesk_fact` version had to guard against (fixed 2026-09-14),
   * still relevant here since `dt` labels are plain text nodes.
   */
  protected async getFactValue(label: string): Promise<string | null> {
    const item = this.page
      .locator('.rf_helpdesk_def_item')
      .filter({ has: this.page.locator('dt').getByText(label, { exact: true }) });
    const text = await item.locator('dd').textContent();
    return text?.trim() ?? null;
  }
}
