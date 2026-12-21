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
  await expect(page.getByText('Logged in as')).toBeVisible();
}

setup('authenticate as admin', async ({ page }) => {
  const admin = getAdminCredentials();
  await login(page, admin.username, admin.password);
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
