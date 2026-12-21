import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

export interface Credentials {
  username: string;
  password: string;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing "${name}" in automation/.env. Copy .env.example to .env and fill it in from ` +
        'the repo root\'s QA_CREDENTIALS.md — never hardcode credentials in test code.'
    );
  }
  return value;
}

export const baseURL = required('BASE_URL');
export const projectIdentifier = required('PROJECT_IDENTIFIER');

export function getAdminCredentials(): Credentials {
  return { username: required('ADMIN_USERNAME'), password: required('ADMIN_PASSWORD') };
}

/** Admin's Redmine REST API key (from /my/account → API access key → Show),
 * used only by TC-BGA-049's direct-API assertion. */
export function getAdminApiKey(): string {
  return required('ADMIN_API_KEY');
}

/**
 * Seed user (QA_CREDENTIALS.md "Seed Users" pool) provisioned with the
 * "No Budget Permissions" role for permission-boundary TCs — never a new
 * ad-hoc user, per QA_CREDENTIALS.md's Authentication Rules.
 */
export function getNoPermCredentials(): Credentials {
  return { username: required('NOPERM_USERNAME'), password: required('NOPERM_PASSWORD') };
}

/**
 * Seed user provisioned with a role that has ONLY "Lock and unlock budget
 * categories" (plus View budget dashboard) — not "Manage approved hours" —
 * for TC-BGA-037/039.
 */
export function getLockOnlyCredentials(): Credentials {
  return { username: required('LOCKONLY_USERNAME'), password: required('LOCKONLY_PASSWORD') };
}

/**
 * Seed user provisioned with a role that has ONLY "Manage approved hours"
 * (plus View budget dashboard) — not "Lock and unlock budget categories" —
 * for TC-BGA-038.
 */
export function getApproveOnlyCredentials(): Credentials {
  return { username: required('APPROVEONLY_USERNAME'), password: required('APPROVEONLY_PASSWORD') };
}

/**
 * The approve-only seed user's own REST API key — the MCP API's routes force
 * `format: :json`, which makes Redmine authenticate via API key/Basic auth
 * only and never via a logged-in browser's own session cookie (confirmed
 * live — a session-cookie fetch always gets 401 regardless of being logged
 * in). Used only by the Security suite's cross-project MCP isolation TCs
 * (TC-BGA-158/159).
 */
export function getApproveOnlyApiKey(): string {
  return required('APPROVEONLY_API_KEY');
}

/**
 * Seed user provisioned with a role that has ONLY "View budget dashboard" —
 * no "Manage approved hours", no "Lock and unlock budget categories" — for
 * TC-BGA-089's role (a), confirming the Estimated column/chip/hint need no
 * permission beyond the existing dashboard-view one.
 */
export function getViewOnlyCredentials(): Credentials {
  return { username: required('VIEWONLY_USERNAME'), password: required('VIEWONLY_PASSWORD') };
}

/**
 * Seed user provisioned with a role that has "Log spent time" (core Redmine
 * permission) but no "View budget dashboard" and no other budget permission
 * — for TC-BGA-230/231/232, confirming the time-entry form's version-budget
 * hint shows a restricted short notice (not the full figures) to a user who
 * can log time but may not view the dashboard.
 */
export function getLogNoDashboardCredentials(): Credentials {
  return { username: required('LOGNODASH_USERNAME'), password: required('LOGNODASH_PASSWORD') };
}

/**
 * The Redmine Docker container name for this environment, used only by the
 * Permissions-on-Upgrade suite (RBA-014) to invoke
 * `rake redmineflux_budget_and_audit:permissions` via `docker exec` — the
 * task has no UI equivalent, per the suite's own Navigation methodology note
 * ("the rake invocation is a legitimate server-side command, not a UI
 * shortcut").
 */
export function getDockerContainerName(): string {
  return required('DOCKER_CONTAINER');
}
