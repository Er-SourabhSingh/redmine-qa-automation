import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { baseURL, projectIdentifier, getAdminApiKey } from '../utilities/env';

/**
 * Mirrors testcases/BUDGET_AUDIT_CORE_VIEW_OVERRIDES.md (TC-BGA-043..062).
 * Source: production tickets RBA-010 (#132715, category-move budget check)
 * and RBA-017 (#132722, core view patches). Confirmed live 2026-12-17 via
 * MCP Playwright + a direct REST API call before this spec was written:
 * Block mode refuses a category move the target category can't cover, with
 * the exact message "<category> has only Xh approved and unused, but Yh
 * logged on this issue would move with it. Approve or transfer hours
 * first." (category NOT changed, no "Time moved" audit event written for
 * the refused attempt); the same check applies, independently, via
 * single-issue edit, bulk-edit (a mixed batch moves the issues that fit and
 * refuses only the ones that don't — confirmed via the "Failed to save N
 * issue(s)... : #id" banner) and the REST API (422 Unprocessable Content,
 * same message in the JSON `errors` array, no partial apply). Hours compare
 * at exact-equality boundary as "allowed" (10h approved == 10h logged
 * moves), matching BUDGET_AUDIT_USER_GUIDE.md's already-documented boundary
 * rule. For RBA-017: Spent time's "Estimated time" total column is correct
 * both overall and filtered to one issue; the Roadmap page's own "Versions"
 * list sorts by name descending (not by creation timestamp) — this only
 * reads as "newest first" when versions are named so that later ones sort
 * alphabetically after earlier ones (e.g. v1.0 < v2.0), which is noted as a
 * nuance rather than a defect; Administration > Plugins' external links for
 * this plugin (both the plugin URL and the author link) carry
 * target="_blank" rel="noopener".
 */

// This suite's tests share one project's mutable budget-rule state (e.g.
// TC-BGA-046 flips Block/Warn mode) and heavily hit the same Redmine
// instance's category/issue/time-entry forms — running them under the
// config's default fullyParallel across 4 workers produced flaky
// navigation timeouts purely from contention, confirmed by an identical
// re-run at --workers=1 passing cleanly. Force this file to run serially
// regardless of the CLI's worker count.
test.describe.configure({ mode: 'serial' });

const apiKey = getAdminApiKey();

async function apiGetCategoryId(categoryName: string): Promise<number> {
  const res = await fetch(`${baseURL}/projects/${projectIdentifier}/issue_categories.json?key=${apiKey}`);
  const data = (await res.json()) as { issue_categories: { id: number; name: string }[] };
  const found = data.issue_categories.find((c) => c.name === categoryName);
  if (!found) throw new Error(`Category "${categoryName}" not found via API`);
  return found.id;
}

