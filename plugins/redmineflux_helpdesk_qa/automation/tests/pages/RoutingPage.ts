import { Page, expect } from '@playwright/test';

export interface RuleInput {
  name: string;
  product?: string;
  tracker?: string;
  organization?: string;
  group?: string;
}

/** Project Helpdesk > Settings > Routing rules. */
export class RoutingPage {
  constructor(readonly page: Page, readonly project: string) {}

  async open() {
    await this.page.goto(`/projects/${this.project}/helpdesk/settings?tab=routing_rules`);
  }

  rows() { return this.page.locator('table.rf_hd_routing_table tbody tr'); }
  row(name: string) { return this.rows().filter({ hasText: name }); }

  async openNew() {
    await this.page.goto(`/projects/${this.project}/rf_routing_rules/new`);
  }

  async fill(rule: Partial<RuleInput>) {
    if (rule.name !== undefined) await this.page.locator('#routing_rule_name').fill(rule.name);
    for (const [field, value] of [['product', rule.product], ['tracker', rule.tracker], ['organization', rule.organization]] as const) {
      if (value) await this.select(`#routing_rule_${field}_id`, value);
    }
    if (rule.group) await this.select('#routing_rule_group_id', rule.group);
  }

  async save() {
    await this.page.locator('form:has(#routing_rule_name) input[type=submit]').first().click();
    await this.page.waitForLoadState();
  }

  async create(rule: RuleInput) {
    await this.openNew();
    await this.fill(rule);
    await this.save();
    await expect(this.row(rule.name)).toHaveCount(1);
  }

  async deleteAll() {
    await this.open();
    while (await this.rows().count()) await this.delete(0);
  }

  async delete(index = 0) {
    const before = await this.rows().count();
    await this.rows().nth(index).locator('a.rf-delete-btn').click();
    await this.page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(this.rows()).toHaveCount(before - 1);
  }

  async setActive(name: string, active: boolean) {
    const done = this.page.waitForResponse(r => r.url().includes('toggle_active'));
    await this.row(name).locator('.routing-rule-active-toggle').setChecked(active, { force: true });
    expect((await done).ok()).toBeTruthy();
  }

  async moveUp(name: string) {
    await this.row(name).getByRole('button', { name: 'Move up' }).click();
    await this.page.waitForLoadState();
  }

  async dryRun(product: string) {
    await this.open();
    await this.select('#routing_test_product_id', product);
    await this.page.locator('#rf-routing-test-form input[type=submit]').click();
    await this.page.waitForLoadState();
    return this.page.locator('#rf-routing-test-result');
  }

  /** Selects by option text, ignoring a member count such as "QA Telecom (2)". */
  private async select(selector: string, text: string) {
    const option = this.page.locator(`${selector} option`, { hasText: text }).first();
    await option.waitFor({ state: 'attached' });
    await this.page.locator(selector).selectOption((await option.getAttribute('value'))!, { force: true });
  }
}
