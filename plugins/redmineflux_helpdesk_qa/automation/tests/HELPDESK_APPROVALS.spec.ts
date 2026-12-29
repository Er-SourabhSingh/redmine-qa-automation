import { test, expect, Browser } from '@playwright/test';
import { asUser, TicketPage, ALPHA, mail } from './pages/TicketPage';
import { ApprovalPage } from './pages/ApprovalPage';
import { AdminPage } from './pages/AdminPage';

test.describe.configure({ mode: 'default' });
const stamp = Date.now() % 100000;
const SCHEMA = 'QA Two Level';
const MANAGER = 'Ivy Sterling', U1 = 'Ivy Skylark', U2 = 'Nova Starling', AGENT = 'Luna Blossom', OTHER = 'Daisy Skye', WORKER = 'Ember Lilac';
const SUPPORT = 3;
const login = (n: string) => n.toLowerCase().replace(' ', '.');
const as = async (b: Browser, who: string) => new ApprovalPage(await asUser(b, who));
const tickets = async (b: Browser, who: string) => new TicketPage(await asUser(b, who));
const mails = (who: string, text: string) =>
  mail('doveadm', 'search', '-u', `${login(who)}@test.local`, 'mailbox', 'INBOX', 'text', text).split('\n').filter(Boolean).length;

async function ticket(browser: Browser, name: string) {
  const subject = `QA request approval ${name} ${stamp}`;
  const id = await (await tickets(browser, 'admin')).createAsStaff(subject, AGENT);
  return { id, subject };
}
/** A ticket whose approval was requested by +by+ (the owner by default). */
async function pending(browser: Browser, name: string, by = AGENT) {
  const t = await ticket(browser, name);
  const requester = await as(browser, login(by));
  await requester.open(t.id);
  await requester.request();
  await expect(requester.status()).toHaveText('Awaiting approval');
  return { ...t, requester };
}
async function statusOf(browser: Browser, id: number) {
  const a = await as(browser, 'admin');
  await a.open(id);
  return a.status();
}

test.beforeAll(async ({ browser }) => {
  const admin = new AdminPage(await asUser(browser, 'admin'));
  await admin.ensureMember(ALPHA, WORKER, 'QA Worker');
});

test('TC-HLP-572 - create an approval schema and link it to a ticket type', async ({ browser }) => {
  const admin = new AdminPage(await asUser(browser, 'admin'));
  // The hand-made Agent role has no Support workflow. Give it a base one, then drop the schema link
  // so that TC-HLP-572 links it afresh and the plugin adds the "Awaiting approval" transitions itself.
  await admin.copyWorkflow('Support', 'Developer', 'Agent');
  await (await as(browser, 'admin')).unlink(ALPHA, 'Support');
  const a = await as(browser, 'admin');
  await a.ensureSchema(SCHEMA, 'Manager', [U1, U2]);
  await a.link(ALPHA, SUPPORT, SCHEMA);
  await a.page.reload();
  await expect(a.page.locator(`#rf-helpdesk-approval-schema-${SUPPORT} option:checked`)).toHaveText(SCHEMA);
  await expect(a.page.locator('#content')).toContainText('Manager sign-off');
  await expect(a.page.locator('#content')).toContainText('Two specialists');
});

test('TC-HLP-573 - request approval sets Awaiting approval, pauses the SLA, emails level 1', async ({ browser }) => {
  const customer = await tickets(browser, 'alpha.customer');
  const subject = `QA request approval sla ${stamp}`;
  const id = await customer.createAsCustomer(subject);
  const a = await as(browser, 'admin');
  await a.open(id);
  await a.page.waitForTimeout(8000);
  const before = mails(MANAGER, subject);
  await a.request();
  await expect(a.status()).toHaveText('Awaiting approval');
  await a.page.goto(`/issues/${id}?tab=sla`);
  await a.page.getByRole('link', { name: 'SLA Information' }).click();
  await expect(a.page.locator('#history')).toContainText(/paused|on hold/i);
  await expect.poll(() => mails(MANAGER, subject) - before, { timeout: 60000 }).toBe(1);
});

test('TC-HLP-574 - level by level approval returns the ticket to In Progress', async ({ browser }) => {
  const { id, subject } = await pending(browser, 'levels');
  const second = await as(browser, login(U1));
  await second.open(id);
  await expect(second.approveButton(), 'level 2 must wait for level 1').toHaveCount(0);
  await (await as(browser, login(MANAGER))).approveFromDashboard(subject);
  await second.open(id);
  await second.decide('approve');
  await expect(second.status(), 'all-must level waits for both').toHaveText('Awaiting approval');
  const third = await as(browser, login(U2));
  await third.open(id);
  await third.decide('approve');
  await expect(await statusOf(browser, id)).toHaveText('In Progress');
});