test.describe('Functional Cases — RBA-010 category-move budget check', () => {
  // TC-BGA-043/044/045 assume the project's enforcement mode is "Block the
  // time entry" without setting it themselves (only TC-BGA-046 explicitly
  // flips to Warn and restores Block afterward). A different suite run
  // earlier in this shared, cumulative environment can leave the mode on
  // Warn, which silently flips these tests' expected refusal into a
  // success — not an app bug, a missing test-setup step. Force the known
  // starting state here rather than assuming it.
  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoBudgetRules();
    await budget.setEnforcementMode('Block the time entry');
    await budget.saveRulesButton.click();
    await context.close();
  });

  test('TC-BGA-043 - Block mode refuses a category move the target cannot cover', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const tag = Date.now();
    const source = `TC-BGA-043 source ${tag}`;
    const target = `TC-BGA-043 target ${tag}`;
    await budget.createIssueCategory(source);
    await budget.createIssueCategory(target);
    const issueId = await budget.createIssue('TC-BGA-043 fixture issue', source);

    await budget.gotoApprovedHours();
    await budget.addApprovedHours(source, 10, 'TC-BGA-043 source baseline approval');
    await budget.addApprovedHours(target, 5, 'TC-BGA-043 target under-budget baseline');

    const entry = await budget.attemptTimeEntry(issueId, 10, 'TC-BGA-043 baseline time entry');
    expect(entry.succeeded).toBe(true);

    const attempt = await budget.attemptMoveIssueToCategory(issueId, target);
    expect(attempt.succeeded).toBe(false);
    expect(attempt.message).toContain(
      `${target} has only 5h approved and unused, but 10h logged on this issue would move with it. Approve or transfer hours first.`
    );

    // Category must NOT actually have changed.
    expect(await budget.issueCategoryText(issueId)).toBe(source);
  });

  test('TC-BGA-044 - Block mode allows the move at exact equality boundary', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const tag = Date.now();
    const source = `TC-BGA-044 source ${tag}`;
    const target = `TC-BGA-044 target ${tag}`;
    await budget.createIssueCategory(source);
    await budget.createIssueCategory(target);
    const issueId = await budget.createIssue('TC-BGA-044 fixture issue', source);

    await budget.gotoApprovedHours();
    await budget.addApprovedHours(source, 10, 'TC-BGA-044 source baseline approval');
    await budget.addApprovedHours(target, 10, 'TC-BGA-044 target exact-equality baseline');

    const entry = await budget.attemptTimeEntry(issueId, 10, 'TC-BGA-044 baseline time entry');
    expect(entry.succeeded).toBe(true);

    const attempt = await budget.attemptMoveIssueToCategory(issueId, target);
    expect(attempt.succeeded).toBe(true);
    expect(await budget.issueCategoryText(issueId)).toBe(target);
  });

  test('TC-BGA-045 - Block mode allows the move when target has more than enough hours', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const tag = Date.now();
    const source = `TC-BGA-045 source ${tag}`;
    const target = `TC-BGA-045 ample-target ${tag}`;
    await budget.createIssueCategory(source);
    await budget.createIssueCategory(target);
    const issueId = await budget.createIssue('TC-BGA-045 fixture issue', source);

    await budget.gotoApprovedHours();
    await budget.addApprovedHours(source, 3, 'TC-BGA-045 source baseline approval');
    await budget.addApprovedHours(target, 20, 'TC-BGA-045 ample target baseline');

    const entry = await budget.attemptTimeEntry(issueId, 3, 'TC-BGA-045 baseline time entry');
    expect(entry.succeeded).toBe(true);

    const attempt = await budget.attemptMoveIssueToCategory(issueId, target);
    expect(attempt.succeeded).toBe(true);
    expect(await budget.issueCategoryText(issueId)).toBe(target);
  });

  test('TC-BGA-046 - Warn mode always allows the move regardless of budget', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const tag = Date.now();
    const source = `TC-BGA-046 source ${tag}`;
    const target = `TC-BGA-046 tight-target ${tag}`;
    await budget.createIssueCategory(source);
    await budget.createIssueCategory(target);
    const issueId = await budget.createIssue('TC-BGA-046 fixture issue', source);

    await budget.gotoApprovedHours();
    await budget.addApprovedHours(source, 10, 'TC-BGA-046 source baseline approval');
    await budget.addApprovedHours(target, 1, 'TC-BGA-046 target deliberately too small');

    const entry = await budget.attemptTimeEntry(issueId, 10, 'TC-BGA-046 baseline time entry');
    expect(entry.succeeded).toBe(true);

    await budget.gotoBudgetRules();
    await budget.setEnforcementMode('Warn only');
    await budget.saveRulesButton.click();

    const attempt = await budget.attemptMoveIssueToCategory(issueId, target);
    expect(attempt.succeeded).toBe(true);
    expect(await budget.issueCategoryText(issueId)).toBe(target);

    // Restore Block mode so it doesn't leak into other suites' assumptions.
    await budget.gotoBudgetRules();
    await budget.setEnforcementMode('Block the time entry');
    await budget.saveRulesButton.click();
  });

  test('TC-BGA-047 - issues with zero logged time are never blocked', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const tag = Date.now();
    const source = `TC-BGA-047 source ${tag}`;
    const target = `TC-BGA-047 zero-budget-target ${tag}`;
    await budget.createIssueCategory(source);
    await budget.createIssueCategory(target);
    // Deliberately no approved-hours baseline on either category, and no
    // time logged — the move must succeed unconditionally regardless.
    const issueId = await budget.createIssue('TC-BGA-047 fixture issue (no time logged)', source);

    const attempt = await budget.attemptMoveIssueToCategory(issueId, target);
    expect(attempt.succeeded).toBe(true);
    expect(await budget.issueCategoryText(issueId)).toBe(target);
  });

  test('TC-BGA-048 - bulk-edit applies the same check per issue, not as an all-or-nothing batch', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const tag = Date.now();
    const target = `TC-BGA-048 bulk-target ${tag}`;
    const sourceOk = `TC-BGA-048 bulk-source-ok ${tag}`;
    const sourceOver = `TC-BGA-048 bulk-source-over ${tag}`;
    await budget.createIssueCategory(target);
    await budget.createIssueCategory(sourceOk);
    await budget.createIssueCategory(sourceOver);

    const okIssueId = await budget.createIssue('TC-BGA-048 bulk fixture OK', sourceOk);
    const overIssueId = await budget.createIssue('TC-BGA-048 bulk fixture OVER', sourceOver);

    await budget.gotoApprovedHours();
    await budget.addApprovedHours(sourceOk, 3, 'TC-BGA-048 bulk-source-ok baseline');
    await budget.addApprovedHours(sourceOver, 10, 'TC-BGA-048 bulk-source-over baseline');
    await budget.addApprovedHours(target, 5, 'TC-BGA-048 bulk-target baseline, fits OK only');

    expect((await budget.attemptTimeEntry(okIssueId, 3, 'TC-BGA-048 ok fixture time')).succeeded).toBe(true);
    expect((await budget.attemptTimeEntry(overIssueId, 10, 'TC-BGA-048 over fixture time')).succeeded).toBe(true);

    const results = await budget.bulkSetCategory([okIssueId, overIssueId], target);
    expect(results.get(okIssueId)?.succeeded).toBe(true);
    expect(results.get(overIssueId)?.succeeded).toBe(false);
    expect(results.get(overIssueId)?.message).toContain('has only 2h approved and unused, but 10h logged');

    expect(await budget.issueCategoryText(okIssueId)).toBe(target);
    expect(await budget.issueCategoryText(overIssueId)).toBe(sourceOver);
  });

  test('TC-BGA-049 - the check applies via the REST API too, not just the UI', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const tag = Date.now();
    const source = `TC-BGA-049 source ${tag}`;
    const target = `TC-BGA-049 target ${tag}`;
    await budget.createIssueCategory(source);
    await budget.createIssueCategory(target);
    const issueId = await budget.createIssue('TC-BGA-049 API fixture issue', source);

    await budget.gotoApprovedHours();
    await budget.addApprovedHours(source, 10, 'TC-BGA-049 source baseline approval');
    await budget.addApprovedHours(target, 2, 'TC-BGA-049 target deliberately too small');

    expect((await budget.attemptTimeEntry(issueId, 10, 'TC-BGA-049 baseline time entry')).succeeded).toBe(true);

    const targetId = await apiGetCategoryId(target);
    const res = await fetch(`${baseURL}/issues/${issueId}.json?key=${apiKey}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ issue: { category_id: targetId } }),
    });
    const body = (await res.json()) as { errors?: string[] };

    expect(res.status).toBe(422);
    expect(body.errors?.[0]).toContain(
      `${target} has only 2h approved and unused, but 10h logged on this issue would move with it. Approve or transfer hours first.`
    );
    expect(await budget.issueCategoryText(issueId)).toBe(source);
  });

  test('TC-BGA-050 - default rule mode for a brand-new project stays Block (regression)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const projectId = await budget.createProject(`TC-BGA-050 new project ${Date.now()}`);
    const fresh = new BudgetAuditPage(page, projectId);
    expect(await fresh.currentEnforcementMode()).toContain('Block the time entry');
  });
});

test.describe('Functional Cases — RBA-017 core view patches', () => {
  test('TC-BGA-051 - Spent time shows a correct "Estimated time" total column (ungrouped + grouped)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-051 category ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 10, 'TC-BGA-051 baseline approval');
    const issueId = await budget.createIssue(`TC-BGA-051 fixture issue ${Date.now()}`, category);
    await page.goto(`/issues/${issueId}/edit`);
    await page.getByRole('textbox', { name: 'Estimated time' }).fill('8');
    await page.locator('input[name="commit"]').click();
    const logged = await budget.attemptTimeEntry(issueId, 10, 'TC-BGA-051 fixture time entry');
    expect(logged.succeeded).toBe(true);

    expect(await budget.spentTimeEstimatedTotal(issueId)).toBe('8:00');
  });

  test('TC-BGA-052 - Versions page lists versions newest-named first', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const tag = Date.now();
    const v1 = `TC-BGA-052-v1-${tag}`;
    const v2 = `TC-BGA-052-v2-${tag}`;
    const v3 = `TC-BGA-052-v3-${tag}`;
    await budget.createVersion(v1);
    await budget.createVersion(v2);
    await budget.createVersion(v3);

    const order = await budget.roadmapVersionOrder();
    const indexV1 = order.indexOf(v1);
    const indexV2 = order.indexOf(v2);
    const indexV3 = order.indexOf(v3);
    expect(indexV3).toBeLessThan(indexV2);
    expect(indexV2).toBeLessThan(indexV1);
  });

  test('TC-BGA-053 - Administration > Plugins links for this plugin open in a new tab', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoAdminPlugins();
    const links = await budget.pluginExternalLinks();
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.target).toBe('_blank');
      expect(link.rel).toContain('noopener');
    }
  });

  test.skip('TC-BGA-054 - Redmine 5.x/7.x compatibility', () => {
    // CONFIRMED PASS 2026-12-22, both halves:
    // - Redmine 7.x: against a brand-new Redmine 7.0.3-bookworm instance
    //   (C:\budget-audit-redmine7, disposable, plugin@ba72f8e — same commit as this
    //   suite's regular Redmine 6 environment), the plugin's view-patch rewrite and
    //   every other suite (217/218 TCs, 1 pre-existing unrelated failure) ran clean,
    //   zero application bugs found. Every difference encountered was genuine Redmine 7
    //   core behavior (password-reconfirm step-up gate, avatar-only account menu, fresh
    //   install needing redmine:load_default_data, role-form prefill from Non member,
    //   REST API off by default) — see docs/BUDGET_AUDIT_MEMORY.md "Redmine 7
    //   compatibility" and docs/BUDGET_AUDIT_HANDOFF.md's 2026-12-22 Run History row.
    // - Redmine 5.x: the plugin REFUSES TO RUN AT ALL, by its own design — confirmed
    //   live by building/booting a disposable Redmine 5.1-bookworm instance
    //   (C:\budget-audit-redmine5) with the plugin at the same ba72f8e commit. Redmine's
    //   boot sequence aborts immediately with
    //   `Redmine::PluginRequirementError: ... requires Redmine 6.0.0 or higher but
    //   current is 5.1.12.stable`, enforced by the plugin's own init.rb
    //   (`requires_redmine version_or_higher: '6.0.0'`). Not a bug — a declared,
    //   intentional version floor.
    // This test stays test.skip() because both checks require a separate, disposable
    // Docker stack not part of this suite's regular (Redmine 6) run — not something a
    // normal `npx playwright test` invocation here can re-verify on its own.
  });

  test('TC-BGA-055 - "Estimated time" total is correct when Spent time is filtered to one issue/category', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-055 category ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 5, 'TC-BGA-055 baseline approval');
    const issueId = await budget.createIssue(`TC-BGA-055 fixture issue ${Date.now()}`, category);
    await page.goto(`/issues/${issueId}/edit`);
    await page.getByRole('textbox', { name: 'Estimated time' }).fill('4');
    await page.locator('input[name="commit"]').click();
    const logged = await budget.attemptTimeEntry(issueId, 2, 'TC-BGA-055 fixture time entry');
    expect(logged.succeeded).toBe(true);

    expect(await budget.spentTimeEstimatedTotal(issueId)).toBe('4:00');
  });

  test('TC-BGA-056 - "Estimated time" column behaves with zero matching time entries (clean empty state)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    // A freshly-created issue has no time entries at all — the filtered
    // Spent time view must render a clean "0:00" total, not crash or show
    // stale data from a previous issue.
    const issueId = await budget.createIssue(`TC-BGA-056 fixture issue (no time) ${Date.now()}`);
    expect(await budget.spentTimeEstimatedTotal(issueId)).toBe('0:00');
  });

  test('TC-BGA-057 - Versions ordering recomputes live after creating a new version (regression)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    // Ordering is a descending-name sort over every version in the project
    // (see TC-BGA-052), so with other suites' leftover versions also present
    // this checks the two new versions' own relative order recomputes live,
    // not that either one is globally first on the page.
    const tag = Date.now();
    const early = `TC-BGA-057-zzz-early-${tag}`;
    await budget.createVersion(early);
    let order = await budget.roadmapVersionOrder();
    expect(order.indexOf(early)).toBeGreaterThanOrEqual(0);

    const later = `TC-BGA-057-zzz-zzz-later-${tag}`;
    await budget.createVersion(later);
    order = await budget.roadmapVersionOrder();
    expect(order.indexOf(later)).toBeLessThan(order.indexOf(early));
  });

  test('TC-BGA-058 - Versions page core functionality is otherwise unaffected', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const name = `TC-BGA-058 version ${Date.now()}`;
    await budget.createVersion(name);
    await page.goto(`/projects/${projectIdentifier}/roadmap`);
    const article = page.locator('article', { hasText: name });
    await expect(article).toBeVisible();
    await expect(article.getByText('open')).toBeVisible();
    await expect(article.getByRole('link', { name: 'Edit' })).toBeVisible();
  });

  test('TC-BGA-059 - only this plugin\'s Administration > Plugins links are changed, others unaffected', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoAdminPlugins();
    // This environment has only this one plugin installed (confirmed via
    // the Plugins table showing a single row) — scoping cannot be
    // cross-checked against a second plugin's row here; see TC-BGA-061.
    const rows = page.locator('table tbody tr');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('Redmineflux Budget and audit plugin');
  });

  test.skip('TC-BGA-060 - no leftover full-view-override artifacts vs. vanilla Redmine 6.x', () => {
    // Requires a side-by-side vanilla (no-plugin) Redmine 6.x instance to
    // diff rendering against — none exists in this environment. Deferred,
    // same basis as TC-BGA-054.
  });

  test.skip('TC-BGA-061 - no conflict with a second plugin touching the same three pages', () => {
    // Blocked — only this one plugin is installed in this environment (see
    // TC-BGA-059's own check), so there is no second Spent-time/Versions/
    // Plugins-touching plugin to test a conflict against.
  });

  test.skip('TC-BGA-062 - every original full-file override is upgrade-documented', () => {
    // Code/doc review TC, not a UI action, per the testcase file's own
    // note — requires reading the plugin's source tree and upgrade notes,
    // not a Playwright assertion. Tracked separately, not run here.
  });
});
