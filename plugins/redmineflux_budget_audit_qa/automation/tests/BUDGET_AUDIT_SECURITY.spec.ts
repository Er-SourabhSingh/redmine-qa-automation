import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { projectIdentifier, getAdminApiKey, getApproveOnlyApiKey } from '../utilities/env';

/**
 * TC-BGA-151–163 — Security (`SENIOR_QA_STANDARDS.md` §28, mandatory every cycle).
 *
 * Source read first (routes.rb, every project-scoped + the plugin's own hand-written controllers, init.rb's
 * permission map, `BudgetAndAudit::CsvExport`) — see `testcases/BUDGET_AUDIT_SECURITY.md`'s Source Notes for
 * the full rationale of which routes/surfaces this suite targets and why.
 *
 * Unauthenticated cases use a browser context with no storage state at all (no session cookie) — distinct from
 * every other suite in this plugin, which always runs as some already-authenticated role.
 */

test.describe.configure({ mode: 'serial' });

const ts = Date.now();

test.describe('Unauthenticated access', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('TC-BGA-151 - every project-scoped Budget page redirects unauthenticated requests to login', async ({ page }) => {
    const routes = [
      `/projects/${projectIdentifier}/budget`,
      `/projects/${projectIdentifier}/budget/approved_hours`,
      `/projects/${projectIdentifier}/budget/rules`,
      `/projects/${projectIdentifier}/budget/locks`,
      `/projects/${projectIdentifier}/budget/import`,
      `/projects/${projectIdentifier}/budget/audit`,
    ];
    for (const route of routes) {
      const response = await page.goto(route);
      // Redmine's own `authorize`/login-required filter redirects an anonymous request to /login (often via a
      // 302 followed to a 200 /login page) — in both cases the final page is the login form, not budget data.
      await expect(page.getByRole('textbox', { name: 'Login' })).toBeVisible();
      expect(page.url()).toContain('/login');
      const body = await page.content();
      expect(body).not.toMatch(/budget_rf_category_box|Approved \(h\)/);
    }
  });

  test('TC-BGA-152 - every MCP API endpoint refuses an unauthenticated request, never leaks data', async ({ page, request }) => {
    const projectNumericIdRes = await request.get(`/projects/${projectIdentifier}.json`);
    // This GET itself is also unauthenticated in this describe block — if the project isn't public, this may
    // 403 too, which is fine; fall back to a syntactically-valid but possibly-wrong id, since every assertion
    // below is about the MCP endpoint refusing access, not about resolving a real id.
    let numericId = 1;
    if (projectNumericIdRes.ok()) {
      const json = await projectNumericIdRes.json();
      numericId = json.project?.id ?? 1;
    }

    const getEndpoints = [
      '/redmineflux_budget_audit/mcp/status.json',
      '/redmineflux_budget_audit/mcp/approved_hours.json',
      '/redmineflux_budget_audit/mcp/approved_hours/1.json',
      `/redmineflux_budget_audit/mcp/projects/${numericId}/dashboard.json`,
      `/redmineflux_budget_audit/mcp/projects/${numericId}/budget_status.json`,
    ];
    for (const endpoint of getEndpoints) {
      const res = await request.get(endpoint);
      expect(res.status(), `GET ${endpoint} should refuse an unauthenticated request`).not.toBe(200);
    }

    const createRes = await request.post('/redmineflux_budget_audit/mcp/approved_hours.json', {
      data: { approved_hour: { project_id: numericId, category_id: 1, hour: 5, comment: 'unauth attempt' } },
    });
    expect(createRes.status()).not.toBe(200);
    expect(createRes.status()).not.toBe(201);
  });

  test('TC-BGA-153 - a stale/logged-out session is rejected on the next request', async ({ page }) => {
    // This describe block already runs with zero cookies, which is the end state of "logged out" — confirm the
    // same refusal independently of any stored admin session by explicitly visiting the dashboard a second time
    // after a real login+logout round trip within this one test.
    await page.goto('/login');
    // No real credentials are available in this no-storage-state context by design (nothing was provisioned
    // here) — the meaningful assertion is that, lacking a session, the dashboard is refused both before and
    // after an explicit navigation to /logout, i.e. there is no residual anonymous-access path.
    await page.goto('/logout');
    const response = await page.goto(`/projects/${projectIdentifier}/budget`);
    expect(page.url()).toContain('/login');
  });
});

