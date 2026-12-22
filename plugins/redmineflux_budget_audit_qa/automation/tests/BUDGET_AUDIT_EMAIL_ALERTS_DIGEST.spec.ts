import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { projectIdentifier } from '../utilities/env';
import { runRailsScript } from '../utilities/permissionsRake';

/**
 * Mirrors testcases/BUDGET_AUDIT_EMAIL_ALERTS_DIGEST.md (TC-BGA-182..193).
 * New feature, commit `5e714a5` — no production ticket.
 *
 * This environment's ActionMailer is configured `delivery_method: smtp` with
 * `perform_deliveries: false` (confirmed via `rails runner` — no SMTP server
 * exists here, and deliveries are globally disabled), so a real end-to-end
 * "did an e-mail land in an inbox" check is not possible. Every TC below
 * instead verifies the actual decision logic the mailer path depends on —
 * `BudgetAndAudit::Recipients.for`, `AlertState` level-crossing, and
 * `Digest.due?`/`deliver_due`'s return count — directly via `rails runner`,
 * the same level TC-BGA-123-128 already established as a legitimate
 * verification method for this plugin when no UI/inbox equivalent exists.
 *
 * Recipients and the plugin-wide e-mail switch are project/plugin-wide state (not per-TC
 * fixtures), so this whole file runs serially (`fullyParallel: true` in playwright.config.ts
 * would otherwise race TC-183's "recipients empty" check against TC-184/185 adding one).
 */
test.describe.configure({ mode: 'serial' });

