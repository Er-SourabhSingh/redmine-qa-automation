import { test, expect, Browser, request } from '@playwright/test';
import { baseURL } from '../utilities/env';
import { asUser, setAutoAssign, TicketPage, ALPHA, L1, mail, railsRunner } from './pages/TicketPage';
import { AdminPage } from './pages/AdminPage';
import { RoutingPage } from './pages/RoutingPage';

// railsRunner boots Rails on every call, so these tests are slow by nature.
test.describe.configure({ mode: 'default', timeout: 240_000 });
const stamp = Date.now() % 100000;
const TEL = 'QA Telecom', HELP = 'QA Help Desk', EMPTY = `QA Empty ${stamp}`;
const M1 = 'Celeste Dawn', M2 = 'Selene Frost', H1 = 'Ember Lilac';
const VOICE = 'QA Voice', DATA = 'QA Data', ORG = 'QA Customer Org';
const login = (n: string) => n.toLowerCase().replace(' ', '.');
const routing = async (b: Browser, who = 'admin') => new RoutingPage(await asUser(b, who), ALPHA);
const staff = async (b: Browser, id: number, who = 'admin') => {
  const t = new TicketPage(await asUser(b, who));
  await t.open(id);
  return t;
};
const mails = (who: string, text: string) =>
  mail('doveadm', 'search', '-u', `${login(who)}@test.local`, 'mailbox', 'INBOX', 'text', text).split('\n').filter(Boolean).length;
const productIds: Record<string, string> = {};

async function ensureProduct(browser: Browser, name: string) {
  const page = await asUser(browser, 'admin');
  const find = async () => {
    await page.goto(`/projects/${ALPHA}/rf_routing_rules/new`);
    const o = page.locator('#routing_rule_product_id option', { hasText: name });
    return (await o.count()) ? (await o.first().getAttribute('value'))! : null;
  };
  let id = await find();
  if (!id) {
    await page.goto('/rf_products/new');
    await page.locator('#rf_product_project_id').selectOption({ label: 'Helpdesk QA Alpha' });
    await page.locator('#rf_product_name').fill(name);
    await page.locator('#rf_product_code').fill(name.replace(/\s/g, '-'));
    await page.locator('input[type=submit][name=commit]').click();
    await page.waitForLoadState();
    id = await find();
  }
  expect(id, `product ${name}`).not.toBeNull();
  return id!;
}

async function customerTicket(browser: Browser, name: string, product?: string) {
  const c = new TicketPage(await asUser(browser, 'alpha.customer'));
  const subject = `QA request routing ${name} ${stamp}`;
  await c.page.goto(`/projects/${ALPHA}/helpdesk/new`);
  await c.page.locator('#issue_subject').fill(subject);
  await c.page.locator('#issue_description').fill(`${subject} - description`);
  if (product) await c.page.locator('[name=rf_product_id]').selectOption(productIds[product]);
  await c.page.locator('#content input[name=commit]').click();
  await c.page.waitForURL(/\/helpdesk\/issues\/\d+/);
  return { c, subject, id: Number(c.page.url().match(/issues\/(\d+)/)![1]) };
}

async function expectWaiting(browser: Browser, id: number, group: string) {
  const t = await staff(browser, id);
  await expect(t.queueBanner()).toContainText(`Waiting for ${group}`);
  await expect(t.assignee()).toHaveText('-');
  return t;
}
async function expectAutoAssigned(browser: Browser, id: number) {
  const t = await staff(browser, id);
  await expect(t.queueBanner()).toHaveCount(0);
  expect(L1).toContain((await t.assignee().innerText()).trim());
  await expect(t.history()).not.toContainText('Routed to group');
}

async function apiKey(browser: Browser, who: string) {
  const page = await asUser(browser, who);
  await page.goto('/my/api_key');
  return (await page.locator('#content pre').innerText()).trim();
}

/** An API client that carries only the key: a browser session cookie would override it. */
async function api(browser: Browser, who: string) {
  return request.newContext({ baseURL, extraHTTPHeaders: { 'X-Redmine-API-Key': await apiKey(browser, who) } });
}

