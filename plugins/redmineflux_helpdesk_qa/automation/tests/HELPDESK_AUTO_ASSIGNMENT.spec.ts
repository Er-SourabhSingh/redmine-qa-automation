import { test, expect, Browser } from '@playwright/test';
import { asUser, setAutoAssign, TicketPage, ALPHA, L1, L2, loginOf } from './pages/TicketPage';

test.describe.configure({ mode: 'default' });
const stamp = Date.now() % 100000;

test.beforeAll(async ({ browser }) => {
  await editLevel1(browser, async p => { await p.locator('#support_level_auto_assign_method').selectOption({ index: 0 }); });
  await setAutoAssign(browser, true);
  await setLock(browser, [...L1, ...L2], false);
});

async function staffView(browser: Browser, id: number) {
  const t = new TicketPage(await asUser(browser, 'admin'));
  await t.open(id);
  return t;
}
async function newCustomerTicket(browser: Browser, name: string) {
  const c = new TicketPage(await asUser(browser, 'alpha.customer'));
  return { c, id: await c.createAsCustomer(`QA request ${name} ${stamp}`) };
}
async function setLock(browser: Browser, names: string[], lock: boolean) {
  const page = await asUser(browser, 'admin');
  for (const name of names) {
    await page.goto(`/users?set_filter=1&f%5B%5D=name&op%5Bname%5D=~&v%5Bname%5D%5B%5D=${loginOf(name)}`);
    await page.goto((await page.locator('table.users a[href$="/edit"]', { hasText: loginOf(name) }).getAttribute('href'))!);
    const lockLink = page.locator('a[href$="user%5Bstatus%5D=3"]');
    const unlockLink = page.locator('a[href$="user%5Bstatus%5D=1"]');
    const click = lock ? lockLink : unlockLink;
    if (await click.count()) await click.first().click();
    await expect((lock ? unlockLink : lockLink).first()).toBeAttached();
  }
}
async function editLevel1(browser: Browser, change: (p: import('@playwright/test').Page) => Promise<void>) {
  const page = await asUser(browser, 'admin');
  await page.goto(`/projects/${ALPHA}/helpdesk/settings?tab=support_level`);
  await page.goto((await page.locator('tr', { hasText: 'L1 Team' }).locator('a[href*="/edit"]').first().getAttribute('href'))!);
  await change(page);
  await page.locator('#content input[type=submit]').click();
  await expect(page.locator('#errorExplanation')).toHaveCount(0);
}

test('TC-HLP-563 - customer tickets go round-robin to Level 1 and the SLA starts at once', async ({ browser }) => {
  const seen: string[] = [];
  let last = 0;
  for (let i = 1; i <= 3; i++) {
    const { id } = await newCustomerTicket(browser, `rr${i}`);
    const t = await staffView(browser, id);
    seen.push((await t.assignee().innerText()).trim());
    last = id;
  }
  expect([...seen].sort()).toEqual([...L1].sort());
  const t = await staffView(browser, last);
  await expect(t.history().getByText(/SLA started/)).toBeVisible();
});

test('TC-HLP-564 - auto-assign note is private and hidden from the customer', async ({ browser }) => {
  const { c, id } = await newCustomerTicket(browser, 'note');
  const t = await staffView(browser, id);
  await expect(t.history().getByText(/Auto-assigned to .* round-robin/)).toBeVisible();
  await expect(t.history().getByText(/private/i).first()).toBeVisible();
  await c.page.goto(`/projects/${ALPHA}/helpdesk/issues/${id}`);
  await expect(c.page.locator('body')).not.toContainText('Auto-assigned');
});

test('TC-HLP-566 - locked agents are skipped', async ({ browser }) => {
  const locked = L1.slice(0, 2);
  await setLock(browser, locked, true);
  try {
    for (let i = 1; i <= 2; i++) {
      const { id } = await newCustomerTicket(browser, `lock${i}`);
      await expect((await staffView(browser, id)).assignee()).toHaveText(L1[2]);
    }
  } finally { await setLock(browser, locked, false); }
});

test('TC-HLP-567 - Fewest open tickets picks the least loaded agent', async ({ browser }) => {
  await editLevel1(browser, async p => { await p.locator('#support_level_auto_assign_method').selectOption({ index: 1 }); });
  try {
    const page = await asUser(browser, 'admin');
    const open: Record<string, number> = {};
    for (const name of L1) {
      await page.goto(`/users?set_filter=1&f%5B%5D=name&op%5Bname%5D=~&v%5Bname%5D%5B%5D=${loginOf(name)}`);
      const userId = (await page.locator('table.users a[href$="/edit"]', { hasText: loginOf(name) }).first().getAttribute('href'))!.match(/\d+/)![0];
      await page.goto(`/projects/${ALPHA}/issues?set_filter=1&status_id=o&assigned_to_id=${userId}`);
      const count = page.locator('p.pagination .items');
      open[name] = (await count.count()) ? Number((await count.innerText()).match(/\/(\d+)/)![1]) : 0;
    }
    const { id } = await newCustomerTicket(browser, 'fewest');
    const t = await staffView(browser, id);
    const got = (await t.assignee().innerText()).trim();
    expect(open[got], JSON.stringify(open)).toBe(Math.min(...Object.values(open)));
    await expect(t.history().getByText(/fewest open tickets/)).toBeVisible();
  } finally {
    await editLevel1(browser, async p => { await p.locator('#support_level_auto_assign_method').selectOption({ index: 0 }); });
  }
});

test('TC-HLP-568 - no active Level 1 agent falls back to Level 2', async ({ browser }) => {
  await setLock(browser, L1, true);
  try {
    const page = await asUser(browser, 'admin');
    await page.goto(`/projects/${ALPHA}/helpdesk/settings?tab=support_level`);
    await expect(page.locator('#content')).toContainText('No active agent');
    const { id } = await newCustomerTicket(browser, 'l2');
    expect(L2).toContain((await (await staffView(browser, id)).assignee().innerText()).trim());
  } finally { await setLock(browser, L1, false); }
});

test('TC-HLP-569 - assignee chosen by staff is kept', async ({ browser }) => {
  const admin = new TicketPage(await asUser(browser, 'admin'));
  const id = await admin.createAsStaff(`QA request chosen ${stamp}`, 'Ivy Skylark');
  await admin.open(id);
  await expect(admin.assignee()).toHaveText('Ivy Skylark');
  await expect(admin.page.locator('#content')).not.toContainText('Auto-assigned');
});

test('TC-HLP-570 - switching auto-assign off leaves new tickets unassigned', async ({ browser }) => {
  await setAutoAssign(browser, false);
  try {
    const { id } = await newCustomerTicket(browser, 'off');
    const t = await staffView(browser, id);
    await expect(t.page.locator('#content')).not.toContainText('Auto-assigned');
    await expect(t.assignee()).toHaveText('-');
  } finally { await setAutoAssign(browser, true); }
});

test('TC-HLP-571 - no Team queue option remains in support level settings', async ({ browser }) => {
  const page = await asUser(browser, 'admin');
  await page.goto(`/projects/${ALPHA}/rf_support_levels/new`);
  await expect(page.locator('#content')).not.toContainText(/team queue|release to queue|move to another team/i);
  await expect(page.locator('#support_level_auto_assign_method option')).toHaveCount(2);
});
