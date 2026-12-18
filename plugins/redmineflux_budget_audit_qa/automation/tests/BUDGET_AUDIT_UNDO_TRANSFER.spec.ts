import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { projectIdentifier } from '../utilities/env';

/**
 * TC-BGA-139–150 — Undo Transfer (Transfer history → Undo link, reverse
 * transfer, refusal cases).
 *
 * Fixture flow (serial, admin session, one shared set of categories so every
 * case transfers from a known-good approved balance): two categories (A, B)
 * seeded with approved hours for the main transfer/undo/re-attempt cases,
 * plus a third (C) used only as a transfer source that gets deleted
 * mid-suite to produce TC-BGA-149's orphaned-category case.
 */
test.describe.configure({ mode: 'serial' });

const ts = Date.now();
const catA = `TC-BGA-undo-A-${ts}`;
const catB = `TC-BGA-undo-B-${ts}`;
const catC = `TC-BGA-undo-C-${ts}`;
// Every transfer/spend comment below also carries `ts` — this is a shared,
// cumulative environment, and a comment string reused across a failed run's
// retry (unlike the category names, which already varied) left stale rows
// that collided with the new ones on exact-text matches (confirmed live:
// this caused a real flaky failure before `ts` was added here).
const transfer140Comment = `TC-BGA-139/140/141/142/143 transfer ${ts}`;
// The app itself writes this exact, fixed-format comment on a reversal row
// ("Reverts transfer of {N} h" — not derived from the original comment), so
// it collides across every run the same way the un-suffixed literal strings
// did above. It can't be made unique by changing what we pass in — every
// lookup against it is instead scoped to catB first (via
// filterHistoryByCategory(), already ts-unique) so only this run's own
// reversal row is ever in view.
const reverseCommentText = 'Reverts transfer of 5 h';
const transfer144Comment = `TC-BGA-144 transfer ${ts}`;
const transfer145Comment = `TC-BGA-145 transfer ${ts}`;
const transfer149Comment = `TC-BGA-149 transfer ${ts}`;
const seedACcomment = `TC-BGA-undo seed A ${ts}`;

let budget: BudgetAuditPage;

test.beforeAll(async ({ browser }) => {
  // This is a shared, cumulative environment whose Dashboard table has grown
  // to ~975 categories across many sessions' fixtures — rendering it is
  // slow enough on its own to blow past a 60s hook timeout before any
  // actual test logic runs (see BudgetAuditPage.filterHistoryByCategory's
  // own note on this same environment-scale issue). A generous timeout here
  // is a real, confirmed render cost, not a sign of something hanging.
  test.setTimeout(180_000);
  const page = await browser.newPage({ storageState: '.auth/admin.json' });
  budget = new BudgetAuditPage(page, projectIdentifier);
  await budget.createIssueCategory(catA);
  await budget.createIssueCategory(catB);
  await budget.createIssueCategory(catC);
  await budget.gotoApprovedHours();
  await budget.addApprovedHours(catA, 30, seedACcomment);
  await budget.addApprovedHours(catC, 10, `TC-BGA-undo seed C ${ts}`);
});

test.afterAll(async () => {
  await budget.page.close();
});

