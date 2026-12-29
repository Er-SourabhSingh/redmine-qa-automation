import { test, expect, Browser } from '@playwright/test';
import { asUser, TicketPage, ALPHA, mail } from './pages/TicketPage';
import { EmailTemplatePage } from './pages/EmailTemplatePage';

test.describe.configure({ mode: 'default' });
const stamp = Date.now() % 100000;
const KEY = 'customer_reply';
const templates = async (b: Browser, who = 'admin') => new EmailTemplatePage(await asUser(b, who));
const tickets = async (b: Browser, who: string) => new TicketPage(await asUser(b, who));
const lines = (s: string) => s.split('\n').filter(Boolean);
const found = (user: string, ...query: string[]) =>
  lines(mail('doveadm', 'search', '-u', `${user}@test.local`, 'mailbox', 'INBOX', ...query)).length;
const subjects = (user: string, text: string) =>
  mail('doveadm', 'fetch', '-u', `${user}@test.local`, 'hdr.subject', 'mailbox', 'INBOX', 'text', text);
const customBody = (mark: string) => `Hello {{customer_name}},\n\n${mark}\n\n{{reply}}\n\nTicket {{ticket_subject}} is {{status}}.`;

test.beforeAll(async ({ browser }) => {
  const t = await templates(browser);
  await t.reset(KEY);
  await t.reset(KEY, await t.projectId('Helpdesk QA Alpha'));
});
test.afterAll(async ({ browser }) => {
  const t = await templates(browser);
  await t.reset(KEY);
  await t.reset(KEY, await t.projectId('Helpdesk QA Alpha'));
});

/** A customer ticket in +project+ with a staff reply carrying +reply+. */
async function replied(browser: Browser, reply: string, project = ALPHA, customer = 'alpha.customer') {
  const c = await tickets(browser, customer);
  const subject = `QA request mail ${reply}`;
  const id = await c.createAsCustomer(subject, project);
  const a = await tickets(browser, 'admin');
  await a.open(id);
  await a.reply(reply);
  return { id, subject };
}

test('TC-HLP-587 - settings tab lists the eight editable emails', async ({ browser }) => {
  const t = await templates(browser);
  await t.openList();
  await expect(t.page.locator('#template_project_id')).toBeVisible();
  await expect(t.page.locator('tr[data-mail-key]')).toHaveCount(8);
  for (const row of await t.page.locator('tr[data-mail-key]').all()) {
    await expect(row.locator('.rf_et_open_preview')).toHaveCount(1);
    await expect(row.locator('.rf_et_open_versions')).toHaveCount(1);
    await expect(row.locator('.rf_helpdesk_button_icon_edit')).toHaveCount(1);
  }
});

test('TC-HLP-588 - edit subject and body with placeholders, save for all projects and preview', async ({ browser }) => {
  const t = await templates(browser);
  await t.save(KEY, `QA custom ${stamp} - {{ticket_subject}}`, customBody(`QAMARK${stamp}`));
  await t.openList();
  await expect(t.row(KEY)).toContainText(/Customised/);
  await t.row(KEY).locator('.rf_et_open_preview').click();
  const modal = t.previewModal();
  await expect(modal.locator('.rf_et_preview_subject_text')).toContainText(new RegExp(`#\\d+.*QA custom ${stamp} - \\S`));
  const body = modal.frameLocator('iframe').locator('body');
  await expect(body).toContainText(`QAMARK${stamp}`);
  await expect(body).not.toContainText('{{');
});

test('TC-HLP-589 - restore an older version, and Cancel changes nothing', async ({ browser }) => {
  const t = await templates(browser);
  for (const v of ['one', 'two', 'three']) await t.save(KEY, `QA ${v} ${stamp}`, customBody(`version-${v}-${stamp}`));
  await t.openList();
  await t.row(KEY).locator('.rf_et_open_versions').click();
  const modal = t.versionsModal();
  const items = modal.locator('.rf_et_version_list > *');
  await expect(items.first()).toBeVisible();
  await items.nth(2).click();
  await expect(modal.locator('.rf_et_preview_subject_text')).toContainText(`QA one ${stamp}`);
  await modal.locator('.rf_et_restore_button').click();
  await expect(modal).toBeHidden();
  await t.openEditor(KEY);
  await expect(t.page.locator('#rf_et_subject')).toHaveValue(`QA one ${stamp}`);
  await t.openList();
  await t.row(KEY).locator('.rf_et_open_versions').click();
  await items.nth(1).click();
  await modal.locator('.rf_helpdesk_modal_footer [data-rf-et-close]').click();
  await t.openEditor(KEY);
  await expect(t.page.locator('#rf_et_subject')).toHaveValue(`QA one ${stamp}`);
});

