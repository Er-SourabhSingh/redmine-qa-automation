import { test, expect } from '@playwright/test';
import { asUser, ALPHA } from './pages/TicketPage';
import { RailPage } from './pages/RailPage';

test.use({ viewport: { width: 1440, height: 900 } });
const screens = ['/helpdesk', `/projects/${ALPHA}/helpdesk`];

async function openRail(browser: import('@playwright/test').Browser, url: string) {
  const page = await asUser(browser, 'admin');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await page.mouse.move(700, 450);
  const rail = new RailPage(page);
  await expect(rail.items.first()).toBeVisible();
  return rail;
}

test('TC-HLP-620 - each rail icon shows its label to the right and it disappears on leave', async ({ browser }) => {
  for (const url of screens) {
    const rail = await openRail(browser, url);
    await expect.poll(() => rail.shownCount(), { message: `${url}: stuck label at rest` }).toBe(0);
    for (const item of await rail.items.all()) {
      const name = (await rail.label(item).textContent())!.trim();
      await item.hover();
      await expect.poll(() => rail.labelShown(item), { message: `${url}: ${name} label not shown` }).toBe(true);
      await expect.poll(() => rail.shownCount(), { message: `${url}: more than one label while on ${name}` }).toBe(1);
      const icon = (await item.boundingBox())!;
      const label = (await rail.label(item).boundingBox())!;
      expect(label.x, `${url}: ${name} is not right of the icon`).toBeGreaterThanOrEqual(icon.x + icon.width - 8);
      expect(Math.abs(label.y + label.height / 2 - (icon.y + icon.height / 2)), `${url}: ${name} not centred`).toBeLessThanOrEqual(3);
      await expect(item, `${url}: ${name} has a native tooltip`).not.toHaveAttribute('title', /.+/);
      await rail.page.mouse.move(700, 450);
      await expect.poll(() => rail.labelShown(item), { message: `${url}: ${name} label stuck` }).toBe(false);
    }
    await expect(rail.page.locator('a.rf_helpdesk_sidebar_active:visible')).toHaveCount(1);
  }
  // #133975 says "Organizations"; development (316a5564) renamed this item to "People".
  const global = await openRail(browser, '/helpdesk');
  await expect(global.items.getByText('People', { exact: true })).toHaveCount(1);
});

test('TC-HLP-621 - label follows keyboard focus and every icon has an accessible name', async ({ browser }) => {
  for (const url of screens) {
    const rail = await openRail(browser, url);
    const items = await rail.items.all();
    for (const item of items) await expect(item).toHaveAccessibleName(/\S/);
    await items[0].focus();
    for (let i = 1; i < items.length; i++) {
      await rail.page.keyboard.press('Tab');
      await expect(items[i]).toBeFocused();
      await expect.poll(() => rail.labelShown(items[i]), { message: `${url}: no label on focus, item ${i}` }).toBe(true);
    }
  }
});
