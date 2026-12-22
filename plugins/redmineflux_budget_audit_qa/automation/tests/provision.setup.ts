import { test as setup, expect } from '@playwright/test';
import {
  baseURL,
  getAdminCredentials,
  getNoPermCredentials,
  getLockOnlyCredentials,
  getApproveOnlyCredentials,
  getViewOnlyCredentials,
  getLogNoDashboardCredentials,
  projectIdentifier,
} from '../utilities/env';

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
 *  - Two more single-permission roles ("Budget Lock Only", "Budget Approve
 *    Only") + seed-pool members, for the Category Lock suite's TC-BGA-037/
 *    038/039 — confirming the two budget permissions are independently
 *    gated, not bundled.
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
  // This single test creates 4 roles, 5 users and 5 memberships end-to-end via
  // real UI navigation — on a brand-new, never-before-provisioned instance
  // that's comfortably more work than the default 30s budget covers (observed
  // live: ran out partway through the 3rd of 4 provisionSinglePermissionMember
  // calls). A one-time bootstrap step, not something worth timing tightly.
  setup.setTimeout(120_000);

  const admin = getAdminCredentials();
  const noPerm = getNoPermCredentials();

  await page.goto(`${baseURL}/login`);
  await page.getByRole('textbox', { name: 'Login' }).fill(admin.username);
  await page.getByRole('textbox', { name: /Password/ }).fill(admin.password);
  await page.getByRole('button', { name: 'Login' }).click();
  // Version-agnostic login check: Redmine 6's header shows "Logged in as X"
  // directly, Redmine 7's is an avatar-only account menu with no such text
  // until opened. Both agree on leaving /login and dropping its Login button.
  await expect(page).not.toHaveURL(/\/login/);
  await expect(page.getByRole('button', { name: 'Login' })).toHaveCount(0);

  // --- Role: create "No Budget Permissions" if it doesn't already exist ---
  await page.goto(`${baseURL}/roles`);
  const roleExists = await page.getByRole('link', { name: NO_PERM_ROLE }).isVisible().catch(() => false);
  if (!roleExists) {
    await page.goto(`${baseURL}/roles/new`);
    // A fresh /roles/new prefills its checkboxes from the Non member role's
    // current permission set (RolesController#new), which includes several
    // core permissions beyond View Issues (e.g. Log spent time, Save
    // queries). Harmless for most seed roles here, but TC-BGA-136 depends on
    // this one lacking every permission except View Issues — uncheck
    // everything first so the role's final set is exactly what's checked
    // below, independent of whatever Non member happens to have.
    await page.getByRole('link', { name: 'Uncheck all', exact: true }).click();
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
    // Not exact: Redmine 7's member-picker checkbox accessible name is prefixed
    // with the avatar's initials (e.g. "DS Daisy Skye"), unlike Redmine 6's.
    await page.getByRole('checkbox', { name: NO_PERM_DISPLAY_NAME }).check();
    await page.getByRole('checkbox', { name: NO_PERM_ROLE }).check();
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByRole('link', { name: NO_PERM_DISPLAY_NAME, exact: true })).toBeVisible();
  }

  // --- Two single-permission roles + members, for TC-BGA-037/038/039 ---
  // Deliberately NOT given "View budget dashboard" — TC-BGA-039 depends on
  // the Lock-only role having no dashboard access, so opening the Budget tab
  // lands it straight on Category locks instead.
  await provisionSinglePermissionMember(page, {
    roleName: LOCK_ONLY_ROLE,
    permissionLabel: 'Lock and unlock budget categories',
    credentials: getLockOnlyCredentials(),
    displayName: LOCK_ONLY_DISPLAY_NAME,
  });
  await provisionSinglePermissionMember(page, {
    roleName: APPROVE_ONLY_ROLE,
    permissionLabel: 'Manage approved hours',
    credentials: getApproveOnlyCredentials(),
    displayName: APPROVE_ONLY_DISPLAY_NAME,
  });

  // --- One more single-permission role + member, for TC-BGA-089's role (a) ---
  // "View budget dashboard" only — no Manage approved hours, no Lock — confirms
  // the Estimated column/chip/hint need no permission beyond the existing
  // dashboard-view one (the ticket's own stated "no new permission").
  await provisionSinglePermissionMember(page, {
    roleName: VIEW_ONLY_ROLE,
    permissionLabel: 'View budget dashboard',
    credentials: getViewOnlyCredentials(),
    displayName: VIEW_ONLY_DISPLAY_NAME,
  });

  // --- One more role + member, for TC-BGA-230/231/232 ---
  // "Log spent time" (a core Redmine permission, not one of the plugin's own) with
  // NO budget permission at all — confirms the time-entry form's
  // version-budget hint falls back to a restricted short notice (not the
  // full figures) for a logged-in user who may log time but not view the
  // dashboard, rather than assuming every logged-time-entry user can see it.
  await provisionSinglePermissionMember(page, {
    roleName: LOG_NO_DASHBOARD_ROLE,
    permissionLabel: 'Log spent time',
    credentials: getLogNoDashboardCredentials(),
    displayName: LOG_NO_DASHBOARD_DISPLAY_NAME,
  });
});

