import { test, expect, Browser } from '@playwright/test';
import { asUser, TicketPage, ALPHA, mail } from './pages/TicketPage';
import { AdminPage } from './pages/AdminPage';

test.describe.configure({ mode: 'default' });
const stamp = Date.now() % 100000;
const G = 'QA Telecom', OWNER = 'Luna Blossom';
const M1 = 'Celeste Dawn', M2 = 'Selene Frost', OUTSIDER = 'Ember Lilac', D = 'Opal Sparrow', NOHELP = 'Sage Willow';
const WORKER = 'QA Worker';
const login = (n: string) => n.toLowerCase().replace(' ', '.');
const as = async (b: Browser, who: string) => new TicketPage(await asUser(b, who));
const admin = async (b: Browser) => new AdminPage(await asUser(b, 'admin'));
let groupId = 0;

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240000);
  const a = await admin(browser);
  await a.ensureRole(WORKER, ['view_helpdesk', 'collaborate_on_helpdesk_tickets', 'view_issues', 'add_issues', 'edit_issues', 'add_issue_notes', 'view_private_notes', 'set_notes_private']);
  groupId = await a.ensureGroup(G);
  await a.ensureInGroup(groupId, M1);
  await a.ensureInGroup(groupId, M2);
  await a.removeFromGroup(groupId, D);
  await a.ensureMember(ALPHA, G, WORKER);
  await a.ensureMember(ALPHA, OUTSIDER, WORKER);
  await a.ensureMember(ALPHA, NOHELP, 'Reporter');
});

/** Mails in the user's inbox that mention +text+. */
const mails = (who: string, text: string) =>
  mail('doveadm', 'search', '-u', `${login(who)}@test.local`, 'mailbox', 'INBOX', 'text', text).split('\n').filter(Boolean).length;

async function ownedTicket(browser: Browser, name: string) {
  const subject = `QA request group ${name} ${stamp}`;
  const id = await (await as(browser, 'admin')).createAsStaff(subject, OWNER);
  const owner = await as(browser, login(OWNER));
  await owner.open(id);
  return { id, subject, owner };
}
async function waitingTicket(browser: Browser, name: string, group = G) {
  const t = await ownedTicket(browser, name);
  await t.owner.handOverTo(group, `please pick up ${name}`);
  await t.owner.open(t.id);
  await expect(t.owner.queueBanner()).toContainText(`Waiting for ${group}`);
  return t;
}
async function inMyCollaborations(browser: Browser, who: string, subject: string) {
  const t = await as(browser, login(who));
  await t.page.goto(`/projects/${ALPHA}/helpdesk/tickets`);
  await t.page.getByRole('link', { name: /Tickets I collaborate on/ }).click();
  await t.page.waitForLoadState();
  return t.page.locator('#content').getByText(subject);
}

test('TC-HLP-552 - add list shows Groups first with the member count, then People', async ({ browser }) => {
  const { owner } = await ownedTicket(browser, 'list');
  await owner.page.locator('[data-rf-hd-open="rf-hd-collab-add"]').first().click();
  const select = owner.page.locator('#rf-hd-collab-user');
  await expect(select.locator('optgroup')).toHaveCount(2);
  expect(await select.locator('optgroup').evaluateAll(g => g.map(x => (x as HTMLOptGroupElement).label))).toEqual(['Groups', 'People']);
  const option = select.locator('option', { hasText: G });
  await expect(option).toHaveText(`${G} (2)`);
  await select.selectOption((await option.getAttribute('value'))!, { force: true });
  await expect(owner.page.locator('#rf-hd-collab-hint')).toHaveText('2 people get an email.');
});

test('TC-HLP-553 - adding a group shows one chip and emails each member once', async ({ browser }) => {
  const { id, subject, owner } = await ownedTicket(browser, 'chip');
  await expect.poll(() => mails(OWNER, subject), { timeout: 30000 }).toBeGreaterThanOrEqual(0);
  await owner.page.waitForTimeout(8000); // let the assignment mail of the new ticket arrive first
  const before = [M1, M2, OWNER].map(u => mails(u, subject));
  await owner.addCollaborator(G);
  await expect(owner.chips()).toContainText(`${G} (2)`);
  await owner.open(id);
  await expect(owner.chips().locator('.rf_hd_collab_chip')).toHaveCount(1);
  const title = await owner.chips().locator('.rf_hd_collab_chip').getAttribute('title');
  for (const name of [M1, M2]) expect(title).toContain(name);
  await expect(owner.assignee()).toHaveText(OWNER);
  await expect.poll(() => [M1, M2].map((u, i) => mails(u, subject) - before[i]), { timeout: 60000 }).toEqual([1, 1]);
  await owner.page.waitForTimeout(8000);
  expect([M1, M2, OWNER].map((u, i) => mails(u, subject) - before[i])).toEqual([1, 1, 0]);
});

