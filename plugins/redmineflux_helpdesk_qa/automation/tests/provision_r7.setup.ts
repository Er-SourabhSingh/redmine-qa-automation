import { test as setup, expect, Page } from '@playwright/test';
import { LoginPage } from './pages/LoginPage';
import { getAdminCredentials } from '../utilities/env';

/**
 * Fixtures the Helpdesk 7.4 (development) suites need on top of roles, projects and agents.
 * UI only, idempotent. Replaces the SLA / support level / customer steps of provision.setup.ts,
 * whose pages changed (project SLAs were merged into global SLA policies).
 */
const ALPHA = 'helpdesk-qa-alpha';

async function bodyHas(page: Page, url: string, text: string) {
  await page.goto(url);
  return (await page.locator('#content').getByText(text, { exact: false }).count()) > 0;
}

setup('provision helpdesk 7.4 fixtures', async ({ page }) => {
  setup.setTimeout(300_000);
  const { username, password } = getAdminCredentials();
  const login = new LoginPage(page);
  await login.login(username, password);
  await login.assertLoggedIn();

  // Agent role: every Helpdesk permission an agent needs, including the ones added in 7.4.
  await page.goto('/roles');
  await page.getByRole('link', { name: 'Agent', exact: true }).click();
  for (const perm of ['view_helpdesk', 'manage_helpdesk', 'view_email_history', 'add_kb_page', 'edit_kb_page', 'delete_kb_page',
    'rf_helpdesk_request_approval', 'rf_helpdesk_view_approvals', 'collaborate_on_helpdesk_tickets',
    'view_issues', 'set_notes_private', 'view_private_notes', 'add_issues', 'edit_issues', 'add_issue_notes', 'log_time']) {
    await page.locator(`input[name="role[permissions][]"][value="${perm}"]`).check();
  }
  await page.locator('#content input[type=submit]').last().click();
  await expect(page.locator('#flash_notice')).toBeVisible();

  if (!(await bodyHas(page, '/rf_helpdesk/setting?tab=global_slas', 'QA Standard SLA'))) {
    await page.goto('/rf_helpdesk_global_slas/new');
    await page.locator('#sla_name').fill('QA Standard SLA');
    await page.locator('#sla_first_response_time').fill('60');
    await page.locator('#sla_resolution_time').fill('480');
    await page.locator('#content input[type=submit]').click();
    await expect(page.locator('#errorExplanation')).toHaveCount(0);
  }

  if (!(await bodyHas(page, '/rf_organizations', 'QA Customer Org'))) {
    await page.goto('/rf_organizations/new');
    await page.locator('#rf_organization_name').fill('QA Customer Org');
    await page.locator('#content input[type=submit]').click();
    await expect(page.locator('#flash_notice')).toBeVisible();
  }

  for (const [name, order, agents] of [['L1 Team', '1', ['Luna Blossom', 'Autumn Grace', 'Willow Belle']], ['L2 Team', '2', ['Daisy Skye', 'Harmony Rose']]] as const) {
    if (await bodyHas(page, `/projects/${ALPHA}/helpdesk/settings?tab=support_level`, name)) continue;
    await page.goto(`/projects/${ALPHA}/rf_support_levels/new`);
    await page.locator('#support_level_name').fill(name);
    await page.locator('#support_level_level_order').fill(order);
    // The assignee widget is a skin over this native multi-select.
    const available = await page.locator('#support_level_support_assignee_array option, select[name="support_level[support_assignee_array][]"] option').allTextContents();
    await page.locator('select[name="support_level[support_assignee_array][]"]').selectOption(
      agents.filter(a => available.includes(a)).map(a => ({ label: a })), { force: true });
    await page.locator('#content input[type=submit]').click();
    await expect(page.locator('#errorExplanation')).toHaveCount(0);
  }

  for (const [loginName, first, project] of [['alpha.customer', 'Alpha', 'Helpdesk QA Alpha'], ['beta.customer', 'Beta', 'Helpdesk QA Beta']]) {
    if (await bodyHas(page, `/rf_customers?search=${loginName}`, `${loginName}@test.local`) ||
        await bodyHas(page, `/rf_customers?search=${loginName}`, `${first} Customer`)) continue;
    await page.goto('/rf_customers/new');
    await page.locator('#customer_login').fill(loginName);
    await page.locator('#customer_firstname').fill(first);
    await page.locator('#customer_lastname').fill('Customer');
    await page.locator('#customer_mail').fill(`${loginName}@test.local`);
    await page.locator('#customer_rf_organization_id').selectOption({ label: 'QA Customer Org' });
    await page.locator('#customer_password').fill('12345678');
    await page.locator('#customer_password_confirmation').fill('12345678');
    await page.locator('select[name="customer_projects[0][project_id]"]').selectOption({ label: project });
    const sla = page.locator('select[name="customer_projects[0][sla_id]"]');
    await expect.poll(() => sla.locator('option').count()).toBeGreaterThan(1);
    await sla.selectOption({ index: 1 });
    const level = page.locator('select[name="customer_projects[0][support_level_id]"]');
    if (project === 'Helpdesk QA Alpha') await level.selectOption({ label: 'L1 Team' });
    await page.locator('#content input[type=submit]').click();
    await expect(page.locator('#errorExplanation')).toHaveCount(0);
  }

  if (!(await bodyHas(page, '/groups', 'QA Telecom'))) {
    await page.goto('/groups/new');
    await page.locator('#group_name').fill('QA Telecom');
    await page.locator('#content input[type=submit]').first().click();
    await expect(page.locator('#flash_notice')).toBeVisible();
  }
});