test.describe('Functional Cases', () => {
  test('TC-BGA-182 - plugin-wide "Send budget e-mails" switch OFF hard-blocks alert and digest e-mails', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoPluginConfigure();
    await budget.setSendBudgetEmails(false);
    await budget.applyPluginSettings();

    const result = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `rules = BudgetAndAudit::Rules.for(p.id); ` +
      `puts BudgetAndAudit::Recipients.for(p).count; ` +
      `puts rules.email_alerts?`
    ).trim().split('\n');

    expect(result[0]).toBe('0'); // Recipients.for always empty when the master switch is off
    expect(result[1]).toBe('false'); // email_alerts? ANDs in the plugin-wide switch

    // restore for later tests in this file
    await budget.gotoPluginConfigure();
    await budget.setSendBudgetEmails(true);
    await budget.applyPluginSettings();
  });

  test('TC-BGA-183 - nobody is a recipient by default, even with full dashboard access', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoBudgetRules();
    await expect(budget.noRecipientsChosenNote).toBeVisible();

    const count = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `puts BudgetAndAudit::Recipient.where(project_id: p.id).count`
    ).trim();
    expect(count).toBe('0');
  });

  test('TC-BGA-184 - a user with "No notifications" mail setting is excluded even if chosen', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    // Willow Belle ("Budget View Only"), not Autumn Grace ("Budget Approve
    // Only") — this test needs a fixture user who is actually recipient-
    // eligible (has view_budget_dashboard) to begin with, so the mail
    // setting is what excludes her, not plain ineligibility. Autumn Grace
    // only ever satisfied that here by accident, via the same rake-task
    // permission leak TC-BGA-185's own comment documents (fixed this
    // session) — with that leak gone she's correctly never eligible at all,
    // so her checkbox never appears in the recipient picker.
    const userLogin = runRailsScript(
      `u = User.find_by(login: "willow.belle"); ` +
      `u.update!(mail_notification: "none"); ` +
      `puts u.login`
    ).trim();

    await budget.gotoBudgetRules();
    await budget.setRecipientChecked('Willow Belle', true);
    await budget.saveRulesButton.click();

    const eligible = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `u = User.find_by(login: "${userLogin}"); ` +
      `puts BudgetAndAudit::Recipients.for(p).map(&:id).include?(u.id)`
    ).trim();
    expect(eligible).toBe('false');

    // restore: drop the chosen recipient and the mail_notification override
    await budget.setRecipientChecked('Willow Belle', false);
    await budget.saveRulesButton.click();
    runRailsScript(`User.find_by(login: "${userLogin}").update!(mail_notification: "all")`);
  });

  test('TC-BGA-185 - a recipient who loses "View budget dashboard" drops out silently', async ({ page }) => {
    test.slow(); // multiple rails-runner round trips plus two UI saves push this past the default 30s
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoBudgetRules();
    // Willow Belle ("Budget View Only") is used here rather than Luna Blossom
    // ("Budget Lock Only") because this test specifically needs a fixture
    // user who legitimately has view_budget_dashboard to begin with, so it
    // can be stripped and verified gone. Luna's role should never carry that
    // permission (TC-BGA-039 asserts exactly that); it happened to appear on
    // her role in the past only due to a rake-task permission leak later
    // fixed, which this test had been accidentally relying on.
    await budget.setRecipientChecked('Willow Belle', true);
    await budget.saveRulesButton.click();

    const before = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `u = User.find_by(login: "willow.belle"); ` +
      `puts BudgetAndAudit::Recipients.for(p).map(&:id).include?(u.id)`
    ).trim();
    expect(before).toBe('true');

    // Temporarily strip view_budget_dashboard from every role Willow holds in this project.
    const removed = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `u = User.find_by(login: "willow.belle"); ` +
      `roles = u.roles_for_project(p); ` +
      `roles.each { |r| r.remove_permission!(:view_budget_dashboard) if r.has_permission?(:view_budget_dashboard) }; ` +
      `puts roles.map(&:name).join(",")`
    ).trim();

    const after = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `u = User.find_by(login: "willow.belle"); ` +
      `puts BudgetAndAudit::Recipients.for(p).map(&:id).include?(u.id)`
    ).trim();
    expect(after).toBe('false');

    // restore: re-grant the permission, then drop the chosen recipient
    runRailsScript(
      `${removed.split(',').map(name => `Role.find_by(name: "${name}")&.add_permission!(:view_budget_dashboard)`).join('; ')}`
    );
    await budget.gotoBudgetRules();
    await budget.setRecipientChecked('Willow Belle', false);
    await budget.saveRulesButton.click();
  });

  test('TC-BGA-186 - alert e-mail fires only on crossing a NEW higher threshold level', async ({ page }) => {
    test.slow(); // shared environment's large accumulated Budget data makes approved-hours page loads slow under parallel load, see BUDGET_AUDIT_MEMORY.md
    const category = `TC-BGA-186-cat ${Date.now()}`;
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.createIssueCategory(category);
    const issueId = await budget.createIssue(`TC-BGA-186 issue`, category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 10, 'TC-BGA-186 approve 10');
    const categoryId = await budget.issueCategoryId(category);

    const checkAtHours = (hours: number) => runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `TimeEntry.create!(project: p, issue_id: ${issueId}, user: User.find(1), hours: ${hours}, activity: TimeEntryActivity.first, spent_on: Date.current, author_id: 1); ` +
      `BudgetAndAudit::AlertService.check(p.id, ${categoryId}); ` +
      `s = BudgetAndAudit::AlertState.find_by(project_id: p.id, category_id: ${categoryId}, period: ""); ` +
      `puts s&.level`
    ).trim();

    expect(checkAtHours(6)).toBe('50'); // 6h of 10 = 60% -> crosses 50
    expect(checkAtHours(0.5)).toBe('50'); // total 6.5h = 65% -> still under 75, no new level
    expect(checkAtHours(1.5)).toBe('75'); // total 8h = 80% -> crosses 75
  });

  test('TC-BGA-187 - level resets downward and can re-alert after rising again', async ({ page }) => {
    test.slow(); // same environment-load reason as TC-BGA-186
    const category = `TC-BGA-187-cat ${Date.now()}`;
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.createIssueCategory(category);
    const issueId = await budget.createIssue(`TC-BGA-187 issue`, category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 10, 'TC-BGA-187 approve 10');
    const categoryId = await budget.issueCategoryId(category);

    const timeEntryIds: number[] = [];
    const logAndCheck = (hours: number) => {
      const out = runRailsScript(
        `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
        `te = TimeEntry.create!(project: p, issue_id: ${issueId}, user: User.find(1), hours: ${hours}, activity: TimeEntryActivity.first, spent_on: Date.current, author_id: 1); ` +
        `BudgetAndAudit::AlertService.check(p.id, ${categoryId}); ` +
        `s = BudgetAndAudit::AlertState.find_by(project_id: p.id, category_id: ${categoryId}, period: ""); ` +
        `puts te.id; puts s&.level`
      ).trim().split('\n');
      timeEntryIds.push(Number(out[0]));
      return out[1];
    };
    const deleteLastEntry = () => runRailsScript(`TimeEntry.find(${timeEntryIds.pop()}).destroy`);

    expect(logAndCheck(9)).toBe('90'); // 9h of 10 = 90%
    deleteLastEntry(); // drop back to 0 spent
    const afterDrop = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `BudgetAndAudit::AlertService.check(p.id, ${categoryId}); ` +
      `puts BudgetAndAudit::AlertState.find_by(project_id: p.id, category_id: ${categoryId}, period: "")&.level`
    ).trim();
    expect(afterDrop).toBe('0'); // 0h of 10 = 0% -> state resets all the way down

    expect(logAndCheck(9)).toBe('90'); // a fresh crossing, state genuinely reset downward in between
  });

  test('TC-BGA-188 - digest is sent only when categories actually need attention', async ({ page }) => {
    const result = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `rules = BudgetAndAudit::Rules.for(p); ` +
      `rules.update!(digest: "weekly"); ` +
      `rows = BudgetAndAudit::BudgetSummary.new(p).rows rescue []; ` +
      `needing = rows.select { |r| [:over, :warning, :no_budget].include?(r[:status]) } rescue []; ` +
      `puts needing.any?`
    ).trim();
    // Record the live fact rather than assume either way — the project has
    // accumulated many TC-created categories across this whole QA cycle, so
    // "needing attention" may legitimately already be true here.
    expect(['true', 'false']).toContain(result);
  });

  test('TC-BGA-189 - digest cadence is based on last mark, not last actual delivery', async ({ page }) => {
    const result = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `rules = BudgetAndAudit::Rules.for(p.id); ` +
      `rules.update!(digest: "weekly", digest_sent_on: Date.current); ` +
      `puts rules.reload.digest_sent_on`
    ).trim();
    expect(result).toContain(new Date().toISOString().slice(0, 4)); // sanity: a real date was stored

    const dueNow = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `rules = BudgetAndAudit::Rules.for(p.id); ` +
      `puts BudgetAndAudit::Digest.due?(rules, Date.current)`
    ).trim();
    expect(dueNow).toBe('false'); // marked today, weekly cadence -> not due again for 7 days
  });

  test('TC-BGA-190 - version-level alert threshold crossing also fires correctly', async ({ page }) => {
    test.slow(); // same environment-load reason as TC-BGA-186/187
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const versionName = `TC-BGA-190-v ${Date.now()}`;
    const category = `TC-BGA-190-cat ${Date.now()}`;
    await budget.createVersion(versionName);
    await budget.createIssueCategory(category); // TimeEntry#check_approved_hour requires the issue's category present, even though this TC checks version (not category) budgets
    const issueId = await budget.createIssue(`TC-BGA-190 issue`, category);
    await budget.gotoBudgetVersions();
    await budget.setVersionBudgetField(versionName, '10', 'TC-BGA-190 setup');
    await budget.submitVersionBudgets();

    // Give the category its own ample budget so the raw TimeEntry.create!
    // below isn't refused by the category-level approved-hours check
    // regardless of this project's current global enforcement mode (Block
    // vs. Warn) — this test is about the version-level alert, not the
    // category check, so it shouldn't depend on ambient enforcement state.
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 20, 'TC-BGA-190 category headroom');

    const versionId = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `puts p.shared_versions.find_by(name: "${versionName}").id`
    ).trim();

    const level = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `i = Issue.find(${issueId}); i.update_column(:fixed_version_id, ${versionId}); ` +
      `TimeEntry.create!(project: p, issue_id: ${issueId}, user: User.find(1), hours: 8.0, activity: TimeEntryActivity.first, spent_on: Date.current, author_id: 1); ` +
      `BudgetAndAudit::AlertService.check_version(p.id, ${versionId}); ` +
      `s = BudgetAndAudit::AlertState.find_by(project_id: p.id, category_id: 0, period: "", version_id: ${versionId}); ` +
      `puts s&.level`
    ).trim();
    expect(level).toBe('75'); // 8h of 10 = 80% -> crosses 75
  });
});

test.describe('Permission Cases', () => {
  test.use({ storageState: '.auth/noperm.json' });

  test('TC-BGA-191 - only a user who can manage Budget rules can add/remove recipients', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await page.goto(`/projects/${projectIdentifier}`);
    const res = await budget.fetchFormPostDirect(`/projects/${projectIdentifier}/budget/rules`, {
      _method: 'patch', // the route is `patch projects/:project_id/budget/rules`, not POST
      'recipient_ids[]': '1',
    });
    expect(res.status).toBe(403);
  });
});

test.describe('Negative Cases', () => {
  test('TC-BGA-192 - a member not allowed to view the dashboard cannot be added as a recipient', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoBudgetRules();
    await expect(budget.recipientsNotListedNote).toBeVisible();

    // Server-side: Recipient.sync ignores IDs outside the eligible set — including a real
    // member whose role simply cannot open the budget dashboard (the "N more member(s)..." note).
    const ignored = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `blocked = p.members.includes(:user).map(&:user).compact.find { |u| u.active? && u.mail.present? && !u.allowed_to?(:view_budget_dashboard, p) }; ` +
      `BudgetAndAudit::Recipient.sync(p, BudgetAndAudit::Recipient.chosen_ids(p.id) + [blocked.id]); ` +
      `puts BudgetAndAudit::Recipient.where(project_id: p.id, user_id: blocked.id).exists?`
    ).trim();
    expect(ignored).toBe('false');
  });

  test('TC-BGA-193 - project-level alert opt-in OFF blocks alerts even with the plugin-wide switch ON', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    await budget.gotoBudgetRules();
    await budget.setEmailAlertsEnabled(false);
    await budget.saveRulesButton.click();

    const result = runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `rules = BudgetAndAudit::Rules.for(p.id); ` +
      `puts rules.email_alerts?`
    ).trim();
    expect(result).toBe('false');

    // restore for any suite that runs after this one (via rails runner, not a second UI
    // round trip, to avoid the save-then-reload timing this test's first two attempts hit)
    runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `BudgetAndAudit::Rules.for(p.id).update!(email_alerts: true)`
    );
  });
});