/** Each test starts from its own set of rules. */
async function onlyRules(browser: Browser, ...rules: Parameters<RoutingPage['create']>[0][]) {
  const r = await routing(browser);
  await r.deleteAll();
  for (const rule of rules) await r.create(rule);
  return r;
}
const voiceRule = { name: 'Voice to Telecom', product: VOICE, group: TEL };

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300000);
  const a = new AdminPage(await asUser(browser, 'admin'));
  const tel = await a.ensureGroup(TEL);
  await a.ensureInGroup(tel, M1);
  await a.ensureInGroup(tel, M2);
  const help = await a.ensureGroup(HELP);
  await a.ensureInGroup(help, H1);
  await a.ensureMember(ALPHA, TEL, 'QA Worker');
  await a.ensureMember(ALPHA, HELP, 'QA Worker');
  for (const p of [VOICE, DATA]) productIds[p] = await ensureProduct(browser, p);
  await setAutoAssign(browser, true);
});

test.afterAll(async ({ browser }) => {
  test.setTimeout(120_000);
  await (await routing(browser)).deleteAll();
});

test('TC-HLP-623 - manager creates a routing rule', async ({ browser }) => {
  const r = await onlyRules(browser);
  await r.open();
  await expect(r.page.locator('#content')).toContainText('No routing rules yet');
  await r.openNew();
  await expect(r.page.locator('#routing_rule_group_id option', { hasText: TEL })).toHaveText(`${TEL} (2)`);
  await r.create(voiceRule);
  const row = r.row(voiceRule.name);
  for (const text of [`Product: ${VOICE}`, TEL, '(2)']) await expect(row).toContainText(text);
  await expect(row.locator('.routing-rule-active-toggle')).toBeChecked();
});

test('TC-HLP-624 - a rule without a condition is refused', async ({ browser }) => {
  const r = await onlyRules(browser);
  await r.openNew();
  await r.fill({ name: 'no condition', group: TEL });
  await r.save();
  await expect(r.page.locator('#errorExplanation')).toContainText('Set at least one condition');
  await r.open();
  await expect(r.rows()).toHaveCount(0);
});

test('TC-HLP-625 - Test the rules names the rule and saves nothing', async ({ browser }) => {
  const r = await onlyRules(browser, voiceRule);
  const count = () => railsRunner('puts Issue.count').trim().split('\n').pop();
  const issues = count();
  const inbox = mails(M1, 'QA request');
  await expect(await r.dryRun(VOICE)).toContainText(`"${voiceRule.name}" would send this ticket to the group ${TEL}`);
  await expect(await r.dryRun(DATA)).toContainText('No rule matches');
  expect(count()).toBe(issues);
  await r.page.waitForTimeout(8000);
  expect(mails(M1, 'QA request')).toBe(inbox);
});

test('TC-HLP-626 TC-HLP-627 TC-HLP-628 - matching ticket waits for the team, hidden from the customer, a member takes it', async ({ browser }) => {
  test.setTimeout(240000);
  await onlyRules(browser, voiceRule);
  const { c, id, subject } = await customerTicket(browser, 'match', VOICE);
  const t = await expectWaiting(browser, id, TEL);
  await expect(t.history()).toContainText(`Routed to group ${TEL} · rule '${voiceRule.name}' · SLA started`);
  await t.ownershipTab().click();
  await expect(t.ownership()).toContainText('Routed to a group');
  await expect.poll(() => [M1, M2].map(u => mails(u, subject)), { timeout: 90000 }).toEqual([1, 1]);
  await t.page.waitForTimeout(8000);
  expect([M1, M2].map(u => mails(u, subject)), 'one mail each').toEqual([1, 1]);

  await c.page.goto(`/projects/${ALPHA}/helpdesk/issues/${id}`);
  const content = c.page.locator('#content');
  await expect(content).toContainText(subject);
  for (const text of [TEL, M1, M2, 'Waiting for', 'Routed to', voiceRule.name]) await expect(content).not.toContainText(text);
  for (const text of ['Waiting for', TEL, voiceRule.name]) {
    expect(Number(mail('sh', '-c', `doveadm fetch -u alpha.customer@test.local text mailbox INBOX text '${subject}' | grep -c '${text}' || true`).trim()), `customer mail mentions ${text}`).toBe(0);
  }

  const m = await staff(browser, id, login(M1));
  await m.takeButton().click();
  await expect(m.page.locator('#flash_notice')).toBeVisible();
  await expect(m.assignee()).toHaveText(M1);
  await expect(m.queueBanner()).toHaveCount(0);
  await m.ownershipTab().click();
  await expect(m.ownership()).toContainText('Taken by a member');
});

