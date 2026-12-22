import { test as setup, expect } from '@playwright/test';
import {
  baseURL,
  getAdminCredentials,
  getNoPermCredentials,
  getLockOnlyCredentials,
  getApproveOnlyCredentials,
  getViewOnlyCredentials,
  getLogNoDashboardCredentials,
} from '../utilities/env';

/**
 * Logs in once per role and saves the session, referenced by `storageState`
 * in playwright.config.ts's projects — see CLAUDE.md §13. Runs after
 * provision.setup.ts (chained via `dependencies`), so the no-perm user is
 * guaranteed to exist by the time this runs.
 */

async function login(page: import('@playwright/test').Page, username: string, password: string) {
  await page.goto(`${baseURL}/login`);
  await page.getByRole('textbox', { name: 'Login' }).fill(username);
  await page.getByRole('textbox', { name: /Password/ }).fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
  // Version-agnostic login check: Redmine 6's header shows "Logged in as X"
  // directly, Redmine 7's is an avatar-only account menu with no such text
  // until opened. Both agree on leaving /login and dropping its Login button.
  await expect(page).not.toHaveURL(/\/login/);
  await expect(page.getByRole('button', { name: 'Login' })).toHaveCount(0);
}

setup('authenticate as admin', async ({ page }) => {
  const admin = getAdminCredentials();
  await login(page, admin.username, admin.password);
  // Redmine 7 adds a one-time "Confirm your password to continue" step-up
  // gate before certain admin actions (e.g. a plugin's Configure page) —
  // not present in Redmine 6, not a plugin behaviour. Pre-clear it here so
  // every admin-session test (e.g. BUDGET_AUDIT_SETTINGS_DEFAULT_CATEGORIES,
  // BUDGET_AUDIT_PERMISSIONS_UPGRADE) doesn't hit it cold.
  await page.goto(`${baseURL}/settings/plugin/redmineflux_budget_and_audit`);
  const confirmField = page.getByRole('textbox', { name: 'Password*' });
  if (await confirmField.isVisible().catch(() => false)) {
    await confirmField.fill(admin.password);
    await page.getByRole('button', { name: 'Submit' }).click();
  }
  await page.context().storageState({ path: '.auth/admin.json' });
});

setup('authenticate as no-perm user', async ({ page }) => {
  const noPerm = getNoPermCredentials();
  await login(page, noPerm.username, noPerm.password);
  await page.context().storageState({ path: '.auth/noperm.json' });
});

setup('authenticate as lock-only user', async ({ page }) => {
  const lockOnly = getLockOnlyCredentials();
  await login(page, lockOnly.username, lockOnly.password);
  await page.context().storageState({ path: '.auth/lockonly.json' });
});

setup('authenticate as approve-only user', async ({ page }) => {
  const approveOnly = getApproveOnlyCredentials();
  await login(page, approveOnly.username, approveOnly.password);
  await page.context().storageState({ path: '.auth/approveonly.json' });
});

setup('authenticate as view-only user', async ({ page }) => {
  const viewOnly = getViewOnlyCredentials();
  await login(page, viewOnly.username, viewOnly.password);
  await page.context().storageState({ path: '.auth/viewonly.json' });
});

setup('authenticate as log-time-no-dashboard user', async ({ page }) => {
  const logNoDash = getLogNoDashboardCredentials();
  await login(page, logNoDash.username, logNoDash.password);
  await page.context().storageState({ path: '.auth/lognodashboard.json' });
});
