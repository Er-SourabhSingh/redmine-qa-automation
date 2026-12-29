import { Page, expect } from '@playwright/test';

/** Helpdesk Settings > Email Templates: list, editor, preview and version popups. */
export class EmailTemplatePage {
  constructor(readonly page: Page) {}
  content() { return this.page.locator('#content'); }
  row(key: string) { return this.page.locator(`tr[data-mail-key="${key}"]`); }
  errors() { return this.page.locator('#rf_et_save_errors, #rf_et_live_errors').filter({ visible: true }).first(); }
  resetButton() { return this.page.locator('.rf_et_reset_form button[type=submit]'); }
  previewModal() { return this.page.locator('#rf_et_preview_modal'); }
  versionsModal() { return this.page.locator('#rf_et_versions_modal'); }

  private query(project?: number) { return project ? `template_project_id=${project}` : ''; }

  async openList(project?: number) {
    await this.page.goto(`/rf_helpdesk/setting?tab=email_templates&${this.query(project)}`);
  }
  async openEditor(key: string, project?: number) {
    return this.page.goto(`/rf_helpdesk/email_templates/${key}/edit?${this.query(project)}`);
  }
  async projectId(name: string): Promise<number> {
    await this.openList();
    return Number(await this.page.locator('#template_project_id option', { hasText: name }).getAttribute('value'));
  }

  async fill(subject: string, body: string) {
    await this.page.locator('#rf_et_subject').fill(subject);
    await this.page.locator('#rf_et_body').fill(body);
  }
  async save(key: string, subject: string, body: string, project?: number) {
    await this.openEditor(key, project);
    await this.fill(subject, body);
    await this.clickSave();
    await expect(this.page.locator('#flash_notice')).toBeVisible();
  }
  async clickSave() { await this.page.locator('#rf_et_form button[type=submit]').click(); }

  /** Back to the built-in (or global) text; does nothing when the scope has no own text. */
  async reset(key: string, project?: number) {
    await this.openEditor(key, project);
    if (!(await this.resetButton().count())) return;
    await this.resetButton().click();
    const overlay = this.page.locator('#rf-helpdesk-confirm-overlay.open');
    if (await overlay.waitFor({ timeout: 2000 }).then(() => true, () => false)) await overlay.getByRole('button').last().click();
    await expect(this.page.locator('#flash_notice')).toBeVisible();
  }
}