test('TC-HLP-575 - reject needs a reason; Request again starts cycle 2', async ({ browser }) => {
  const { id, requester } = await pending(browser, 'reject');
  const m = await as(browser, login(MANAGER));
  await m.open(id);
  await m.card().locator('button[name=decision][value=reject]').click();
  await m.page.waitForTimeout(2000);
  await expect(await statusOf(browser, id), 'rejection without a reason must be refused').toHaveText('Awaiting approval');
  await m.open(id);
  await m.decide('reject', `budget code missing ${stamp}`);
  await requester.open(id);
  await expect(requester.status()).toHaveText('New');
  await expect(requester.page.locator('#content .attributes .assigned-to .value')).toHaveText(AGENT);
  await expect(requester.card()).toContainText(`budget code missing ${stamp}`);
  await requester.request();
  await expect(requester.status()).toHaveText('Awaiting approval');
  await expect(requester.card()).toContainText(/cycle 2/i);
});

test('TC-HLP-576 - requester cannot approve their own request', async ({ browser }) => {
  const { id, requester } = await pending(browser, 'own', MANAGER);
  await expect(requester.approveButton()).toHaveCount(0);
  await requester.post(`/rf_helpdesk/approvals/issues/${id}/decide`, { decision: 'approve', level: '1' });
  await expect(await statusOf(browser, id)).toHaveText('Awaiting approval');
  const a = await as(browser, 'admin');
  await a.open(id);
  await expect(a.approveButton(), 'administrator decides when nobody else is on the level').toBeVisible();
});

test('TC-HLP-577 - reassignment and close attempts while waiting are handled', async ({ browser }) => {
  const { id } = await pending(browser, 'locked');
  const a = await as(browser, 'admin');
  await a.page.goto(`/issues/${id}/edit`);
  await a.page.locator('#issue_assigned_to_id').selectOption({ label: OTHER });
  await a.page.locator('#issue-form input[name=commit]').click();
  await a.page.waitForLoadState();
  await a.open(id);
  await expect(a.page.locator('#content .attributes .assigned-to .value')).toHaveText(OTHER);
  await expect(a.status()).toHaveText('Awaiting approval');

  await a.page.goto(`/issues/${id}/edit`);
  const closed = a.page.locator('#issue_status_id option', { hasText: /^Closed$/ });
  if (await closed.count()) {
    await a.page.locator('#issue_status_id').selectOption({ label: 'Closed' });
    await a.page.locator('#issue-form input[name=commit]').click();
    await expect(a.page.locator('#content')).toContainText('waiting for approval');
  }
  await a.page.goto(`/issues/bulk_edit?ids%5B%5D=${id}`);
  const bulk = a.page.locator('#issue_status_id option', { hasText: /^Closed$/ });
  if (await bulk.count()) {
    await a.page.locator('#issue_status_id').selectOption({ label: 'Closed' });
    await a.page.locator('#bulk_edit_form input[name=commit]').click();
    await expect(a.page.locator('#flash_error, #errorExplanation')).toBeVisible();
  }
  await expect(await statusOf(browser, id)).toHaveText('Awaiting approval');
});

test('TC-HLP-578 - withdraw by the requester, not by an unrelated colleague', async ({ browser }) => {
  const { id, requester } = await pending(browser, 'withdraw');
  const other = await as(browser, login(WORKER));
  await other.open(id);
  await expect(other.withdrawButton()).toHaveCount(0);
  // Refused: 403, or (status 0) a redirect carrying an error message.
  expect([0, 403]).toContain(await other.post(`/rf_helpdesk/approvals/issues/${id}/withdraw`));
  await expect(await statusOf(browser, id)).toHaveText('Awaiting approval');
  await requester.open(id);
  await requester.withdraw();
  await expect(requester.status()).toHaveText('New');
});

test('TC-HLP-579 - moving the ticket to Awaiting approval with Edit starts the approval', async ({ browser }) => {
  const { id } = await ticket(browser, 'byedit');
  const owner = await as(browser, login(AGENT));
  await owner.page.goto(`/issues/${id}/edit`);
  await expect(owner.page.locator('#issue_status_id option', { hasText: 'Awaiting approval' }), 'status offered by the workflow').toHaveCount(1);
  await owner.page.locator('#issue_status_id').selectOption({ label: 'Awaiting approval' });
  await owner.page.locator('#issue-form input[name=commit]').click();
  await owner.page.waitForLoadState();
  await owner.open(id);
  await expect(owner.status()).toHaveText('Awaiting approval');
  await expect(owner.withdrawButton()).toBeVisible();
});