async function provisionSinglePermissionMember(
  page: import('@playwright/test').Page,
  opts: { roleName: string; permissionLabel: string; credentials: { username: string; password: string }; displayName: string }
) {
  const { roleName, permissionLabel, credentials, displayName } = opts;

  await page.goto(`${baseURL}/roles`);
  const roleExists = await page
    .getByRole('link', { name: roleName })
    .first()
    .waitFor({ state: 'visible', timeout: 3000 })
    .then(() => true)
    .catch(() => false);
  if (!roleExists) {
    await page.goto(`${baseURL}/roles/new`);
    // See the same note in the main setup() body above — uncheck the
    // Non-member-prefilled baseline first so each single-permission role
    // really has only View Issues + its one named permission.
    await page.getByRole('link', { name: 'Uncheck all', exact: true }).click();
    await page.getByRole('textbox', { name: 'Name *' }).fill(roleName);
    await page.getByRole('checkbox', { name: 'View Issues' }).check();
    await page.getByRole('checkbox', { name: permissionLabel, exact: true }).check();
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByRole('link', { name: roleName })).toBeVisible();
  }

  // The /users?name= filtered list proved unreliable for an existence probe
  // in this environment (its accessible-name match intermittently missed an
  // existing user — observed live during this suite's authoring). Attempt
  // creation unconditionally instead, and treat Redmine's own "Login has
  // already been taken" validation error as proof the seed user already
  // exists, rather than probing first.
  const [first, last] = displayName.split(' ');
  await page.goto(`${baseURL}/users/new`);
  await page.getByRole('textbox', { name: 'Login *' }).fill(credentials.username);
  await page.getByRole('textbox', { name: 'First name *' }).fill(first);
  await page.getByRole('textbox', { name: 'Last name *' }).fill(last);
  await page.getByRole('textbox', { name: 'Email *' }).fill(`${credentials.username}@example.test`);
  await page.getByRole('textbox', { name: 'Password *' }).fill(credentials.password);
  await page.getByRole('textbox', { name: 'Confirmation *' }).fill(credentials.password);
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  const created = await page.waitForURL(/\/users\/\d+\/edit/, { timeout: 3000 }).then(() => true).catch(() => false);
  if (!created) {
    const alreadyTaken = await page.getByText('Login has already been taken').isVisible().catch(() => false);
    if (!alreadyTaken) {
      throw new Error(`User creation for ${credentials.username} failed for a reason other than a duplicate login — check test-results for the actual page state.`);
    }
  }

  await page.goto(`${baseURL}/projects/${projectIdentifier}/settings/members`);
  const isMember = await page
    .getByRole('link', { name: displayName, exact: true })
    .first()
    .waitFor({ state: 'visible', timeout: 3000 })
    .then(() => true)
    .catch(() => false);
  if (!isMember) {
    await page.getByRole('link', { name: 'New member' }).click();
    // Not exact — see the same note in the main `setup()` body above.
    await page.getByRole('checkbox', { name: displayName }).check();
    await page.getByRole('checkbox', { name: roleName }).check();
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByRole('link', { name: displayName, exact: true })).toBeVisible();
  }
}

const LOCK_ONLY_ROLE = 'Budget Lock Only';
const LOCK_ONLY_DISPLAY_NAME = 'Luna Blossom';
const APPROVE_ONLY_ROLE = 'Budget Approve Only';
const APPROVE_ONLY_DISPLAY_NAME = 'Autumn Grace';
const VIEW_ONLY_ROLE = 'Budget View Only';
const VIEW_ONLY_DISPLAY_NAME = 'Willow Belle';
const LOG_NO_DASHBOARD_ROLE = 'Budget Log Time No Dashboard';
const LOG_NO_DASHBOARD_DISPLAY_NAME = 'Harmony Rose';