test('TC-HLP-554 - group membership changes take effect immediately', async ({ browser }) => {
  const { id, subject, owner } = await ownedTicket(browser, 'member');
  await owner.addCollaborator(G);
  await expect(owner.chips()).toContainText(G);
  const a = await admin(browser);
  await a.ensureInGroup(groupId, D);
  const d = await as(browser, login(D));
  try {
    await expect(await inMyCollaborations(browser, D, subject)).toBeVisible();
    await d.open(id);
    await expect(d.panel()).toBeVisible();
  } finally { await a.removeFromGroup(groupId, D); }
  // Alpha is a public project, so D still reads the ticket as a non-member, but cannot work on it.
  await d.open(id);
  await expect(d.page.locator('#content')).toContainText(subject);
  await expect(d.panel()).toHaveCount(0);
});

test('TC-HLP-555 - hand over to a group needs a note and leaves the ticket waiting', async ({ browser }) => {
  const customer = await as(browser, 'alpha.customer');
  const subject = `QA request group handover ${stamp}`;
  const id = await customer.createAsCustomer(subject);
  const a = await as(browser, 'admin');
  await a.open(id);
  const before = (await a.assignee().innerText()).trim();
  const sla = async () => {
    await a.page.goto(`/issues/${id}?tab=sla`);
    await a.page.getByRole('link', { name: 'SLA Information' }).click();
    return (await a.page.locator('#history').innerText()).match(/\d\d\/\d\d\/\d{4} \d\d:\d\d [AP]M/g);
  };
  const slaBefore = await sla();
  expect(slaBefore).not.toBeNull();
  const owner = await as(browser, login(before));
  await owner.open(id);
  await owner.openHandover(G);
  await owner.submitHandover();
  await owner.page.waitForTimeout(2000);
  await owner.open(id);
  await expect(owner.assignee()).toHaveText(before);
  await expect(owner.queueBanner()).toHaveCount(0);

  await owner.page.waitForTimeout(8000);
  const inbox = [M1, M2].map(u => mails(u, subject));
  await owner.handOverTo(G, `needs telecom ${stamp}`);
  await owner.open(id);
  await expect(owner.assignee()).toHaveText('-');
  await expect(owner.queueBanner()).toContainText(new RegExp(`Waiting for ${G} since `));
  await owner.ownershipTab().click();
  await expect(owner.ownership()).toContainText('Handed over to a group');
  await expect.poll(() => [M1, M2].map((u, i) => mails(u, subject) - inbox[i]), { timeout: 60000 }).toEqual([1, 1]);
  expect(await sla()).toEqual(slaBefore);
});

