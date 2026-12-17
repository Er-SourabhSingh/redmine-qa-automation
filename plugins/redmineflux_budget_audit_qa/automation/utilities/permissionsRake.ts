import { execFileSync } from 'child_process';
import { getDockerContainerName } from './env';

/** Runs a command inside the environment's Redmine container via `docker
 * exec`, passing `envVars` through `-e` flags (not shell-interpolated — no
 * quoting to get wrong for a role name with spaces/parentheses) and using
 * `execFileSync` (an argv array, not a shell string) so neither this host's
 * default shell (cmd.exe on Windows, which treats `%i[...]`-style Ruby
 * literals as its own variable-expansion syntax) nor one extra layer of
 * nested quoting can mangle anything. */
function dockerExec(container: string, envVars: Record<string, string>, innerScript: string): { stdout: string; exitCode: number } {
  const args: string[] = ['exec'];
  for (const [k, v] of Object.entries(envVars)) {
    args.push('-e', `${k}=${v}`);
  }
  args.push(container, 'bash', '-c', innerScript);
  try {
    const stdout = execFileSync('docker', args, { encoding: 'utf-8' });
    return { stdout, exitCode: 0 };
  } catch (e: any) {
    return { stdout: (e.stdout?.toString() ?? '') + (e.stderr?.toString() ?? ''), exitCode: e.status ?? 1 };
  }
}

/** Runs `rake redmineflux_budget_and_audit:permissions` with the given env
 * vars (ROLES, PERMISSIONS, APPLY). No UI equivalent exists — see this
 * suite's testcase Navigation methodology note. Uses the container's own
 * REDMINE_SECRET_KEY_BASE, since a raw `docker exec bundle exec rake` does
 * not go through the official entrypoint script that normally wires it up
 * for a plain web request. */
export function runPermissionsRake(envVars: Record<string, string> = {}): { stdout: string; exitCode: number } {
  const container = getDockerContainerName();
  return dockerExec(
    container,
    envVars,
    'cd /usr/src/redmine && SECRET_KEY_BASE=$REDMINE_SECRET_KEY_BASE bundle exec rake redmineflux_budget_and_audit:permissions'
  );
}

const PERM_READER_SCRIPT =
  'r = Role.find_by(name: ENV["QA_ROLE_NAME"]); ' +
  'puts r.permissions.select{|p| [:view_budget_dashboard,:manage_approved_hours,:manage_budget_rules,:lock_budget_category,:view_budget_audit,:view_budget_report].include?(p)}.sort.join(",")';

/** Reads a role's current Budget and Audit permission set directly via `rails
 * runner`, for before/after comparisons that don't depend on the rake task's
 * own (human-readable, not machine-parseable) dry-run text output. */
export function getRoleBudgetPermissions(roleName: string): string[] {
  const container = getDockerContainerName();
  const { stdout } = dockerExec(
    container,
    { QA_ROLE_NAME: roleName },
    `cd /usr/src/redmine && SECRET_KEY_BASE=$REDMINE_SECRET_KEY_BASE bundle exec rails runner '${PERM_READER_SCRIPT}'`
  );
  const out = stdout.trim();
  return out ? out.split(',') : [];
}

/** Removes the named permissions from a role directly, to reset a fixture
 * role between TC-BGA-117/118's repeated runs without needing a full
 * container restart. */
export function removeRolePermissions(roleName: string, permissions: string[]): void {
  const container = getDockerContainerName();
  const script = 'Role.find_by(name: ENV["QA_ROLE_NAME"]).remove_permission!(*ENV["QA_PERMS"].split(",").map(&:to_sym))';
  dockerExec(
    container,
    { QA_ROLE_NAME: roleName, QA_PERMS: permissions.join(',') },
    `cd /usr/src/redmine && SECRET_KEY_BASE=$REDMINE_SECRET_KEY_BASE bundle exec rails runner '${script}'`
  );
}

/** Runs an arbitrary rails runner script (e.g. to create fixture roles for
 * TC-BGA-120) in the environment's container. */
export function runRailsScript(rubyCode: string): string {
  const container = getDockerContainerName();
  const { stdout } = dockerExec(container, {}, `cd /usr/src/redmine && SECRET_KEY_BASE=$REDMINE_SECRET_KEY_BASE bundle exec rails runner '${rubyCode}'`);
  return stdout;
}
