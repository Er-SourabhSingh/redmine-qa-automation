import { test as setup, expect } from '@playwright/test';
import { baseURL, getAdminCredentials, getNoPermCredentials, projectIdentifier } from '../utilities/env';

/**
 * Idempotently provisions what this plugin's suite depends on, via real UI
 * clicks only (no direct DB/backend access) — see CLAUDE.md §13. Runs before
 * auth.setup.ts (chained via `dependencies` in playwright.config.ts).
 *
 * Provisions:
 *  - The "No Budget Permissions" role (View Issues only, none of the plugin's
 *    6 Budget permissions) — used by permission-boundary TCs (e.g. TC-BGA-007).
 *  - A seed user from QA_CREDENTIALS.md's shared pool (not an ad-hoc user)
 *    assigned that role as a member of the target project.
 *
 * Everything else this suite needs (the "Budget QA" project, its 13 seeded
 * issue categories, at least one tracker enabled) already exists from this
 * plugin's own module auto-enable + category-seeding migration — see
 * BUDGET_AUDIT_USER_GUIDE.md's Getting Started section — so this setup only
 * fills the one gap that migration does not: a non-default, no-permission
 * role + member for negative/permission testing.
 */

const NO_PERM_ROLE = 'No Budget Permissions';
// Display name for the seed user — Redmine's member-add dialog and project
// membership list show "First Last", not the login, unlike the admin Users
// list (which does use the login as its link text).
const NO_PERM_DISPLAY_NAME = 'Daisy Skye';

setup('provision environment', async ({ page }) => {
  const admin = getAdminCredentials();
  const noPerm = getNoPermCredentials();

  await page.goto(`${baseURL}/login`);
  await page.getByRole('textbox', { name: 'Login' }).fill(admin.username);
  await page.getByRole('textbox', { name: /Password/ }).fill(admin.password);
  await page.getByRole('button', { name: 'Login' }).click();
  await expect(page.getByText('Logged in as')).toBeVisible();

  // --- Role: create "No Budget Permissions" if it doesn't already exist ---
  await page.goto(`${baseURL}/roles`);
  const roleExists = await page.getByRole('link', { name: NO_PERM_ROLE }).isVisible().catch(() => false);
  if (!roleExists) {
    await page.goto(`${baseURL}/roles/new`);
    await page.getByRole('textbox', { name: 'Name *' }).fill(NO_PERM_ROLE);
    await page.getByRole('checkbox', { name: 'View Issues' }).check();
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByRole('link', { name: NO_PERM_ROLE })).toBeVisible();
  }

  // --- User: create the seed user if they don't already exist ---
  await page.goto(`${baseURL}/users?name=${encodeURIComponent(noPerm.username)}`);
  const userExists = await page.getByRole('link', { name: noPerm.username, exact: true }).isVisible().catch(() => false);
  if (!userExists) {
    await page.goto(`${baseURL}/users/new`);
    await page.getByRole('textbox', { name: 'Login *' }).fill(noPerm.username);
    await page.getByRole('textbox', { name: 'First name *' }).fill('Daisy');
    await page.getByRole('textbox', { name: 'Last name *' }).fill('Skye');
    await page.getByRole('textbox', { name: 'Email *' }).fill(`${noPerm.username}@example.test`);
    await page.getByRole('textbox', { name: 'Password *' }).fill(noPerm.password);
    await page.getByRole('textbox', { name: 'Confirmation *' }).fill(noPerm.password);
    await page.getByRole('button', { name: 'Create', exact: true }).click();
    await expect(page).toHaveURL(/\/users\/\d+\/edit/);
  }

  // --- Membership: add the user to the target project with the no-perm role ---
  await page.goto(`${baseURL}/projects/${projectIdentifier}/settings/members`);
  const isMember = await page.getByRole('link', { name: NO_PERM_DISPLAY_NAME, exact: true }).isVisible().catch(() => false);
  if (!isMember) {
    await page.getByRole('link', { name: 'New member' }).click();
    await page.getByRole('checkbox', { name: NO_PERM_DISPLAY_NAME, exact: true }).check();
    await page.getByRole('checkbox', { name: NO_PERM_ROLE }).check();
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByRole('link', { name: NO_PERM_DISPLAY_NAME, exact: true })).toBeVisible();
  }
});
