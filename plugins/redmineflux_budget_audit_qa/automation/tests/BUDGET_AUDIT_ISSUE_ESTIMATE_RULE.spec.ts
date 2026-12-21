import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { projectIdentifier } from '../utilities/env';
import { runRailsScript } from '../utilities/permissionsRake';

/**
 * Mirrors testcases/BUDGET_AUDIT_ISSUE_ESTIMATE_RULE.md (TC-BGA-202..211).
 * New feature, commit `5e714a5` — no production ticket.
 *
 * Every issue created here still gets a category (via `createIssueCategory`/`createIssue`) even
 * though it's irrelevant to this rule — `check_approved_hour`'s own separate validation requires
 * `issue.category_id` present on ANY time entry for this plugin, a pre-existing constraint
 * confirmed in the Email Alerts/Digest suite's TC-190 fix. Every such category is also given ample
 * approved-hours headroom (see `addApprovedHours` calls below) so the category-level budget check
 * never interferes with what this suite is actually testing (the issue-estimate rule) regardless of
 * the project's current global enforcement mode (Block vs. Warn).
 */

test.describe.configure({ mode: 'serial' }); // shares the project's "Issue estimate" rule setting

test.describe('Functional Cases', () => {
  test('TC-BGA-202 - Block mode refuses a time entry that would exceed the issue\'s estimate', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-202-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 50, 'TC-BGA-202 category headroom');
    await budget.gotoBudgetRules();
    await budget.setIssueEstimateRule('Block');
    await budget.saveRulesButton.click();

    const issueId = await budget.createIssueWithEstimate(`TC-BGA-202 issue`, category, 5);
    const result = await budget.attemptTimeEntry(issueId, 6, 'TC-BGA-202 over estimate');
    expect(result.succeeded).toBe(false);
    expect(result.message).toContain('exceed the estimate of this issue (5h estimated, 0h already logged)');
  });

  test('TC-BGA-203 - Block mode allows logging exactly up to the estimate', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-203-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 50, 'TC-BGA-203 category headroom');
    const issueId = await budget.createIssueWithEstimate(`TC-BGA-203 issue`, category, 5);
    const result = await budget.attemptTimeEntry(issueId, 5, 'TC-BGA-203 exactly at estimate');
    expect(result.succeeded).toBe(true);
  });

  test('TC-BGA-204 - Block mode allows entries within the estimate, blocks the one that exceeds it', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-204-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 50, 'TC-BGA-204 category headroom');
    const issueId = await budget.createIssueWithEstimate(`TC-BGA-204 issue`, category, 10);

    const first = await budget.attemptTimeEntry(issueId, 4, 'TC-BGA-204 step1');
    expect(first.succeeded).toBe(true);
    const second = await budget.attemptTimeEntry(issueId, 5, 'TC-BGA-204 step2');
    expect(second.succeeded).toBe(true); // 9h total, still <= 10

    const third = await budget.attemptTimeEntry(issueId, 2, 'TC-BGA-204 step3');
    expect(third.succeeded).toBe(false); // would total 11h
    expect(third.message).toContain('10h estimated, 9h already logged');
  });

  test('TC-BGA-205 - Block mode never refuses reducing an existing entry\'s hours', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-205-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 50, 'TC-BGA-205 category headroom');

    // Build the over-estimate state with the rule off first (TC-BGA-211's own premise), then switch to Block.
    await budget.gotoBudgetRules();
    await budget.setIssueEstimateRule('Off');
    await budget.saveRulesButton.click();
    const issueId = await budget.createIssueWithEstimate(`TC-BGA-205 issue`, category, 10);
    const created = await budget.attemptTimeEntry(issueId, 12, 'TC-BGA-205 over, rule off');
    expect(created.succeeded).toBe(true);
    const entryId = Number(runRailsScript(`puts TimeEntry.where(issue_id: ${issueId}).order(:id).last.id`).trim());

    await budget.gotoBudgetRules();
    await budget.setIssueEstimateRule('Block');
    await budget.saveRulesButton.click();

    const reduced = await budget.attemptEditTimeEntry(entryId, 3);
    expect(reduced.succeeded).toBe(true); // still over estimate afterward (3h), but a decrease is never blocked
  });

  test('TC-BGA-206 - Block mode does not apply to a parent issue with subtasks', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-206-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 50, 'TC-BGA-206 category headroom');
    await budget.gotoBudgetRules();
    await budget.setIssueEstimateRule('Block');
    await budget.saveRulesButton.click();

    const parentId = await budget.createIssueWithEstimate(`TC-BGA-206 parent`, category, 2);
    runRailsScript(
      `p = Project.find_by(identifier: "${projectIdentifier}"); ` +
      `Issue.create!(project: p, subject: "TC-BGA-206 child", tracker: p.trackers.first, author_id: 1, parent_issue_id: ${parentId}, status: IssueStatus.first)`
    );

    const result = await budget.attemptTimeEntry(parentId, 5, 'TC-BGA-206 over estimate, has subtasks');
    expect(result.succeeded).toBe(true); // leaf-only check: a parent issue is never blocked
  });

  test('TC-BGA-207 - an issue with no estimate (or 0) never triggers the rule', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-207-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 50, 'TC-BGA-207 category headroom');
    await budget.gotoBudgetRules();
    await budget.setIssueEstimateRule('Block');
    await budget.saveRulesButton.click();

    const issueId = await budget.createIssue(`TC-BGA-207 issue (no estimate)`, category);
    const result = await budget.attemptTimeEntry(issueId, 50, 'TC-BGA-207 large entry, no estimate set');
    expect(result.succeeded).toBe(true);
  });

  test('TC-BGA-208 - moving a logged entry to a different issue re-checks against the new issue\'s estimate', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-208-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 50, 'TC-BGA-208 category headroom');
    await budget.gotoBudgetRules();
    await budget.setIssueEstimateRule('Block');
    await budget.saveRulesButton.click();

    const issueA = await budget.createIssueWithEstimate(`TC-BGA-208 issue A`, category, 10);
    const issueB = await budget.createIssueWithEstimate(`TC-BGA-208 issue B`, category, 2);
    const setupResult = runRailsScript(
      `te = TimeEntry.create(project_id: Project.find_by(identifier: "${projectIdentifier}").id, issue_id: ${issueB}, user: User.find(1), hours: 1, activity: TimeEntryActivity.first, spent_on: Date.current, author_id: 1, comments: "TC-BGA-208 issue B existing"); ` +
      `puts te.persisted?; puts te.errors.full_messages.join(" | ")`
    ).trim();
    expect(setupResult.split('\n')[0]).toBe('true'); // sanity: the fixture entry actually saved

    const createdOnA = await budget.attemptTimeEntry(issueA, 3, 'TC-BGA-208 entry on issue A');
    expect(createdOnA.succeeded).toBe(true);
    const entryId = Number(runRailsScript(`puts TimeEntry.where(issue_id: ${issueA}).order(:id).last.id`).trim());

    // Move the entry from issue A to issue B at the model level (same validation path as the controller,
    // and `will_save_change_to_issue_id?` is exactly the condition `check_issue_estimate` keys off).
    const moveResult = runRailsScript(
      `te = TimeEntry.find(${entryId}); ` +
      `ok = te.update(issue_id: ${issueB}); ` +
      `puts ok; puts te.errors.full_messages.join(" | ")`
    ).trim().split('\n');
    expect(moveResult[0]).toBe('false'); // 1h already on B + 3h moved in = 4h > B's 2h estimate
    expect(moveResult.slice(1).join(' ')).toContain('exceed the estimate of this issue (2h estimated, 1h already logged)');
  });

  test('TC-BGA-209 - Warn mode allows the entry but fires a one-time crossing notice', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-209-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 50, 'TC-BGA-209 category headroom');
    await budget.gotoBudgetRules();
    await budget.setIssueEstimateRule('Warn');
    await budget.saveRulesButton.click();

    const issueId = await budget.createIssueWithEstimate(`TC-BGA-209 issue`, category, 5);
    const first = await budget.attemptTimeEntry(issueId, 4, 'TC-BGA-209 step1, under estimate');
    expect(first.succeeded).toBe(true);
    const eventsBefore = runRailsScript(`puts BudgetAndAudit::Event.where(event_type: "estimate_exceeded", issue_id: ${issueId}).count`).trim();
    expect(eventsBefore).toBe('0');

    const second = await budget.attemptTimeEntry(issueId, 2, 'TC-BGA-209 step2, crosses the estimate');
    expect(second.succeeded).toBe(true); // warn mode never blocks
    const event = runRailsScript(
      `e = BudgetAndAudit::Event.where(event_type: "estimate_exceeded", issue_id: ${issueId}).order(:id).last; ` +
      `puts e&.message`
    ).trim();
    expect(event).toBe(`Issue #${issueId} is over its estimate: 6h logged, 5h estimated`);
  });

  test('TC-BGA-210 - Warn mode\'s crossing notice fires only once per crossing', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-210-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 50, 'TC-BGA-210 category headroom');
    await budget.gotoBudgetRules();
    await budget.setIssueEstimateRule('Warn');
    await budget.saveRulesButton.click();

    const issueId = await budget.createIssueWithEstimate(`TC-BGA-210 issue`, category, 5);
    await budget.attemptTimeEntry(issueId, 4, 'TC-BGA-210 step1, under estimate');
    await budget.attemptTimeEntry(issueId, 2, 'TC-BGA-210 step2, crosses the estimate'); // 6h, first crossing
    const countAfterFirstCrossing = runRailsScript(`puts BudgetAndAudit::Event.where(event_type: "estimate_exceeded", issue_id: ${issueId}).count`).trim();
    expect(countAfterFirstCrossing).toBe('1');

    const result = await budget.attemptTimeEntry(issueId, 1, 'TC-BGA-210 step3, still over, no new crossing');
    expect(result.succeeded).toBe(true); // 7h total, already over before this entry
    const countAfterSecondEntry = runRailsScript(`puts BudgetAndAudit::Event.where(event_type: "estimate_exceeded", issue_id: ${issueId}).count`).trim();
    expect(countAfterSecondEntry).toBe('1'); // unchanged — no repeat notice for staying over
  });
});

