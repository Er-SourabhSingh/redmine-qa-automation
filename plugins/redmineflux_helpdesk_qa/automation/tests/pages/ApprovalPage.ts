import { Page, expect } from '@playwright/test';

/** Approval schema, project assignment, ticket approval card and approver dashboard. */
export class ApprovalPage {
  constructor(readonly page: Page) {}
  card() { return this.page.locator('#rf-helpdesk-approval'); }
  decideForm() { return this.card().locator('.rf_helpdesk_approval_decide'); }
  approveButton() { return this.card().locator('button[name=decision][value=approve]'); }
  withdrawButton() { return this.card().locator('[data-rf-approval-open="rf-helpdesk-approval-withdraw-modal"]'); }
  requestButton() { return this.card().locator('[data-rf-approval-open="rf-helpdesk-approval-request-modal"]').first(); }
  status() { return this.page.locator('#content .attributes .status .value').first(); }

  async open(id: number) { await this.page.goto(`/issues/${id}`); }

  private async submitAndWait(click: () => Promise<void>) {
    const done = this.page.waitForResponse(r => r.request().method() === 'POST');
    await click();
    await done;
    await this.page.waitForLoadState();
  }

  async request() {
    await this.requestButton().click();
    await this.submitAndWait(() => this.page.locator('#rf-helpdesk-approval-request-modal button[type=submit]').click());
  }

  async pickAndRequest(names: string[]) {
    await this.requestButton().click();
    const modal = this.page.locator('#rf-helpdesk-approval-request-modal');
    await modal.locator('#rf-helpdesk-approval-origin-ticket').check();
    for (let i = 0; i < names.length; i++) await modal.locator(`#rf-helpdesk-approval-approver-${i + 1}`).selectOption({ label: names[i] });
    await modal.locator('#rf-helpdesk-approval-order').selectOption('sequence');
    await this.submitAndWait(() => modal.locator('button[type=submit]').click());
  }

  async decide(decision: 'approve' | 'reject', comment = '') {
    await this.card().locator('#rf-helpdesk-approval-comment').fill(comment);
    await this.submitAndWait(() => this.card().locator(`button[name=decision][value=${decision}]`).click());
  }

  async withdraw() {
    await this.withdrawButton().click();
    await this.submitAndWait(() => this.page.locator('#rf-helpdesk-approval-withdraw-modal button[type=submit]').click());
  }

  /** Quick approve from the row of the Approver Dashboard. */
  async approveFromDashboard(subject: string) {
    await this.page.goto('/rf_helpdesk/approvals');
    await this.page.locator('#content tr', { hasText: subject }).locator('[data-decision=approve]').click();
    await this.submitAndWait(() => this.page.locator('#rf-helpdesk-approval-quick [type=submit]').click());
  }

  /** POSTs to an approval URL with the page's CSRF token. */
  async post(path: string, body: Record<string, string> = {}): Promise<number> {
    return this.page.evaluate(async ([url, data]) => {
      const token = document.querySelector<HTMLMetaElement>('meta[name=csrf-token]')!.content;
      const r = await fetch(url as string, { method: 'POST', headers: { 'X-CSRF-Token': token }, body: new URLSearchParams(data as Record<string, string>), redirect: 'manual' });
      return r.status;
    }, [path, body] as const);
  }

  async ensureSchema(name: string, role: string, users: string[]) {
    await this.page.goto('/rf_helpdesk_approval_schemas');
    if (await this.page.locator('#content', { hasText: name }).count()) return;
    await this.page.goto('/rf_helpdesk_approval_schemas/new');
    await this.page.locator('#schema_name').fill(name);
    const field = (i: number, f: string) => this.page.locator(`[name="levels[${i}][${f}]"]`);
    if (!(await field(0, 'name').count())) await this.page.locator('[data-rf-approval-level-add]').click();
    await field(0, 'name').fill('Manager sign-off');
    await field(0, 'approver_type').selectOption('role');
    await field(0, 'role_id').selectOption({ label: role });
    await field(0, 'mode').selectOption('any');
    await this.page.locator('[data-rf-approval-level-add]').click();
    const second = this.page.locator('[name$="[name]"][name^="levels"]').nth(1);
    const prefix = (await second.getAttribute('name'))!.replace('[name]', '');
    await second.fill('Two specialists');
    await this.page.locator(`[name="${prefix}[approver_type]"]`).selectOption('users');
    // The plugin hides this <select> behind its own multi-select widget; options read "Name (login)".
    await this.page.locator(`select[name="${prefix}[user_ids][]"]`).evaluate((el: HTMLSelectElement, names) => {
      for (const o of Array.from(el.options)) o.selected = names.some(n => o.text.startsWith(`${n} (`));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, users);
    await this.page.locator(`[name="${prefix}[mode]"]`).selectOption('all');
    await this.page.locator('#content').locator('input[type=submit], button[type=submit]').last().click();
    await this.page.locator('#flash_notice').waitFor();
  }

  async unlink(project: string, tracker: string) {
    await this.page.goto(`/projects/${project}/helpdesk/settings?tab=approvals`);
    const remove = this.page.locator(`a.rf-delete-btn[data-item-name="${tracker}"]`);
    if (!(await remove.count())) return;
    await remove.click();
    await this.page.getByRole('button', { name: /^(delete|remove|confirm|yes|ok)/i }).filter({ visible: true }).last().click();
    await expect(remove).toHaveCount(0);
  }

  async link(project: string, trackerId: number, schema: string) {
    await this.page.goto(`/projects/${project}/helpdesk/settings?tab=approvals`);
    const select = this.page.locator(`#rf-helpdesk-approval-schema-${trackerId}`);
    if ((await select.locator('option:checked').innerText()).trim() === schema) return;
    await select.selectOption({ label: schema });
    await this.page.locator('#rf-helpdesk-approval-assign-save').click();
    await this.page.locator('#flash_notice').waitFor();
  }
}