test('TC-HLP-556 - a group member takes the waiting ticket', async ({ browser }) => {
  const { id, subject } = await waitingTicket(browser, 'take');
  const m = await as(browser, login(M1));
  await m.page.goto(`/projects/${ALPHA}/helpdesk/tickets`);
  await m.page.getByRole('link', { name: /My groups' queue/ }).click();
  await m.page.waitForLoadState();
  const row = m.page.locator('#content tr', { hasText: subject });
  await expect(row.getByRole('button', { name: /Take it/ })).toBeVisible();
  await m.open(id);
  await m.takeButton().click();
  await expect(m.page.locator('#flash_notice')).toBeVisible();
  await expect(m.assignee()).toHaveText(M1);
  await expect(m.queueBanner()).toHaveCount(0);
});

test('TC-HLP-557 - two members click Take it at the same moment', async ({ browser }) => {
  const { id } = await waitingTicket(browser, 'race');
  const a = await as(browser, login(M1)), b = await as(browser, login(M2));
  await a.open(id); await b.open(id);
  await Promise.all([a.takeButton().click(), b.takeButton().click()]);
  await a.page.waitForLoadState(); await b.page.waitForLoadState();
  await expect(a.page.locator('#flash_notice, #flash_error')).toBeVisible();
  await expect(b.page.locator('#flash_notice, #flash_error')).toBeVisible();
  const winners = [a, b].filter(async () => true);
  const won = await Promise.all(winners.map(t => t.page.locator('#flash_notice').count()));
  expect(won[0] + won[1], 'exactly one takes it').toBe(1);
  const [winner, loser] = won[0] ? [M1, b] : [M2, a];
  await expect(loser.page.locator('#flash_error')).toContainText(winner);
  await loser.open(id);
  await expect(loser.assignee()).toHaveText(winner);
  await loser.ownershipTab().click();
  await expect(loser.ownership().getByText('Taken by a member')).toHaveCount(1);
});

test('TC-HLP-558 - a non-member sees the waiting line but cannot take; a manager can', async ({ browser }) => {
  const { id } = await waitingTicket(browser, 'outsider');
  const out = await as(browser, login(OUTSIDER));
  await out.open(id);
  await expect(out.queueBanner()).toContainText(`Waiting for ${G}`);
  await expect(out.takeButton()).toHaveCount(0);
  expect(await out.postTake(id)).toBe(403);
  await out.open(id);
  await expect(out.assignee()).toHaveText('-');
  const manager = await as(browser, 'willow.belle');
  await manager.open(id);
  await expect(manager.takeButton()).toBeVisible();
});

test('TC-HLP-559 - My groups\' queue, Waiting for filter and Queue column', async ({ browser }) => {
  const { subject } = await waitingTicket(browser, 'views');
  const m = await as(browser, login(M2));
  const list = `/projects/${ALPHA}/helpdesk/tickets`;
  const row = m.page.locator('#content tr', { hasText: subject });
  await m.page.goto(list);
  await m.page.getByRole('link', { name: /My groups' queue/ }).click();
  await expect(row).toContainText(G);
  await m.page.goto(`${list}?set_filter=1&queue_id%5B%5D=${groupId}&c%5B%5D=subject&c%5B%5D=queue&per_page=100&sort=id:desc`);
  await expect(row).toContainText(G);
  await row.getByRole('button', { name: /Take it/ }).click();
  await expect(m.page.locator('#flash_notice')).toBeVisible();
});

test('TC-HLP-560 - managers get one email when nobody takes the ticket for 30 minutes @slow', async ({ browser }) => {
  test.setTimeout(45 * 60000);
  const { id, subject, owner } = await waitingTicket(browser, 'unclaimed');
  const manager = 'Autumn Grace';
  await owner.page.waitForTimeout(10000);
  const before = mails(manager, subject);
  await owner.page.waitForTimeout(33 * 60000);
  expect(mails(manager, subject) - before).toBe(1);
  await owner.page.waitForTimeout(5 * 60000);
  expect(mails(manager, subject) - before, 'no second email').toBe(1);
  await owner.open(id);
  await expect(owner.assignee()).toHaveText('-');
});

test('TC-HLP-561 - deleting the group a ticket waits for does not break the ticket', async ({ browser }) => {
  const a = await admin(browser);
  const name = `QA Temp ${stamp}`;
  const temp = await a.ensureGroup(name);
  await a.ensureInGroup(temp, M1);
  await a.ensureMember(ALPHA, name, WORKER);
  const { id, subject, owner } = await waitingTicket(browser, 'deleted', name);
  await a.deleteGroup(temp);
  for (const url of [`/issues/${id}`, `/projects/${ALPHA}/helpdesk/tickets?c%5B%5D=subject&c%5B%5D=queue&sort=id:desc`, '/rf_helpdesk/issues']) {
    const res = await owner.page.goto(url);
    expect(res!.status(), url).toBe(200);
  }
  await owner.open(id);
  await expect(owner.page.locator('#content')).toContainText(subject);
  await owner.ownershipTab().click();
  await expect(owner.ownership()).toContainText(name);
});

test('TC-HLP-562 - customer sees no group information; Hand over offers only eligible people', async ({ browser }) => {
  const customer = await as(browser, 'alpha.customer');
  const subject = `QA request group private ${stamp}`;
  const id = await customer.createAsCustomer(subject);
  const a = await as(browser, 'admin');
  await a.open(id);
  await a.page.waitForTimeout(8000);
  const before = mails('alpha.customer', subject);
  await a.page.locator('#rf-hd-handover-button').click();
  const select = a.page.locator('#rf-hd-new-owner');
  await expect(select.locator('option', { hasText: G })).toHaveCount(1);
  // soft: BUG-HLP-082; the customer checks below must still run
  await expect.soft(select.locator('option', { hasText: NOHELP }), 'user without Helpdesk permission is offered').toHaveCount(0);
  await expect(select.locator('option', { hasText: /customer/i })).toHaveCount(0);
  await a.open(id);
  await a.handOverTo(G, `private note ${stamp}`);
  await a.open(id);
  await expect(a.queueBanner()).toBeVisible();
  await customer.page.goto(`/projects/${ALPHA}/helpdesk/issues/${id}`);
  const content = customer.page.locator('#content');
  await expect(content).toContainText(subject);
  for (const text of [G, M1, M2, 'Waiting for', `private note ${stamp}`]) await expect(content).not.toContainText(text);
  await a.page.waitForTimeout(8000);
  expect(mails('alpha.customer', subject) - before, 'customer mailed about the group').toBe(0);
});