test('TC-HLP-590 - send test email to me', async ({ browser }) => {
  const t = await templates(browser);
  await t.openEditor(KEY);
  await t.fill(`QA testmail ${stamp}`, customBody(`testmail-${stamp}`));
  const others = found('alpha.customer', 'text', `testmail-${stamp}`);
  await t.page.locator('#rf_et_test').click();
  await expect(t.page.locator('#rf_et_test_result')).toBeVisible();
  await expect.poll(() => found('admin', 'text', `testmail-${stamp}`), { timeout: 60000 }).toBe(1);
  expect(subjects('admin', `testmail-${stamp}`)).toContain('[TEST]');
  expect(found('alpha.customer', 'text', `testmail-${stamp}`)).toBe(others);
});

test('TC-HLP-591 - customer gets the customised reply email and replies to the same ticket', async ({ browser }) => {
  test.setTimeout(9 * 60000);
  const t = await templates(browser);
  await t.save(KEY, `QA custom ${stamp} - {{ticket_subject}}`, customBody(`QAMARK${stamp}`));
  const reply = `agent-reply-${stamp}`;
  const { id, subject } = await replied(browser, reply);
  await expect.poll(() => found('alpha.customer', 'text', reply), { timeout: 90000 }).toBe(1);
  const header = subjects('alpha.customer', reply).replace(/\r?\n\s+/g, ' ');
  expect(header).toContain(`#${id}`);
  expect(header).toContain(`QA custom ${stamp} - ${subject}`);
  expect(found('alpha.customer', 'text', `QAMARK${stamp}`, 'text', reply)).toBe(1);

  const answer = `customer-answer-${stamp}`;
  const re = header.replace(/^hdr\.subject:\s*/, 'Re: ').trim().replace(/['\\]/g, '');
  mail('sh', '-c', `printf 'From: alpha.customer@test.local\\nTo: alpha.support@test.local\\nSubject: ${re}\\n\\n${answer}\\n' | sendmail -f alpha.customer@test.local alpha.support@test.local`);
  const a = await tickets(browser, 'admin');
  await expect.poll(async () => {
    await a.open(id);
    await a.page.locator('#history .tabs a', { hasText: 'Helpdesk Conversation' }).click();
    return a.history().getByText(answer).count();
  }, { timeout: 6 * 60000, intervals: [15000] }).toBeGreaterThan(0);
});

test('TC-HLP-592 - project text overrides the global text; reset falls back', async ({ browser }) => {
  test.setTimeout(6 * 60000);
  const t = await templates(browser);
  const alphaId = await t.projectId('Helpdesk QA Alpha');
  await t.save(KEY, `QA global ${stamp}`, customBody(`global-${stamp}`));
  await t.save(KEY, `QA project ${stamp}`, customBody(`project-${stamp}`), alphaId);
  const check = async (reply: string, project: string, customer: string, expected: string) => {
    await replied(browser, reply, project, customer);
    await expect.poll(() => found(customer, 'text', reply), { timeout: 90000 }).toBe(1);
    expect(subjects(customer, reply), reply).toContain(expected);
  };
  await check(`over-alpha-${stamp}`, ALPHA, 'alpha.customer', `QA project ${stamp}`);
  await check(`over-beta-${stamp}`, 'helpdesk-qa-beta', 'beta.customer', `QA global ${stamp}`);
  await t.reset(KEY, alphaId);
  await check(`reset-project-${stamp}`, ALPHA, 'alpha.customer', `QA global ${stamp}`);
  await t.reset(KEY);
  const reply = `reset-all-${stamp}`;
  await replied(browser, reply);
  await expect.poll(() => found('alpha.customer', 'text', reply), { timeout: 90000 }).toBe(1);
  expect(subjects('alpha.customer', reply)).not.toMatch(/QA (global|project)/);
});

test('TC-HLP-593 - agent-only placeholder and missing {{reply}} are refused', async ({ browser }) => {
  const t = await templates(browser);
  await t.reset(KEY);
  for (const [body, message] of [[`{{reply}} {{sla_name}}`, /sla_name/], [`no reply token`, /reply/]] as const) {
    await t.openEditor(KEY);
    await t.fill(`QA refused ${stamp}`, body);
    await t.clickSave();
    await expect(t.errors()).toContainText(message);
    await t.openEditor(KEY);
    await expect(t.page.locator('#rf_et_subject')).not.toHaveValue(`QA refused ${stamp}`);
  }
});

test('TC-HLP-594 - hidden custom fields and internal notes never reach a customer', async ({ browser }) => {
  const admin = await asUser(browser, 'admin');
  await admin.goto('/custom_fields?tab=IssueCustomField');
  if (!(await admin.locator('#content a', { hasText: /^QA Secret Field$/ }).count())) {
    await admin.goto('/custom_fields/new?type=IssueCustomField');
    await admin.locator('#custom_field_field_format').selectOption('string');
    await admin.locator('#custom_field_name').fill('QA Secret Field');
    await admin.locator('#custom_field_is_for_all').check();
    await admin.locator('input[name="custom_field[tracker_ids][]"][value="3"]').check();
    await admin.locator('#content input[name=commit]').first().click();
    await admin.locator('#flash_notice').waitFor();
  }
  await admin.goto('/custom_fields?tab=IssueCustomField');
  const fieldId = (await admin.locator('#content a', { hasText: /^QA Secret Field$/ }).getAttribute('href'))!.match(/\d+/)![0];

  const t = await templates(browser);
  await t.openEditor(KEY);
  await t.fill(`QA hidden ${stamp}`, `{{reply}} field=[{{cf_${fieldId}}}]`);
  await t.clickSave();

  const c = await tickets(browser, 'alpha.customer');
  const id = await c.createAsCustomer(`QA request mail hidden ${stamp}`);
  await admin.goto(`/issues/${id}/edit`);
  await admin.locator(`#issue_custom_field_values_${fieldId}`).fill(`SECRETVALUE${stamp}`);
  await admin.locator('#issue-form input[name=commit]').click();
  const a = await tickets(browser, 'admin');
  await a.open(id);
  await a.reply(`SECRETNOTE${stamp}`, 'internal');
  await a.open(id);
  await a.reply(`public-hidden-${stamp}`);
  await expect.poll(() => found('alpha.customer', 'text', `public-hidden-${stamp}`), { timeout: 90000 }).toBeGreaterThan(0);
  expect(found('alpha.customer', 'text', `SECRETVALUE${stamp}`)).toBe(0);
  expect(found('alpha.customer', 'text', `SECRETNOTE${stamp}`)).toBe(0);
  await t.reset(KEY);
});

test('TC-HLP-595 - HTML and script in values or template are escaped', async ({ browser }) => {
  const c = await tickets(browser, 'alpha.customer');
  const id = await c.createAsCustomer(`QA xss ${stamp} <img src=x onerror=alert(1)>`);
  const t = await templates(browser);
  await t.save(KEY, `QA xss {{ticket_subject}}`, `<script>alert(2)</script>\n{{reply}}\n{{ticket_subject}}`);
  await t.openList();
  await t.row(KEY).locator('.rf_et_open_preview').click();
  const modal = t.previewModal();
  await modal.locator('#rf_et_modal_issue').fill(String(id));
  await modal.locator('#rf_et_modal_issue').press('Enter');
  const body = modal.frameLocator('iframe').locator('body');
  await expect(body).toContainText('<img src=x onerror=alert(1)>');
  await expect(body).toContainText('<script>alert(2)</script>');
  await expect(body.locator('img[src=x], script')).toHaveCount(0);
  const a = await tickets(browser, 'admin');
  await a.open(id);
  await a.reply(`xss-reply-${stamp}`);
  await expect.poll(() => found('alpha.customer', 'text', `xss-reply-${stamp}`), { timeout: 90000 }).toBe(1);
  const raw = mail('doveadm', 'fetch', '-u', 'alpha.customer@test.local', 'body', 'mailbox', 'INBOX', 'text', `xss-reply-${stamp}`);
  const html = raw.slice(raw.search(/Content-Type: text\/html/i)).replace(/=\r?\n/g, '');
  expect(html).not.toMatch(/<script>alert|<img src=3D"?x|<img src=x/i);
  await t.reset(KEY);
});

test('TC-HLP-596 - a project manager edits only their own project; a customer is refused', async ({ browser }) => {
  const t = await templates(browser);
  const alphaId = await t.projectId('Helpdesk QA Alpha'), betaId = await t.projectId('Helpdesk QA Beta');
  const m = await templates(browser, 'luna.blossom');
  expect((await m.openEditor(KEY, alphaId))!.status()).toBe(200);
  await expect(m.page.locator('#rf_et_form')).toBeVisible();
  for (const project of [undefined, betaId])
    expect((await m.openEditor(KEY, project))!.status(), `project ${project}`).toBe(403);
  const c = await templates(browser, 'alpha.customer');
  for (const project of [undefined, alphaId]) {
    await c.openEditor(KEY, project);
    await expect(c.page.locator('#rf_et_form')).toHaveCount(0);
  }
});

test('TC-HLP-598 - Reset to default stays readable on hover', async ({ browser }) => {
  const t = await templates(browser);
  await t.save(KEY, `QA hover ${stamp}`, '{{reply}}');
  await t.openEditor(KEY);
  await t.resetButton().hover();
  await t.page.waitForTimeout(600);
  const contrast = await t.resetButton().evaluate(el => {
    const lum = (c: string) => {
      const [r, g, b] = c.match(/[\d.]+/g)!.map(Number).map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    let n: Element | null = el, bg = getComputedStyle(el).backgroundColor;
    while (n && /rgba\(.*, 0\)$|transparent/.test(bg)) { n = n.parentElement; bg = n ? getComputedStyle(n).backgroundColor : 'rgb(255,255,255)'; }
    const [x, y] = [lum(getComputedStyle(el).color), lum(bg)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  });
  expect(contrast, 'text/background contrast on hover').toBeGreaterThanOrEqual(3);
  await t.reset(KEY);
});
