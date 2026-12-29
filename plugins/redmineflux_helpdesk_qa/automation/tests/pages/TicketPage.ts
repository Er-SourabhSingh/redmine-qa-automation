import { Browser, Page, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { LoginPage } from './LoginPage';

export const ALPHA = 'helpdesk-qa-alpha';
export const BETA = 'helpdesk-qa-beta';
export const L1 = ['Luna Blossom', 'Autumn Grace', 'Willow Belle'];
export const L2 = ['Daisy Skye', 'Harmony Rose'];
export const loginOf = (name: string) => name.toLowerCase().replace(' ', '.');

/** One signed-in context per user and worker, so several roles can act in one test without piling up contexts. */
const sessions = new Map<string, Page>();
export async function asUser(browser: Browser, login: string): Promise<Page> {
  const cached = sessions.get(login);
  if (cached && !cached.isClosed() && browser.contexts().includes(cached.context())) return cached;
  const page = await (await browser.newContext()).newPage();
  page.on('dialog', d => d.accept());
  const lp = new LoginPage(page);
  await lp.login(login, '12345678');
  await lp.assertLoggedIn();
  sessions.set(login, page);
  return page;
}

export class TicketPage {
  constructor(readonly page: Page) {}

  async createAsCustomer(subject: string, project = ALPHA): Promise<number> {
    await this.page.goto(`/projects/${project}/helpdesk/new`);
    await this.page.locator('#issue_subject').fill(subject);
    await this.page.locator('#issue_description').fill(`${subject} - description`);
    await this.page.locator('#content input[name=commit]').click();
    await this.page.waitForURL(/\/helpdesk\/issues\/\d+/);
    return Number(this.page.url().match(/issues\/(\d+)/)![1]);
  }

  async createAsStaff(subject: string, assignee?: string, project = ALPHA): Promise<number> {
    await this.page.goto(`/projects/${project}/issues/new?issue%5Btracker_id%5D=3`);
    await this.page.locator('#issue_subject').fill(subject);
    if (assignee) await this.page.locator('#issue_assigned_to_id').selectOption({ label: assignee });
    await this.page.locator('#content input[name=commit]').click();
    await this.page.waitForURL(/\/issues\/\d+/);
    return Number(this.page.url().match(/issues\/(\d+)/)![1]);
  }

  async open(id: number) {
    await this.page.goto(`/issues/${id}`);
  }

  assignee() { return this.page.locator('#content .attributes .assigned-to .value'); }
  sourceRow() { return this.page.locator('#content .rf-helpdesk-ticket-source'); }
  history() { return this.page.locator('#history'); }
  panel() { return this.page.locator('#rf-hd-collab-panel'); }
  chips() { return this.page.locator('#rf-hd-collab-chips'); }

  queueBanner() { return this.page.locator('#rf-hd-queue-banner'); }
  takeButton() { return this.page.locator('#rf-hd-queue-take'); }
  ownershipTab() { return this.page.locator('#history .tabs').getByRole('link', { name: 'Ownership' }); }
  ownership() { return this.page.locator('#rf-hd-ownership-content, #tab-content-rf_hd_ownership').first(); }

  /** POSTs Take it the way the page would, for a user who has no button. Returns the HTTP status. */
  async postTake(id: number): Promise<number> {
    return this.page.evaluate(async issue => {
      const token = document.querySelector<HTMLMetaElement>('meta[name=csrf-token]')!.content;
      const r = await fetch(`/issues/${issue}/helpdesk_queue/take`, { method: 'POST', headers: { 'X-CSRF-Token': token }, redirect: 'manual' });
      return r.status;
    }, id);
  }

  async handOverTo(target: string, note: string) {
    await this.openHandover(target);
    await this.page.locator('#rf-hd-handover-note').fill(note);
    const done = this.page.waitForResponse(r => r.request().method() === 'POST');
    await this.submitHandover();
    await done;
    await this.page.waitForLoadState();
  }

  async addCollaborator(label: string, message = '') {
    await this.page.locator('[data-rf-hd-open="rf-hd-collab-add"]').first().click();
    await this.pick('#rf-hd-collab-user', label);
    if (message) await this.page.locator('#rf-hd-collab-message').fill(message);
    await this.page.locator('#rf-hd-collab-add button[type=submit]').click();
  }

  async openHandover(label: string) {
    await this.page.locator('#rf-hd-handover-button').click();
    await this.pick('#rf-hd-new-owner', label);
  }

  async submitHandover() {
    await this.page.locator('#rf-hd-handover-form button[type=submit]').click();
  }

  /** The candidate lists load when the form is opened. */
  private async pick(select: string, label: string) {
    const option = this.page.locator(`${select} option`, { hasText: label }).first();
    await option.waitFor({ state: 'attached' });
    await this.page.locator(select).selectOption((await option.getAttribute('value'))!, { force: true });
  }

  async reply(text: string, type: 'reply' | 'internal' = 'reply') {
    await this.page.locator('a.rf_reply').first().click();
    await this.page.locator('#inline-notes').fill(text);
    const radio = this.page.locator(`#note-type-${type}`);
    if (await radio.count()) await radio.check();
    const saved = this.page.waitForResponse(r => r.request().method() === 'POST' && /\/issues\/\d+$/.test(r.url().split('?')[0]));
    await this.page.locator('#save-inline-note').click();
    const confirm = this.page.locator('#rf-helpdesk-confirm-overlay.open');
    if (await confirm.waitFor({ timeout: 3000 }).then(() => true, () => false)) {
      await confirm.getByRole('button', { name: /continue|yes|ok|send/i }).click();
    }
    const id = (await saved).url().match(/issues\/(\d+)/)![1];
    await this.page.goto(`/issues/${id}`);
    // A customer reply lives in the Helpdesk Conversation tab, an internal note in History.
    if (type === 'reply') await this.page.locator('#history .tabs a', { hasText: 'Helpdesk Conversation' }).click();
    await expect(this.page.locator('#history').getByText(text).first()).toBeVisible();
  }
}

export async function setAutoAssign(browser: Browser, on: boolean) {
  const page = await asUser(browser, 'admin');
  await page.goto(`/projects/${ALPHA}/helpdesk/settings?tab=support_level`);
  const box = page.locator('#rf_auto_assign');
  if ((await box.isChecked()) === on) return;
  const saved = page.waitForResponse(r => r.url().includes('/rf_support_levels/auto_assign'));
  await box.evaluate((el: HTMLInputElement, value) => { el.checked = value; el.form!.requestSubmit(); }, on);
  await saved;
  await page.waitForLoadState();
  await page.goto(`/projects/${ALPHA}/helpdesk/settings?tab=support_level`);
  await expect(box).toBeChecked({ checked: on });
}

/** Run Ruby inside the Redmine container: only to trigger a scheduled job or read what was sent. */
export function railsRunner(code: string): string {
  return execFileSync('docker', ['exec', 'helpdesk-qa-r7-redmine-1', 'gosu', 'redmine', 'bundle', 'exec', 'rails', 'runner', '-e', 'production', code], { encoding: 'utf-8' });
}
export function mail(...args: string[]): string {
  return execFileSync('docker', ['exec', 'local-mail-server', ...args], { encoding: 'utf-8' });
}
