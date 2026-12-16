import { defineConfig, devices } from '@playwright/test';
import { baseURL } from './utilities/env';

/**
 * Scaffolded empty per CLAUDE.md §3/§13 — no test suite exists yet, so this
 * plugin's real roles/fixtures are unknown. Add a provision.setup.ts and
 * auth.setup.ts (chained via `dependencies`, mirroring other plugins'
 * automation/) once BUDGET_AUDIT_REQUIREMENTS.md / USER_GUIDE.md are read and
 * the first test suite is being automated.
 */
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
      name: 'admin',
      use: { ...devices['Desktop Chrome'], storageState: '.auth/admin.json' },
    },
  ],
});
