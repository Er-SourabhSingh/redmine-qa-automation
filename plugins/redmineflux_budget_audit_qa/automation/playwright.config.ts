import { defineConfig, devices } from '@playwright/test';
import { baseURL } from './utilities/env';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['html', { open: 'never' }], ['list']],

  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    {
      name: 'provision',
      testMatch: /provision\.setup\.ts/,
    },
    {
      name: 'auth',
      testMatch: /auth\.setup\.ts/,
      dependencies: ['provision'],
    },
    {
      // Default project: admin session. Specs that need the no-perm user
      // override storageState locally via `test.use({ storageState: ... })`
      // for just that describe block (see e.g. the Permission Cases block
      // in BUDGET_AUDIT_APPROVED_HOURS_HISTORY.spec.ts) rather than this
      // running as a second, mostly-redundant project.
      name: 'admin',
      use: { ...devices['Desktop Chrome'], storageState: '.auth/admin.json' },
      dependencies: ['auth'],
      testIgnore: /\.setup\.ts/,
    },
  ],
});
