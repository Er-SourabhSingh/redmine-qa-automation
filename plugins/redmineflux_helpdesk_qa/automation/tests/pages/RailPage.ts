import { Page, Locator } from '@playwright/test';

/** The Helpdesk icon rail (global and project scoped). */
export class RailPage {
  readonly items: Locator;
  constructor(readonly page: Page) {
    this.items = page.locator('a.rf_helpdesk_sidebar_item:visible');
  }

  label(item: Locator) { return item.locator('.rf_helpdesk_sidebar_label'); }

  /** Is the label really painted? (Playwright counts opacity:0 as visible.) */
  async labelShown(item: Locator): Promise<boolean> {
    return this.label(item).evaluate(el => {
      for (let n: Element | null = el; n; n = n.parentElement) {
        const s = getComputedStyle(n);
        if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.9) return false;
      }
      return el.getBoundingClientRect().width > 1;
    });
  }

  async shownCount(): Promise<number> {
    let shown = 0;
    for (const item of await this.items.all()) if (await this.labelShown(item)) shown++;
    return shown;
  }
}