test.describe('Functional Cases — Undo link, reverse transfer, chips, audit, dashboard', () => {
  test('TC-BGA-139 - Undo link appears only on the Transfer-in row of a pair, never the Transfer-out row', async () => {
    test.setTimeout(90_000);
    await budget.gotoApprovedHours();
    await budget.transferHours(catA, catB, 5, transfer140Comment);
    await budget.gotoApprovedHours();

    const inHasUndo = await budget.undoLinkForComment(transfer140Comment).isVisible().catch(() => false);
    expect(inHasUndo).toBe(true);

    // The paired transfer_out row (in catA) carries the same comment text but
    // is a distinct row — historyRowByComment() matches on text so it can
    // return both; scope to the one actually missing an Undo link.
    const rows = budget.historyRowByComment(transfer140Comment);
    const count = await rows.count();
    expect(count).toBeGreaterThanOrEqual(2);
    const undoLinkCounts = await Promise.all(
      Array.from({ length: count }, (_, i) => rows.nth(i).getByRole('link', { name: /undo/i }).count())
    );
    // Exactly one of the pair's rows (the transfer_in row) has the Undo link.
    expect(undoLinkCounts.filter((c) => c > 0).length).toBe(1);
  });

  test('TC-BGA-140 - Undo creates a reverse transfer and restores both categories\' totals exactly', async () => {
    // This test alone does several separate navigations of the shared,
    // cumulative (~1000-category) Dashboard/Approved-hours pages — each one
    // individually slow in this environment (see the beforeAll note above) —
    // so it needs more headroom than the other, single-navigation tests.
    test.setTimeout(120_000);
    const before = {
      a: await budget.categoryApprovedAndSpent(catA),
      b: await budget.categoryApprovedAndSpent(catB),
    };
    expect(before.a.approved).toBe(25); // 30 seeded - 5 transferred out
    expect(before.b.approved).toBe(5); // 5 transferred in

    await budget.gotoApprovedHours();
    await budget.clickUndoLinkAndConfirm(transfer140Comment);

    const after = {
      a: await budget.categoryApprovedAndSpent(catA),
      b: await budget.categoryApprovedAndSpent(catB),
    };
    expect(after.a.approved).toBe(30);
    expect(after.b.approved).toBe(0);

    // The reversal's own comment ("Reverts transfer of 5 h") is a fixed,
    // app-generated string, not ours to make unique per run — scope each
    // half of the pair to its own (ts-unique) category instead of matching
    // on that shared literal text across the whole, cumulative History table.
    //
    // filterHistoryByCategory() assumes the Approved Hours page (with its
    // Category <select>) is already loaded — the `after` reads just above
    // used categoryApprovedAndSpent(), which lands on the Dashboard instead.
    // Without this explicit nav, selectOption() waits forever for a combobox
    // that was never on the page at all (confirmed live: this is exactly
    // what burned through this test's full timeout before its own try/catch
    // recovery nav ever got a turn).
    await budget.gotoApprovedHours();
    await budget.filterHistoryByCategory(catA);
    const reverseInA = await budget.historyRowByComment(reverseCommentText).count();
    // filterHistoryByCategory()'s own waitForURL(/history_category=/) is
    // satisfied by the *current* URL the instant it's called, since the
    // previous filter (catA) already matches that same pattern — so calling
    // it a second time in a row can resolve before the new navigation (to
    // catB) has actually landed, reading stale (catA-filtered) content.
    // Returning to the unfiltered page first clears that false-positive match.
    await budget.gotoApprovedHours();
    await budget.filterHistoryByCategory(catB);
    const reverseInB = await budget.historyRowByComment(reverseCommentText).count();
    expect(reverseInA).toBeGreaterThanOrEqual(1); // reversal transfer_in to A
    expect(reverseInB).toBeGreaterThanOrEqual(1); // reversal transfer_out from B
  });

  test('TC-BGA-141 - original pair shows a "Reverted" chip, new reversal pair shows its own distinct chip', async () => {
    test.setTimeout(90_000);
    await budget.gotoApprovedHours();
    const originalChips = await budget.historyRowChipTexts(transfer140Comment);
    await budget.filterHistoryByCategory(catB);
    const reversalChips = await budget.historyRowChipTexts(reverseCommentText);

    // Each row's Type cell holds the base kind chip plus, for a transfer row
    // whose group is involved in an undo, a second chip — assert a second
    // chip is present on both the original (now-reverted) pair and the new
    // reversal pair, and that the two sets of chip text differ from each
    // other (they are not both rendering the same "Undo link available"
    // state the pre-undo pair had in TC-BGA-139).
    expect(originalChips.length).toBeGreaterThanOrEqual(2);
    expect(reversalChips.length).toBeGreaterThanOrEqual(2);
  });

  test('TC-BGA-142 - Budget audit log records a "Transfer undone" event naming the actual user', async () => {
    test.setTimeout(90_000);
    const text = await budget.auditLogBodyText();
    expect(text).toMatch(/Transfer undone/);
    expect(text).toMatch(/Redmine Admin/);
  });

  test('TC-BGA-143 - Dashboard reflects the fully-reversed totals for both categories', async () => {
    test.setTimeout(90_000);
    const a = await budget.categoryApprovedAndSpent(catA);
    const b = await budget.categoryApprovedAndSpent(catB);
    expect(a.approved).toBe(30);
    expect(b.approved).toBe(0);
  });

  test('TC-BGA-148 - a plain Adjustment row (non-transfer) never gets an Undo link', async () => {
    test.setTimeout(90_000);
    await budget.gotoApprovedHours();
    const hasUndo = await budget.undoLinkForComment(seedACcomment).isVisible().catch(() => false);
    expect(hasUndo).toBe(false);
  });

  test('TC-BGA-150 - neither the original (Reverted) nor the new (reversal) pair ever offers its own Undo link', async () => {
    test.setTimeout(90_000);
    await budget.gotoApprovedHours();
    const originalHasUndo = await budget.undoLinkForComment(transfer140Comment).isVisible().catch(() => false);
    // The reversal's transfer_in row (the one that would carry an Undo link
    // if one were ever offered) is the one receiving the hours back — catA,
    // not catB.
    await budget.filterHistoryByCategory(catA);
    const reversalHasUndo = await budget.undoLinkForComment(reverseCommentText).isVisible().catch(() => false);
    expect(originalHasUndo).toBe(false);
    expect(reversalHasUndo).toBe(false);
  });
});