test('TC-HLP-629 - a ticket matching no rule is auto-assigned as before', async ({ browser }) => {
  await onlyRules(browser, voiceRule);
  await expectAutoAssigned(browser, (await customerTicket(browser, 'nomatch', DATA)).id);
});

test('TC-HLP-630 - first matching rule wins; moving a rule changes the result', async ({ browser }) => {
  const r = await onlyRules(browser, voiceRule, { name: 'Voice to Help Desk', product: VOICE, group: HELP });
  await expectWaiting(browser, (await customerTicket(browser, 'first', VOICE)).id, TEL);
  await r.open();
  await r.moveUp('Voice to Help Desk');
  await expect(r.rows().first()).toContainText('Voice to Help Desk');
  await expectWaiting(browser, (await customerTicket(browser, 'moved', VOICE)).id, HELP);
});

test('TC-HLP-631 - a switched-off rule is not used', async ({ browser }) => {
  const r = await onlyRules(browser, voiceRule);
  await r.setActive(voiceRule.name, false);
  await r.open();
  await expect(r.row(voiceRule.name).locator('.routing-rule-active-toggle')).not.toBeChecked();
  await expectAutoAssigned(browser, (await customerTicket(browser, 'off', VOICE)).id);
});

test('TC-HLP-632 - a team without a working member is skipped with a warning', async ({ browser }) => {
  test.setTimeout(180000);
  const a = new AdminPage(await asUser(browser, 'admin'));
  const empty = await a.ensureGroup(EMPTY);
  await a.ensureInGroup(empty, H1);
  await a.ensureMember(ALPHA, EMPTY, 'QA Worker');
  try {
    const r = await onlyRules(browser, { name: 'Voice to Empty', product: VOICE, group: EMPTY });
    await a.removeFromGroup(empty, H1);
    await r.open();
    await expect(r.row('Voice to Empty')).toContainText('this rule is skipped');
    const result = await r.dryRun(VOICE);
    await expect(result).toContainText('would be skipped');
    await expectAutoAssigned(browser, (await customerTicket(browser, 'empty', VOICE)).id);
  } finally {
    await (await routing(browser)).deleteAll();
    await a.deleteGroup(empty);
  }
});

test('TC-HLP-633 - organization rule matches the customer\'s tickets, not tickets created by staff', async ({ browser }) => {
  await onlyRules(browser, { name: 'Org to Telecom', organization: ORG, group: TEL });
  await expectWaiting(browser, (await customerTicket(browser, 'org')).id, TEL);
  const admin = new TicketPage(await asUser(browser, 'admin'));
  const id = await admin.createAsStaff(`QA request routing staff ${stamp}`);
  await admin.open(id);
  await expect(admin.queueBanner()).toHaveCount(0);
});

test('TC-HLP-634 - a chosen assignee and a category default assignee are not routed', async ({ browser }) => {
  await onlyRules(browser, { name: 'Support to Telecom', tracker: 'Support', group: TEL });
  const admin = new TicketPage(await asUser(browser, 'admin'));
  const chosen = await admin.createAsStaff(`QA request routing chosen ${stamp}`, 'Ivy Skylark');
  await admin.open(chosen);
  await expect(admin.assignee()).toHaveText('Ivy Skylark');
  await expect(admin.queueBanner()).toHaveCount(0);

  const category = `QA Cat ${stamp}`;
  await admin.page.goto(`/projects/${ALPHA}/issue_categories/new`);
  await admin.page.locator('#issue_category_name').fill(category);
  await admin.page.locator('#issue_category_assigned_to_id').selectOption({ label: 'Ivy Skylark' });
  await admin.page.locator('#content input[name=commit]').click();
  await admin.page.locator('#flash_notice').waitFor();
  try {
    await admin.page.goto(`/projects/${ALPHA}/issues/new?issue%5Btracker_id%5D=3`);
    await admin.page.locator('#issue_subject').fill(`QA request routing category ${stamp}`);
    await admin.page.locator('#issue_category_id').selectOption({ label: category });
    await admin.page.locator('#content input[name=commit]').click();
    await admin.page.waitForURL(/\/issues\/\d+/);
    await expect(admin.assignee()).toHaveText('Ivy Skylark');
    await expect(admin.queueBanner()).toHaveCount(0);
  } finally {
    railsRunner(`IssueCategory.where(name: '${category}').each { |c| c.destroy }`);
  }
});

