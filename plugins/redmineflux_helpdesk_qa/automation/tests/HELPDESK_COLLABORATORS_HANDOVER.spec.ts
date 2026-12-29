import { test, expect, Browser } from '@playwright/test';
import { asUser, setAutoAssign, TicketPage, ALPHA } from './pages/TicketPage';

test.describe.configure({ mode: 'default' });
const stamp = Date.now() % 100000;
const OWNER = 'Luna Blossom', HELPER = 'Ivy Skylark', OTHER = 'Nova Starling';
const login = (n: string) => n.toLowerCase().replace(' ', '.');
const as = async (b: Browser, who: string) => new TicketPage(await asUser(b, who));

async function ownedTicket(browser: Browser, name: string) {
  const admin = await as(browser, 'admin');
  const id = await admin.createAsStaff(`QA request collab ${name} ${stamp}`, OWNER);
  return { admin, id };
}
async function withHelper(browser: Browser, name: string) {
  const { id } = await ownedTicket(browser, name);
  const owner = await as(browser, login(OWNER));
  await owner.open(id);
  await owner.addCollaborator(HELPER, 'Please help with the network part');
  await expect(owner.chips()).toContainText(HELPER);
  return { id, owner };
}

test('TC-HLP-540 - owner adds a collaborator with a message; owner unchanged', async ({ browser }) => {
  const { owner } = await withHelper(browser, 'add');
  await expect(owner.page.locator('#flash_notice')).toContainText(HELPER);
  await expect(owner.assignee()).toHaveText(OWNER);
});

test('TC-HLP-541 - collaborator sees the ticket in their list, adds note and reply; owner unchanged', async ({ browser }) => {
  const { id } = await withHelper(browser, 'work');
  const helper = await as(browser, login(HELPER));
  await helper.page.goto(`/projects/${ALPHA}/helpdesk/tickets`);
  await helper.page.getByRole('link', { name: /Tickets I collaborate on/ }).click();
  await expect(helper.page.locator('#content')).toContainText(`QA request collab work ${stamp}`);
  await helper.open(id);
  await helper.reply(`internal note ${stamp}`, 'internal');
  await helper.open(id);
  await helper.reply(`reply to customer ${stamp}`);
  await helper.open(id);
  await expect(helper.assignee()).toHaveText(OWNER);
});

test('TC-HLP-542 - reply by a non-collaborator does not take the ticket', async ({ browser }) => {
  const { id } = await ownedTicket(browser, 'other');
  const other = await as(browser, login(OTHER));
  await other.open(id);
  await other.reply(`reply by third agent ${stamp}`);
  await other.open(id);
  await expect(other.assignee()).toHaveText(OWNER);
});

test('TC-HLP-543 - reply on an unassigned ticket assigns it to the replying agent', async ({ browser }) => {
  await setAutoAssign(browser, false);
  try {
  const admin = await as(browser, 'admin');
  const id = await admin.createAsStaff(`QA request unassigned ${stamp}`);
  const other = await as(browser, login(OTHER));
  await other.open(id);
  await expect(other.assignee()).toHaveText('-');
  await other.reply(`first reply ${stamp}`);
  await other.open(id);
  await expect(other.assignee()).toHaveText(OTHER);
  } finally { await setAutoAssign(browser, true); }
});

test('TC-HLP-544 - customer never sees collaborators', async ({ browser }) => {
  const customer = await as(browser, 'alpha.customer');
  const id = await customer.createAsCustomer(`QA request hidden collab ${stamp}`);
  const admin = await as(browser, 'admin');
  await admin.open(id);
  await admin.addCollaborator(HELPER);
  await expect(admin.chips()).toContainText(HELPER);
  await customer.page.goto(`/projects/${ALPHA}/helpdesk/issues/${id}`);
  await expect(customer.page.locator('#content')).not.toContainText(HELPER);
  await expect(customer.page.locator('#content')).not.toContainText(/Collaborators|Ownership|Hand over/);
});

test('TC-HLP-545 - hand over without a note is refused', async ({ browser }) => {
  const { id } = await ownedTicket(browser, 'nonote');
  const owner = await as(browser, login(OWNER));
  await owner.open(id);
  await owner.openHandover(HELPER);
  await owner.submitHandover();
  await owner.page.waitForTimeout(2000);
  await owner.open(id);
  await expect(owner.assignee()).toHaveText(OWNER);
});

test('TC-HLP-546 - hand over with note and keep me on; SLA deadlines unchanged', async ({ browser }) => {
  const customer = await as(browser, 'alpha.customer');
  const id = await customer.createAsCustomer(`QA request handover ${stamp}`);
  const admin = await as(browser, 'admin');
  await admin.open(id);
  const before = (await admin.assignee().innerText()).trim();
  const sla = async () => { await admin.page.goto(`/issues/${id}?tab=sla`); await admin.page.getByRole('link', { name: 'SLA Information' }).click(); return admin.page.locator('#history').innerText(); };
  const slaBefore = (await sla()).match(/\d\d\/\d\d\/\d{4} \d\d:\d\d [AP]M/g);
  const owner = await as(browser, login(before));
  await owner.open(id);
  await owner.openHandover(HELPER);
  await owner.page.locator('#rf-hd-handover-note').fill('Needs the network team');
  await expect(owner.page.locator('input[type=checkbox][name=keep_me]')).toBeChecked();
  await owner.submitHandover();
  await expect(owner.assignee()).toHaveText(HELPER);
  await admin.open(id);
  await expect(admin.assignee()).toHaveText(HELPER);
  await expect(admin.chips()).toContainText(before);
  expect(slaBefore).not.toBeNull();
  expect((await sla()).match(/\d\d\/\d\d\/\d{4} \d\d:\d\d [AP]M/g)).toEqual(slaBefore);
});

test('TC-HLP-547 - Ownership tab records assignment, add and hand over with note', async ({ browser }) => {
  const { id, owner } = await withHelper(browser, 'history');
  await owner.open(id);
  await owner.openHandover(OTHER);
  await owner.page.locator('#rf-hd-handover-note').fill(`handover note ${stamp}`);
  await owner.submitHandover();
  await expect(owner.assignee()).toHaveText(OTHER);
  await owner.page.locator('#history .tabs').getByRole('link', { name: 'Ownership' }).click();
  const tab = owner.page.locator('#rf-hd-ownership-content, #tab-content-rf_hd_ownership').first();
  for (const text of [HELPER, OTHER, `handover note ${stamp}`]) await expect(tab).toContainText(text);
});

test('TC-HLP-548 - manager removes a collaborator; collaborator can leave', async ({ browser }) => {
  const { id } = await withHelper(browser, 'remove');
  const admin = await as(browser, 'admin');
  await admin.open(id);
  await admin.chips().getByRole('button', { name: new RegExp(HELPER) }).click();
  const confirm = admin.page.locator('#rf-helpdesk-confirm-overlay.open');
  if (await confirm.waitFor({ timeout: 2000 }).then(() => true, () => false)) await confirm.getByRole('button').last().click();
  await expect(admin.chips()).not.toContainText(HELPER);
  await admin.addCollaborator(HELPER);
  const helper = await as(browser, login(HELPER));
  await helper.open(id);
  await helper.panel().getByRole('button', { name: /leave/i }).click();
  await expect(helper.chips()).not.toContainText(HELPER);
});

test('TC-HLP-549 - a plain collaborator without manage rights cannot add or hand over', async () => {
  test.skip(true, 'The Agent role here has manage_helpdesk; needs a second role without it.');
});