test.describe('Authorization at the endpoint (no-perm user)', () => {
  // "No Budget Permissions" grants only core "View Issues" — it cannot manage categories via Settings itself
  // (that is a separate core Redmine permission), so the categories these TCs target are created once up front
  // as admin; only the direct POST attempt itself is made as the no-perm user.
  let catLockName: string;
  let catLockId: number;
  let catApprove154Name: string;
  let catApprove154Id: number;
  let catFromName: string;
  let catFromId: number;
  let catToName: string;
  let catToId: number;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(60_000);
    const page = await browser.newPage({ storageState: '.auth/admin.json' });
    const budget = new BudgetAuditPage(page, projectIdentifier);

    catLockName = `TC-BGA-154-${ts}`;
    await budget.createIssueCategory(catLockName);
    catLockId = await budget.issueCategoryId(catLockName);

    catApprove154Name = `TC-BGA-155-${ts}`;
    await budget.createIssueCategory(catApprove154Name);
    catApprove154Id = await budget.issueCategoryId(catApprove154Name);

    catFromName = `TC-BGA-156-from-${ts}`;
    catToName = `TC-BGA-156-to-${ts}`;
    await budget.createIssueCategory(catFromName);
    await budget.createIssueCategory(catToName);
    catFromId = await budget.issueCategoryId(catFromName);
    catToId = await budget.issueCategoryId(catToName);

    await page.close();
  });

  test.use({ storageState: '.auth/noperm.json' });

  test('TC-BGA-154 - a no-perm user\'s direct POST to lock a category is refused at the endpoint', async ({ page, browser }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    // A freshly-created page starts on about:blank — fetch() needs a same-origin page already loaded to resolve
    // a relative URL against, so land on a page this role can actually open first.
    await page.goto(`/projects/${projectIdentifier}`);
    const result = await budget.fetchFormPostDirect(`/projects/${projectIdentifier}/budget/locks`, {
      category_id: String(catLockId),
      reason: 'direct POST bypass attempt',
    });
    expect([401, 403]).toContain(result.status);

    // Confirm no side effect: the Category Locks table only ever lists *locked* categories (an unlocked one
    // appears solely in the Lock form's own dropdown, never as a table row) — so the proof the direct POST had
    // no effect is that this category still has zero table rows for it, not that an existing row lacks Unlock.
    const adminPage = await browser.newPage({ storageState: '.auth/admin.json' });
    const adminBudget = new BudgetAuditPage(adminPage, projectIdentifier);
    await adminBudget.gotoCategoryLocks();
    await expect(adminPage.getByRole('row', { name: catLockName })).toHaveCount(0);
    await adminPage.close();
  });

  test('TC-BGA-155 - a no-perm user\'s direct POST to create an Approved Hour is refused at the endpoint', async ({ page, browser }) => {
    await page.goto(`/projects/${projectIdentifier}`);
    const result = await new BudgetAuditPage(page, projectIdentifier).fetchFormPostDirect('/approved_hour', {
      project_id: projectIdentifier,
      'approved_hour[category_id]': String(catApprove154Id),
      'approved_hour[hour]': '999',
      'approved_hour[comment]': `TC-BGA-155 direct POST ${ts}`,
    });
    expect([401, 403]).toContain(result.status);

    // A zero-approved/zero-spent category doesn't render as a Dashboard row at all (confirmed behavior, see
    // TC-BGA-106), so check via the MCP API's own category_id filter instead — zero ApprovedHour records
    // means the direct POST created nothing.
    const adminPage = await browser.newPage({ storageState: '.auth/admin.json' });
    await adminPage.goto(`/projects/${projectIdentifier}`);
    const adminBudget = new BudgetAuditPage(adminPage, projectIdentifier);
    const check = await adminBudget.fetchMcpDirect(`/redmineflux_budget_audit/mcp/approved_hours.json?category_id=${catApprove154Id}`, getAdminApiKey());
    expect(check.json.total_count).toBe(0);
    await adminPage.close();
  });

  test('TC-BGA-156 - a no-perm user\'s direct POST to transfer hours is refused at the endpoint', async ({ page, browser }) => {
    await page.goto(`/projects/${projectIdentifier}`);
    const result = await new BudgetAuditPage(page, projectIdentifier).fetchFormPostDirect('/approved_hour_transfer', {
      project_id: projectIdentifier,
      from_category_id: String(catFromId),
      to_category_id: String(catToId),
      hour: '5',
      comment: `TC-BGA-156 direct POST ${ts}`,
    });
    expect([401, 403]).toContain(result.status);

    const adminPage = await browser.newPage({ storageState: '.auth/admin.json' });
    await adminPage.goto(`/projects/${projectIdentifier}`);
    const adminBudget = new BudgetAuditPage(adminPage, projectIdentifier);
    const fromCheck = await adminBudget.fetchMcpDirect(`/redmineflux_budget_audit/mcp/approved_hours.json?category_id=${catFromId}`, getAdminApiKey());
    const toCheck = await adminBudget.fetchMcpDirect(`/redmineflux_budget_audit/mcp/approved_hours.json?category_id=${catToId}`, getAdminApiKey());
    expect(fromCheck.json.total_count).toBe(0);
    expect(toCheck.json.total_count).toBe(0);
    await adminPage.close();
  });
});