test('TC-HLP-635 - routing works when auto-assign is off', async ({ browser }) => {
  const r = await onlyRules(browser, voiceRule);
  await setAutoAssign(browser, false);
  try {
    await r.open();
    await expect(r.page.locator('#content')).toContainText('Tickets that no rule matches stay unassigned');
    await expectWaiting(browser, (await customerTicket(browser, 'aaoff', VOICE)).id, TEL);
    const t = await staff(browser, (await customerTicket(browser, 'aaoff2', DATA)).id);
    await expect(t.assignee()).toHaveText('-');
    await expect(t.queueBanner()).toHaveCount(0);
  } finally { await setAutoAssign(browser, true); }
});

test('TC-HLP-636 - email and API tickets are routed too', async ({ browser }) => {
  test.setTimeout(300000);
  await onlyRules(browser, { name: 'Org to Telecom', organization: ORG, group: TEL });
  const subject = `QA routing request by email ${stamp}`;
  mail('swaks', '--server', 'localhost:587', '-tls', '--auth', 'LOGIN', '--auth-user', 'alpha.customer@test.local', '--auth-password', '12345678',
    '--from', 'alpha.customer@test.local', '--to', 'alpha.support@test.local', '--header', `Subject: ${subject}`, '--body', 'Please help with this.');
  railsRunner('Helpdesk::EmailPollerWorker.new.perform');
  const find = () => Number(railsRunner(`puts Issue.where(subject: ${JSON.stringify(subject)}).maximum(:id).to_i`).trim().split('\n').pop());
  await expect.poll(find, { timeout: 90000 }).toBeGreaterThan(0);
  await expectWaiting(browser, find(), TEL);

  const res = await (await api(browser, 'alpha.customer')).post('/helpdesk/api/v1/tickets', { data: { project_id: ALPHA, subject: `QA request routing api ${stamp}` } });
  expect(res.status(), await res.text()).toBe(201);
  await expectWaiting(browser, (await res.json()).data.id, TEL);
});

test('TC-HLP-637 - API ticket with a product follows the product rule', async ({ browser }) => {
  await onlyRules(browser, voiceRule);
  const res = await (await api(browser, 'alpha.customer')).post('/helpdesk/api/v1/tickets', { data: { project_id: ALPHA, subject: `QA request routing api product ${stamp}`, rf_product_id: Number(productIds[VOICE]) } });
  expect(res.status(), await res.text()).toBe(201);
  await expectWaiting(browser, (await res.json()).data.id, TEL);
});

test('TC-HLP-638 - edit and delete a rule', async ({ browser }) => {
  const r = await onlyRules(browser, voiceRule);
  const { id } = await customerTicket(browser, 'edit', VOICE);
  await r.open();
  await r.row(voiceRule.name).getByRole('link', { name: 'Edit' }).click();
  await r.fill({ name: 'Voice renamed', group: HELP });
  await r.save();
  await expect(r.row('Voice renamed')).toContainText(HELP);
  await r.delete(0);
  await expect(r.page.locator('#content')).toContainText('No routing rules yet');
  await expectWaiting(browser, id, TEL);
});

