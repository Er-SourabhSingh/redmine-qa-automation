import { Page } from '@playwright/test';

/** Redmine administration screens used to build group and role fixtures. */
export class AdminPage {
  constructor(readonly page: Page) {}

  async ensureRole(name: string, permissions: string[]) {
    await this.page.goto('/roles');
    if (await this.page.locator('table.roles a', { hasText: new RegExp(`^${name}$`) }).count()) return;
    await this.page.goto('/roles/new');
    await this.page.locator('#role_name').fill(name);
    for (const p of permissions) await this.page.locator(`input[name="role[permissions][]"][value="${p}"]`).check();
    await this.page.locator('#content input[name=commit]').click();
    await this.page.locator('#flash_notice').waitFor();
  }

  /** Adds a user or group (by display name) to a project with one role, unless already a member. */
  async ensureMember(project: string, principal: string, role: string) {
    await this.page.goto(`/projects/${project}/settings/members`);
    if (await this.page.locator('table.members td.name', { hasText: principal }).count()) return;
    await this.page.getByRole('link', { name: 'New member' }).click();
    const modal = this.page.locator('#ajax-modal');
    await modal.locator('#principal_search').fill(principal);
    await modal.locator('#principals label', { hasText: principal }).locator('input').check();
    await modal.getByLabel(role, { exact: true }).check();
    await modal.locator('input[type=submit]').click();
    await this.page.locator('table.members td.name', { hasText: principal }).waitFor();
  }

  async copyWorkflow(tracker: string, fromRole: string, toRole: string) {
    await this.page.goto('/workflows/copy');
    await this.page.locator('#source_tracker_id').selectOption({ label: tracker });
    await this.page.locator('#source_role_id').selectOption({ label: fromRole });
    await this.page.locator('#target_tracker_ids').selectOption({ label: tracker });
    await this.page.locator('#target_role_ids').selectOption({ label: toRole });
    await this.page.locator('#content input[type=submit]').click();
    await this.page.locator('#flash_notice').waitFor();
  }

  async ensureGroup(name: string): Promise<number> {
    const link = this.page.locator('table.groups a[href$="/edit"]', { hasText: name }).first();
    await this.page.goto('/groups');
    if (!(await link.count())) {
      await this.page.goto('/groups/new');
      await this.page.locator('#group_name').fill(name);
      await this.page.locator('#content input[name=commit]').click();
      await this.page.locator('#flash_notice').waitFor();
      await this.page.goto('/groups');
    }
    return Number((await link.getAttribute('href'))!.match(/\d+/)![0]);
  }

  async ensureInGroup(groupId: number, userName: string) {
    await this.page.goto(`/groups/${groupId}/edit?tab=users`);
    if (await this.page.locator('#tab-content-users table td.name', { hasText: userName }).count()) return;
    await this.page.locator(`a[href="/groups/${groupId}/users/new"]`).click();
    const modal = this.page.locator('#ajax-modal');
    await modal.locator('#user_search').or(modal.locator('#principal_search')).first().fill(userName);
    await modal.locator('label', { hasText: userName }).locator('input').check();
    await modal.locator('input[type=submit]').click();
    await this.page.locator('#tab-content-users table td.name', { hasText: userName }).waitFor();
  }

  async removeFromGroup(groupId: number, userName: string) {
    await this.page.goto(`/groups/${groupId}/edit?tab=users`);
    const row = this.page.locator('#tab-content-users tr', { hasText: userName });
    if (!(await row.count())) return;
    await row.locator('a[data-method=delete]').click();
    // Redmine 7 asks for a typed confirmation before removing a member.
    await this.page.locator('input[name=confirm]').fill('Yes');
    await this.page.locator('#content input[type=submit]').click();
    await this.page.locator('#flash_notice').waitFor();
  }

  async deleteGroup(groupId: number) {
    await this.page.goto('/groups');
    const link = this.page.locator(`a[data-method=delete][href="/groups/${groupId}"]`);
    await link.click();
    await link.waitFor({ state: 'detached' });
  }
}
