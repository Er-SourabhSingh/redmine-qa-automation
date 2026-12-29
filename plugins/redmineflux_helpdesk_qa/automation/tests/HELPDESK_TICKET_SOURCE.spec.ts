import { test, expect } from '@playwright/test';
import { asUser, TicketPage, ALPHA, mail, railsRunner } from './pages/TicketPage';

test.describe.configure({ mode: 'default' });
const stamp = Date.now() % 100000;
const subject = { email: `QA ticket request by email ${stamp}`, portal: `QA request portal ${stamp}`, agent: `QA request agent ${stamp}`, api: `QA request api ${stamp}` };
const ids: Record<string, number> = {};

function sendMail(from: string, subj: string) {
  mail('swaks', '--server', 'localhost:587', '-tls', '--auth', 'LOGIN', '--auth-user', from, '--auth-password', '12345678',
    '--from', from, '--to', 'alpha.support@test.local', '--header', `Subject: ${subj}`, '--body', 'Please help with this.');
}
const poll = () => railsRunner('Helpdesk::EmailPollerWorker.new.perform');
const findId = (subj: string) => Number(railsRunner(`puts Issue.where(subject: ${JSON.stringify(subj)}).maximum(:id).to_i`).trim().split('\n').pop());

test('TC-HLP-599 - email from a known customer: customer is author, source Email with sender', async ({ browser }) => {
  test.setTimeout(240_000);
  sendMail('alpha.customer@test.local', subject.email);
  poll();
  await expect.poll(() => findId(subject.email), { timeout: 60_000 }).toBeGreaterThan(0);
  ids.email = findId(subject.email);
  const t = new TicketPage(await asUser(browser, 'admin'));
  await t.open(ids.email);
  await expect(t.page.locator('#content .author')).toContainText('Alpha Customer');
  await expect(t.sourceRow()).toContainText('Email');
  await expect(t.sourceRow()).toContainText('alpha.customer@test.local');
});

test('TC-HLP-600 - portal, agent and API tickets get the matching source', async ({ browser }) => {
  ids.portal = await new TicketPage(await asUser(browser, 'alpha.customer')).createAsCustomer(subject.portal);
  const admin = new TicketPage(await asUser(browser, 'admin'));
  ids.agent = await admin.createAsStaff(subject.agent);
  await admin.page.goto('/my/api_key');
  const key = (await admin.page.locator('#content pre').innerText()).trim();
  const res = await admin.page.request.post('/issues.json', { headers: { 'X-Redmine-API-Key': key }, data: { issue: { project_id: ALPHA, tracker_id: 3, subject: subject.api } } });
  expect(res.status()).toBe(201);
  ids.api = (await res.json()).issue.id;
  for (const [id, label] of [[ids.portal, 'Customer portal'], [ids.agent, 'Agent'], [ids.api, 'API']] as const) {
    await admin.open(id);
    await expect(admin.sourceRow()).toContainText(label);
  }
  await admin.page.goto(`/issues/${ids.agent}/edit`);
  await expect(admin.page.locator('[name*="source" i]:not([type=hidden])')).toHaveCount(0);
});

test('TC-HLP-601 - Helpdesk list has a Source column and filter', async ({ browser }) => {
  const page = await asUser(browser, 'admin');
  // The column is optional in the list (not among the default ones); the filter is always offered.
  await page.goto(`/projects/${ALPHA}/helpdesk/tickets?c[]=id&c[]=subject&c[]=source&source[]=email`);
  await expect(page.locator('#content th', { hasText: /source/i })).toBeVisible();
  await expect(page.locator('#content table')).toContainText('QA ticket request by email');
  await expect(page.locator('#content table')).not.toContainText('QA request portal');
});

test('TC-HLP-602 - Redmine issue list: column, group by and CSV export include Source', async ({ browser }) => {
  const page = await asUser(browser, 'admin');
  const query = `set_filter=1&status_id=*&c[]=subject&c[]=rf_helpdesk_source&group_by=rf_helpdesk_source&per_page=100&sort=id:desc`;
  await page.goto(`/projects/${ALPHA}/issues?${query}`);
  await expect(page.locator('table.issues th', { hasText: 'Source' })).toBeVisible();
  await expect(page.locator('table.issues tr.group', { hasText: 'Customer portal' })).toBeVisible();
  const csv = await (await page.request.get(`/projects/${ALPHA}/issues.csv?${query}`)).text();
  expect(csv).toContain('Source');
  expect(csv).toContain('Customer portal');
});

test('TC-HLP-604 - customer never sees the source', async ({ browser }) => {
  const page = await asUser(browser, 'alpha.customer');
  const id = Number(railsRunner("puts Issue.where('subject like ?', 'QA ticket request by email%').maximum(:id)").trim().split('\n').pop());
  await page.goto(`/projects/${ALPHA}/helpdesk/issues/${id}`);
  await expect(page.locator('#content')).toContainText('QA ticket request by email');
  await expect(page.locator('#content')).not.toContainText(/Source/);
  await page.goto(`/projects/${ALPHA}/issues?set_filter=1&c[]=subject&c[]=rf_helpdesk_source`);
  await expect(page.locator('#content')).not.toContainText('Customer portal');
});

test('TC-HLP-606 - unknown sender creates no ticket', async () => {
  test.setTimeout(240_000);
  const subj = `QA ticket request from a stranger ${stamp}`;
  sendMail('redmine@test.local', subj);
  poll();
  expect(findId(subj)).toBe(0);
});