test('TC-HLP-639 - only Helpdesk managers can see or change rules', async ({ browser }) => {
  await onlyRules(browser, voiceRule);
  const rule = () => railsRunner(`puts Helpdesk::RoutingRule.order(:id).map { |r| [r.name, r.active, r.group_id] }.to_json`).trim().split('\n').pop();
  const before = rule();
  for (const who of [login(M1), 'alpha.customer']) {
    const page = await asUser(browser, who);
    // A customer is redirected to their portal, staff get 403.
    const form = await page.request.get(`/projects/${ALPHA}/rf_routing_rules/new`, { maxRedirects: 0 });
    expect(form.status(), `${who} new`).toBe(who === 'alpha.customer' ? 302 : 403);
    const client = await api(browser, who);
    const list = await client.get('/helpdesk/api/v1/routing_rules');
    // Celeste manages Helpdesk in another project, so the list is allowed but must not show Alpha's rules.
    if (who === 'alpha.customer') expect(list.status()).toBe(403);
    else expect((await list.json()).data.filter((r: { project: { id: number } }) => r.project.id === 1)).toEqual([]);
    const create = await client.post('/helpdesk/api/v1/routing_rules', { data: { project_id: 1, product_id: Number(productIds[VOICE]), group_id: 1 } });
    expect(create.status(), `${who} create`).toBe(403);
  }
  expect(rule()).toBe(before);
});

test('TC-HLP-640 - routing rules through the REST API', async ({ browser }) => {
  const r = await onlyRules(browser);
  const client = await api(browser, 'admin');
  const ids = railsRunner(`puts [Project.find('${ALPHA}').id, Group.find_by(lastname: '${TEL}').id].join(' ')`).trim().split('\n').pop()!.split(' ').map(Number);
  const url = '/helpdesk/api/v1/routing_rules';
  const none = await client.post(url, { data: { project_id: ids[0], group_id: ids[1] } });
  expect(none.status()).toBe(422);
  const made = await client.post(url, { data: { project_id: ids[0], group_id: ids[1], product_id: Number(productIds[VOICE]), name: 'by api' } });
  expect(made.status(), await made.text()).toBe(201);
  const id = (await made.json()).data.id;
  const list = await (await client.get(`${url}?project_id=${ids[0]}`)).json();
  expect(list.data.map((x: { id: number }) => x.id)).toContain(id);
  const off = await client.patch(`${url}/${id}/toggle_active`, { data: { active: false } });
  expect((await off.json()).data.active).toBe(false);
  expect((await client.delete(`${url}/${id}`)).status()).toBe(200);
  await r.open();
  await expect(r.rows()).toHaveCount(0);
});

test('TC-HLP-641 - a deleted product gives a warning, not an error', async ({ browser }) => {
  const name = `QA Temp Product ${stamp}`;
  productIds[name] = await ensureProduct(browser, name);
  const r = await onlyRules(browser, { name: 'Temp product rule', product: name, group: TEL });
  railsRunner(`RfProduct.find(${productIds[name]}).destroy`);
  await r.open();
  await expect(r.row('Temp product rule')).toContainText('never matches');
  await expect(r.row('Temp product rule')).toContainText('(deleted)');
});

test('TC-HLP-642 - routing rules tab at phone width', async ({ browser }) => {
  const r = await onlyRules(browser, voiceRule);
  await r.page.setViewportSize({ width: 390, height: 844 });
  try {
    await r.open();
    const row = r.row(voiceRule.name);
    await expect(row).toBeVisible();
    for (const cell of await row.locator('td').all()) {
      const box = (await cell.boundingBox())!;
      expect(box.x + box.width, await cell.innerText()).toBeLessThanOrEqual(391);
    }
    expect(await r.page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
    await r.page.screenshot({ path: 'screenshots/routing-390.png', fullPage: true });
  } finally { await r.page.setViewportSize({ width: 1280, height: 720 }); }
});

test('TC-HLP-643 - managers get one email when a routed ticket is not taken for 30 minutes @slow', async ({ browser }) => {
  test.setTimeout(45 * 60000);
  await onlyRules(browser, voiceRule);
  const { id, subject, c } = await customerTicket(browser, 'unclaimed', VOICE);
  await expectWaiting(browser, id, TEL);
  const manager = 'Autumn Grace';
  await c.page.waitForTimeout(15000);
  const before = mails(manager, subject);
  await c.page.waitForTimeout(33 * 60000);
  expect(mails(manager, subject) - before).toBe(1);
  await c.page.waitForTimeout(5 * 60000);
  expect(mails(manager, subject) - before, 'no second email').toBe(1);
});