test('TC-HLP-581 - pick approvers for one ticket, decided in order', async ({ browser }) => {
  const { id } = await ticket(browser, 'picked');
  const agent = await as(browser, login(AGENT));
  await agent.open(id);
  await agent.requestButton().click();
  await expect(agent.page.locator('#rf-helpdesk-approval-origin-ticket'), 'not offered without the permission').toHaveCount(0);
  const m = await as(browser, login(MANAGER));
  await m.open(id);
  await m.pickAndRequest([U1, U2]);
  await expect(m.status()).toHaveText('Awaiting approval');
  const first = await as(browser, login(U1)), second = await as(browser, login(U2));
  await second.open(id);
  await expect(second.approveButton(), 'second approver must wait').toHaveCount(0);
  await first.open(id);
  await first.decide('approve');
  await second.open(id);
  await second.decide('approve');
  await expect(await statusOf(browser, id)).toHaveText('In Progress');
});

test('TC-HLP-583 - approval column, My approval requests and audit log CSV', async ({ browser }) => {
  const { subject } = await pending(browser, 'lists', MANAGER);
  const m = await as(browser, login(MANAGER));
  await m.page.goto('/rf_helpdesk/approvals/mine');
  await expect(m.page.locator('#content')).toContainText(subject);
  await m.page.goto(`/projects/${ALPHA}/helpdesk/tickets?c%5B%5D=subject&c%5B%5D=approval&per_page=100&sort=id:desc&set_filter=1`);
  await expect(m.page.locator('#content tr', { hasText: subject })).toContainText(/Manager sign-off|Level 1|1 ?\/ ?2|Pending|Awaiting/i);
  const a = await as(browser, 'admin');
  await a.page.goto('/rf_helpdesk/approvals/audit');
  await expect(a.page.locator('#content')).toContainText(subject);
  const download = a.page.waitForEvent('download');
  await a.page.locator('#rf-helpdesk-approval-audit-csv').click();
  const csv = require('fs').readFileSync(await (await download).path(), 'utf-8');
  expect(csv).toContain(subject);
});

test('TC-HLP-584 - customer sees only the status', async ({ browser }) => {
  const customer = await tickets(browser, 'alpha.customer');
  const subject = `QA request approval portal ${stamp}`;
  const id = await customer.createAsCustomer(subject);
  const m = await as(browser, login(MANAGER));
  await m.open(id);
  await m.request();
  const content = customer.page.locator('#content');
  const check = async () => {
    await customer.page.goto(`/projects/${ALPHA}/helpdesk/issues/${id}`);
    await expect(content).toContainText(subject);
    for (const text of [U1, U2, 'Manager sign-off', 'Two specialists', `secret reason ${stamp}`])
      await expect(content).not.toContainText(text);
    await expect(customer.page.locator('#rf-helpdesk-approval button')).toHaveCount(0);
  };
  await check();
  await expect(content).toContainText('Awaiting approval');
  const a = await as(browser, 'admin');
  await a.open(id);
  await a.decide('reject', `secret reason ${stamp}`);
  await check();
  await a.page.waitForTimeout(8000);
  expect(mails('alpha.customer', `secret reason ${stamp}`)).toBe(0);
  expect(mails('alpha.customer', 'Manager sign-off')).toBe(0);
});

test('TC-HLP-585 - approval permissions are enforced by direct URL', async ({ browser }) => {
  const { id } = await ticket(browser, 'perm');
  for (const who of [login(WORKER), 'alpha.customer']) {
    const p = await as(browser, who);
    for (const url of ['/rf_helpdesk_approval_schemas', '/rf_helpdesk/approvals/audit']) {
      const res = await p.page.goto(url);
      // A customer is sent to the home page with a "not authorized" message instead of a 403.
      if (![403, 404].includes(res!.status())) await expect(p.page.locator('#content'), `${who} ${url}`).toContainText('not authorized');
    }
    await p.page.goto(`/projects/${ALPHA}/helpdesk/${who === 'alpha.customer' ? 'new' : 'tickets'}`);
    for (const action of ['request', 'decide']) {
      const status = await p.post(`/rf_helpdesk/approvals/issues/${id}/${action}`, { decision: 'approve', level: '1' });
      expect([0, 403, 404], `${who} ${action} -> ${status}`).toContain(status);
    }
  }
  await expect(await statusOf(browser, id)).toHaveText('New');
});