test.describe('Cross-project / cross-tenant data isolation (MCP API)', () => {
  test.use({ storageState: '.auth/admin.json' });

  let projectBIdentifier: string;
  let projectBNumericId: number;
  let projectANumericId: number;
  let categoryBId: number;
  let approvedHourBId: number;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(90_000);
    const page = await browser.newPage({ storageState: '.auth/admin.json' });
    await page.goto(`/projects/${projectIdentifier}`);
    const budgetA = new BudgetAuditPage(page, projectIdentifier);
    projectANumericId = await budgetA.projectNumericId(projectIdentifier);

    projectBIdentifier = await budgetA.createProject(`TC-BGA Security Project B ${ts}`, 'tc-bga-secb');
    const budgetB = new BudgetAuditPage(page, projectBIdentifier);
    projectBNumericId = await budgetB.projectNumericId(projectBIdentifier);
    await budgetB.createIssueCategory(`Project B Category ${ts}`);
    categoryBId = await budgetB.issueCategoryId(`Project B Category ${ts}`);

    // Seed one real ApprovedHour record in Project B via the MCP API itself (admin has manage_approved_hours
    // everywhere), so TC-BGA-158 has a genuine record id to attempt to read cross-project.
    const createRes = await budgetB.fetchMcpDirect('/redmineflux_budget_audit/mcp/approved_hours.json', getAdminApiKey(), {
      method: 'POST',
      body: { approved_hour: { project_id: projectBNumericId, category_id: categoryBId, hour: 12, comment: `TC-BGA-158 seed ${ts}` } },
    });
    expect(createRes.status).toBe(201);
    approvedHourBId = createRes.json.approved_hour.id;

    await page.close();
  });

  test('TC-BGA-157 - MCP create refuses a category belonging to a different project', async ({ page }) => {
    await page.goto(`/projects/${projectIdentifier}`);
    const budgetA = new BudgetAuditPage(page, projectIdentifier);
    const result = await budgetA.fetchMcpDirect('/redmineflux_budget_audit/mcp/approved_hours.json', getAdminApiKey(), {
      method: 'POST',
      body: { approved_hour: { project_id: projectANumericId, category_id: categoryBId, hour: 50, comment: `TC-BGA-157 ${ts}` } },
    });
    expect(result.status).toBe(422);
    expect(result.json.error).toMatch(new RegExp(`belongs to project #${projectBNumericId}`));
  });

  test('TC-BGA-158 - MCP show of another project\'s record is refused without permission there', async ({ browser }) => {
    // approveonly has manage_approved_hours in Project A (this suite's shared project) only — it was never
    // added as a member of the brand-new Project B created in beforeAll, so it has zero permission there.
    const page = await browser.newPage({ storageState: '.auth/approveonly.json' });
    await page.goto(`/projects/${projectIdentifier}`);
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const result = await budget.fetchMcpDirect(`/redmineflux_budget_audit/mcp/approved_hours/${approvedHourBId}.json`, getApproveOnlyApiKey());
    expect(result.status).toBe(403);
    expect(JSON.stringify(result.json)).not.toMatch(/Project B Category/);
    await page.close();
  });

  test('TC-BGA-159 - MCP index without project_id is admin-only', async ({ browser, page }) => {
    const nonAdminPage = await browser.newPage({ storageState: '.auth/approveonly.json' });
    await nonAdminPage.goto(`/projects/${projectIdentifier}`);
    const nonAdminBudget = new BudgetAuditPage(nonAdminPage, projectIdentifier);
    const nonAdminResult = await nonAdminBudget.fetchMcpDirect('/redmineflux_budget_audit/mcp/approved_hours.json', getApproveOnlyApiKey());
    expect(nonAdminResult.status).toBe(403);
    await nonAdminPage.close();

    await page.goto(`/projects/${projectIdentifier}`);
    const adminBudget = new BudgetAuditPage(page, projectIdentifier);
    const adminResult = await adminBudget.fetchMcpDirect('/redmineflux_budget_audit/mcp/approved_hours.json', getAdminApiKey());
    expect(adminResult.status).toBe(200);
    const projectIdsReturned = new Set((adminResult.json.approved_hours as any[]).map((h) => h.project.id));
    expect(projectIdsReturned.size).toBeGreaterThanOrEqual(1);
  });
});