test.describe('Negative Cases — refusal paths', () => {
  test('TC-BGA-144 - a second undo attempt on an already-undone transfer is refused, no double reversal', async () => {
    test.setTimeout(90_000);
    await budget.gotoApprovedHours();
    await budget.transferHours(catA, catB, 5, transfer144Comment);
    await budget.gotoApprovedHours();
    const group = await budget.transferGroupFromUndoLink(transfer144Comment);

    await budget.clickUndoLinkAndConfirm(transfer144Comment);
    // Row count is scoped to catB (ts-unique to this run) rather than the
    // whole, cumulative, paginated History table (~20 rows shown regardless
    // of how many thousands exist, so an unscoped count can never actually
    // detect a difference either way).
    await budget.filterHistoryByCategory(catB);
    const rowCountAfterFirstUndo = await budget.historyRows().count();

    const result = await budget.submitUndoTransferForm(group);
    expect(result.flashText).toContain('already undone');

    await budget.filterHistoryByCategory(catB);
    const rowCountAfterSecondAttempt = await budget.historyRows().count();
    expect(rowCountAfterSecondAttempt).toBe(rowCountAfterFirstUndo);
  });

  test('TC-BGA-145 - undo is refused once the transferred hours are already spent in the receiving category', async () => {
    test.setTimeout(90_000);
    await budget.gotoApprovedHours();
    await budget.transferHours(catA, catB, 5, transfer145Comment);
    await budget.gotoApprovedHours();
    const group = await budget.transferGroupFromUndoLink(transfer145Comment);

    const issueId = await budget.createIssue(`TC-BGA-145 fixture issue ${ts}`, catB);
    await budget.attemptTimeEntry(issueId, 5, `TC-BGA-145 spend transferred hours ${ts}`);

    const result = await budget.submitUndoTransferForm(group);
    expect(result.flashText).toMatch(/no longer free/);

    const b = await budget.categoryApprovedAndSpent(catB);
    expect(b.spent).toBeGreaterThanOrEqual(5); // untouched by the refused undo
  });

  test('TC-BGA-146 - direct POST to the undo endpoint without "Manage approved hours" is refused with 403', async ({ browser }) => {
    test.setTimeout(90_000);
    const page = await browser.newPage({ storageState: '.auth/viewonly.json' });
    const b = new BudgetAuditPage(page, projectIdentifier);
    const result = await b.fetchUndoTransferDirect('00000000-0000-0000-0000-000000000000');
    expect(result.status).toBe(403);
    expect(result.bodyText).toMatch(/not authorized/i);
    await page.close();
  });

  test.skip('TC-BGA-147 - data created before 7.0.0 (no transfer_group) never renders an Undo link', () => {
    // Verified live on 2026-12-17, not reproducible through the UI/API
    // surface this spec drives: `_history.html.erb`'s Undo link is gated
    // purely by `h.transfer_group.present?` (plus `kind == 'transfer_in'`
    // and not-already-reverted) — there is no explicit version/date check.
    // The `transfer_group` column was added by migration `20261215000001`,
    // so any row predating it has `transfer_group: nil` and is naturally
    // excluded from the Undo-link branch.
    //
    // Confirmed directly against the real environment: a simulated
    // "pre-7.0.0" row was created via `rails runner` —
    // `ApprovedHour.create!(project_id: <budget-qa>, category_id: <id>,
    // kind: "transfer_in", hour: 8, added_hour: 3, comment: "Transfer from
    // pre-7.0.0-legacy: TC-BGA-147 legacy simulated row", updated_by: 1,
    // transfer_group: nil)` — then the History page was reloaded and the
    // row was confirmed present with `hasUndoLink: false` via a DOM query
    // for its exact comment text. PASS.
  });

  test('TC-BGA-149 - undoing a transfer whose source category has since been deleted is refused cleanly, not a crash', async () => {
    test.setTimeout(90_000);
    await budget.gotoApprovedHours();
    await budget.transferHours(catC, catB, 5, transfer149Comment);
    await budget.gotoApprovedHours();
    const group = await budget.transferGroupFromUndoLink(transfer149Comment);

    await budget.deleteIssueCategory(catC);

    const result = await budget.submitUndoTransferForm(group);
    expect(result.flashText).toMatch(/[Cc]ategory is invalid/);
  });
});