test.describe('Permission / Scope Cases', () => {
  test('TC-BGA-211 - switching the rule from Off to Block applies only to the next time entry, not retroactively', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-211-cat ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 50, 'TC-BGA-211 category headroom');
    await budget.gotoBudgetRules();
    await budget.setIssueEstimateRule('Off');
    await budget.saveRulesButton.click();

    const issueId = await budget.createIssueWithEstimate(`TC-BGA-211 issue`, category, 5);
    const existing = await budget.attemptTimeEntry(issueId, 8, 'TC-BGA-211 logged while rule is Off');
    expect(existing.succeeded).toBe(true); // 8h over a 5h estimate, allowed because the rule was Off

    await budget.gotoBudgetRules();
    await budget.setIssueEstimateRule('Block');
    await budget.saveRulesButton.click();

    // the already-logged 8h is untouched
    const stillLogged = runRailsScript(`puts BudgetAndAudit::Calculator.hours(TimeEntry.where(issue_id: ${issueId}).sum(:hours))`).trim();
    expect(stillLogged).toBe('8.0');

    const newAttempt = await budget.attemptTimeEntry(issueId, 1, 'TC-BGA-211 attempt after switching to Block');
    expect(newAttempt.succeeded).toBe(false); // freshly re-checked, refused regardless of how the issue got here

    // restore for any later suite
    await budget.gotoBudgetRules();
    await budget.setIssueEstimateRule('Off');
    await budget.saveRulesButton.click();
  });
});