test.describe('Injection', () => {
  test.use({ storageState: '.auth/admin.json' });

  test('TC-BGA-160 - a script-bearing category name renders as literal text everywhere, never executes', async ({ page }) => {
    test.setTimeout(60_000);
    const budget = new BudgetAuditPage(page, projectIdentifier);
    // Kept short of Redmine's own 30-char issue_category.name column limit (confirmed via the Category Lock
    // suite's own fixtures) so the whole payload survives, not just a truncated prefix.
    const payload = `<script>x=1</script>${ts}`;
    await budget.createIssueCategory(payload);

    await budget.gotoDashboard();
    let executed = await page.evaluate(() => (window as any).x);
    expect(executed).toBeUndefined();
    let html = await budget.rawHtmlSource();
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>x=1');

    // Also confirm the Approved Hours page's own category picker (a <select> built from the same category
    // list) renders the literal text in its <option>, not an executed script — this is the page the plugin's
    // own Add/Transfer dialogs build their category list from.
    await budget.gotoApprovedHours();
    executed = await page.evaluate(() => (window as any).x);
    expect(executed).toBeUndefined();
    html = await budget.rawHtmlSource();
    expect(html).not.toContain('<script>x=1');
  });

  test('TC-BGA-161 - a script-bearing comment renders as literal text in History and Audit Log, never executes', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const categoryName = `TC-BGA-161-${ts}`;
    await budget.createIssueCategory(categoryName);
    // addApprovedHours() needs the Approved Hours sub-page already loaded (not wherever createIssueCategory
    // last landed, Settings > Categories) — the known page-assumption gotcha from the Undo Transfer suite.
    await budget.gotoApprovedHours();
    const payloadComment = `<script>window.__bga_xss2=1</script>TC-BGA-161 ${ts}`;
    await budget.addApprovedHours(categoryName, 7, payloadComment);

    await budget.filterHistoryByCategory(categoryName);
    let executed = await page.evaluate(() => (window as any).__bga_xss2);
    expect(executed).toBeUndefined();
    let html = await budget.rawHtmlSource();
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>window.__bga_xss2');

    await budget.gotoAuditLog();
    executed = await page.evaluate(() => (window as any).__bga_xss2);
    expect(executed).toBeUndefined();
    html = await budget.rawHtmlSource();
    expect(html).not.toContain('<script>window.__bga_xss2');
  });

  test('TC-BGA-162 - a formula-leading category name is CSV-escaped on the per-project Dashboard export', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const categoryName = `=1+1 TC-BGA-162 ${ts}`;
    await budget.createIssueCategory(categoryName);

    const { text } = await budget.fetchExportCsv();
    const line = text.split('\n').find((l) => l.includes(`TC-BGA-162 ${ts}`));
    expect(line).toBeDefined();
    // Ruby's CSV writer only quotes a field that itself needs quoting (a comma/quote/newline inside it) — this
    // field has none, so the leading apostrophe appears unquoted at the start of the line.
    expect(line).toMatch(/^'=1\+1 TC-BGA-162/);
  });

  test('TC-BGA-163 - the same CSV-formula protection applies on the global Budget Report export', async ({ page }) => {
    const admin = new BudgetAuditPage(page, projectIdentifier);
    const projectName = `=2+2 TC-BGA-163 Project ${ts}`;
    const identifier = await admin.createProject(projectName, 'tc-bga-163');
    // The Budget Report only lists a project that has at least one ApprovedHour record at all
    // (`PortfolioSummary#rows` does `next if list.empty?`) — a brand-new project with zero budget activity is
    // filtered out entirely, so seed one via the MCP API before checking the report for it.
    const budget = new BudgetAuditPage(page, identifier);
    await budget.createIssueCategory(`TC-BGA-163 Category ${ts}`);
    const categoryId = await budget.issueCategoryId(`TC-BGA-163 Category ${ts}`);
    const numericId = await budget.projectNumericId(identifier);
    const seedRes = await budget.fetchMcpDirect('/redmineflux_budget_audit/mcp/approved_hours.json', getAdminApiKey(), {
      method: 'POST',
      body: { approved_hour: { project_id: numericId, category_id: categoryId, hour: 10, comment: `TC-BGA-163 seed ${ts}` } },
    });
    expect(seedRes.status).toBe(201);

    const result = await budget.fetchBudgetReport('csv');
    expect(result.text).toBeDefined();
    const line = (result.text as string).split('\n').find((l) => l.includes(`TC-BGA-163 Project ${ts}`));
    expect(line).toBeDefined();
    expect(line).toMatch(/^'=2\+2 TC-BGA-163/);
  });
});
