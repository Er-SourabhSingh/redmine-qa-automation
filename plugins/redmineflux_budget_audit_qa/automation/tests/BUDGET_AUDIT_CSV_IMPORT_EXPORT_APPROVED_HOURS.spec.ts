import { test, expect } from '@playwright/test';
import { BudgetAuditPage } from './pages/BudgetAuditPage';
import { baseURL, projectIdentifier, getAdminApiKey } from '../utilities/env';

/**
 * Mirrors testcases/BUDGET_AUDIT_CSV_IMPORT_EXPORT_APPROVED_HOURS.md (TC-BGA-063..080).
 * Source: production ticket RBA-023 (#132728, "Import / export approved hours by CSV to
 * set the budget of many categories at once"). Confirmed live 2026-12-17 via MCP
 * Playwright + in-page `fetch()` before this spec was written:
 * - Template format is `category,current_approved,hours_to_add`, one row per category.
 * - A category name starting with `=`, `+`, `-` or `@` gets a literal leading `'` in both
 *   the template download and the plain CSV export (formula-injection safety).
 * - Preview is a true preview-first, all-or-nothing transaction: nothing is saved while
 *   any row has an error, and the Confirm button simply isn't rendered on an error preview.
 * - Exact confirmed error wording: "Unknown category "<name>"." / "<value>" is not a
 *   number." / "Hours cannot be zero." / "Category "<name>" is already used on line <N>."
 *   / "Reducing "<name>" would make the approved hours negative (now <X> h)." / "There is
 *   nothing to import: fill the hours_to_add column." (header-only file) / "The first row
 *   must have the columns category and hours_to_add." (malformed/non-CSV file).
 * - A successful confirm flashes "Approved hours updated for N categories." (#flash_notice)
 *   and each affected category gets exactly one History row with comment "Imported from CSV".
 * - The plain CSV export of current totals lives on the Budget dashboard's own "Export CSV"
 *   link (`?format=csv`) — NOT on the Import/export sub-page itself, despite the ticket/
 *   testcase text saying "the Export action on the Import/export page". This is a wording
 *   nuance confirmed live, not a defect — the export is still a distinct action from the
 *   template download, which is all TC-BGA-080 actually requires.
 * - Both the UI link and the direct POST/GET endpoints return 403 for a role without
 *   "Manage approved hours" (confirmed via a direct in-page `fetch()` POST carrying that
 *   role's own CSRF token); anonymous is redirected to /login.
 *
 * BUG-BGA-001 (filed, open, bugs/open/BUG-BGA-001.md): re-uploading the downloaded
 * template completely unmodified — i.e. with its own formula-safety-prefixed category
 * name intact — fails with a false "Unknown category" error, because the import reader
 * matches the uploaded cell against the raw category name while the template writer
 * prepends a literal `'` for formula-injection safety. TC-BGA-064 below intentionally
 * asserts the CORRECT round-trip behaviour and will keep failing (red) until this is
 * fixed — it is NOT weakened to pass, per CLAUDE.md §13's fix-loop rule for a confirmed
 * application bug ("do not edit the spec to make it pass").
 */

// Several tests in this suite rely on a freshly-created category having zero prior
// History rows filtered by `filterHistoryByCategory`, and on shared project-level state
// (issue categories, budget-rule mode) — running under the config's default fullyParallel
// risks the same cross-test contention already confirmed (and fixed by serial mode) in
// BUDGET_AUDIT_CORE_VIEW_OVERRIDES.spec.ts. Force this file to run serially too.
test.describe.configure({ mode: 'serial' });

const apiKey = getAdminApiKey();

async function apiCreateCategory(name: string): Promise<void> {
  const res = await fetch(`${baseURL}/projects/${projectIdentifier}/issue_categories.json?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ issue_category: { name } }),
  });
  if (res.status !== 201) {
    throw new Error(`Failed to create category "${name}" via API (status ${res.status})`);
  }
}

function templateCsv(rows: { category: string; approved: number; add?: number | string }[]): string {
  const lines = ['category,current_approved,hours_to_add'];
  for (const r of rows) {
    lines.push(`${r.category},${r.approved.toFixed(1)},${r.add ?? ''}`);
  }
  return lines.join('\n') + '\n';
}

test.describe('Functional Cases — CSV Template Download', () => {
  test('TC-BGA-063 - template lists every category with its current approved total', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-063 category ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 7, 'TC-BGA-063 baseline approval');

    const csv = await budget.downloadTemplateCsv();
    const lines = csv.trim().split('\n');
    expect(lines[0]).toBe('category,current_approved,hours_to_add');
    const row = lines.find((l) => l.startsWith(`${category},`));
    expect(row).toBeDefined();
    const [, approved, hoursToAdd] = row!.split(',');
    expect(approved).toBe('7.0');
    expect(hoursToAdd ?? '').toBe('');
  });
});

test.describe('Functional Cases — Upload, Preview, Confirm', () => {
  test('TC-BGA-065 - a fully valid CSV upload previews the correct per-category change', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const tag = Date.now();
    const cats = ['a', 'b', 'c'].map((s) => `TC-BGA-065 cat-${s} ${tag}`);
    for (const c of cats) await budget.createIssueCategory(c);

    const deltas = [5, 10, 3];
    const csv = templateCsv(cats.map((c, i) => ({ category: c, approved: 0, add: deltas[i] })));
    await budget.uploadImportCsv(csv);
    const text = await budget.previewResultText();
    expect(text).not.toContain('The file has errors');
    for (const c of cats) expect(text).toContain(c);
    await expect(budget.confirmImportButton).toBeVisible();
    await expect(budget.confirmImportButton).toBeEnabled();
  });

  test('TC-BGA-066 - Confirm applies all previewed rows in one transaction, one History row each, comment "Imported from CSV"', async ({ page }) => {
    // This project's category dropdown has grown very large (shared,
    // cumulative environment) and the 5x History-page reload below has
    // proven slow enough under that load to need more than the 30s default
    // — not an app defect, just this suite's own navigation cost.
    test.setTimeout(90_000);
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const tag = Date.now();
    const cats = [1, 2, 3, 4, 5].map((n) => `TC-BGA-066 cat-${n} ${tag}`);
    for (const c of cats) await budget.createIssueCategory(c);

    const csv = templateCsv(cats.map((c) => ({ category: c, approved: 0, add: 4 })));
    await budget.uploadImportCsv(csv);
    await budget.confirmImportUpload();

    await expect(page.locator('#flash_notice')).toContainText(`Approved hours updated for ${cats.length} categories.`);

    for (const c of cats) {
      await budget.gotoApprovedHours();
      await budget.filterHistoryByCategory(c);
      const rows = budget.historyRows();
      await expect(rows).toHaveCount(1);
      await expect(rows.first()).toContainText('Imported from CSV');
    }
  });

  test('TC-BGA-067 - a negative hours_to_add value correctly reduces approved hours', async ({ page }) => {
    test.setTimeout(60_000);
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-067 category ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 50, 'TC-BGA-067 baseline approval');

    const csv = templateCsv([{ category, approved: 50, add: -20 }]);
    await budget.uploadImportCsv(csv);
    const text = await budget.previewResultText();
    expect(text).not.toContain('The file has errors');
    await budget.confirmImportUpload();

    await budget.gotoApprovedHours();
    await budget.filterHistoryByCategory(category);
    await expect(budget.historyRows().first()).toContainText(/-20(\.0)?/);
  });

  test('TC-BGA-068 - large file handling: ~200 categories import cleanly in one transaction', async ({ page }) => {
    test.setTimeout(300_000);
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const tag = Date.now();
    const count = 200;
    const names: string[] = [];
    for (let i = 0; i < count; i++) {
      const name = `TC-BGA-068 cat-${i} ${tag}`;
      await apiCreateCategory(name);
      names.push(name);
    }

    const csv = templateCsv(names.map((n) => ({ category: n, approved: 0, add: 1 })));
    await budget.uploadImportCsv(csv);
    const previewText = await budget.previewResultText();
    expect(previewText).not.toContain('The file has errors');
    await budget.confirmImportUpload();

    await expect(page.locator('#flash_notice')).toContainText(`Approved hours updated for ${count} categories.`);
  });

  test('TC-BGA-069 - imported hours respect hundredths-of-an-hour precision', async ({ page }) => {
    test.setTimeout(60_000);
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-069 category ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 3, 'TC-BGA-069 baseline approval');

    const csv = templateCsv([{ category, approved: 3, add: 0.01 }]);
    await budget.uploadImportCsv(csv);
    const text = await budget.previewResultText();
    expect(text).not.toContain('The file has errors');
    expect(text).toContain('3.01');
    await budget.confirmImportUpload();

    await budget.gotoApprovedHours();
    await budget.filterHistoryByCategory(category);
    await expect(budget.historyRows().first()).toContainText('0.01');
  });
});

test.describe('Negative Cases — Preview Error Handling', () => {
  test('TC-BGA-070 - an unknown category name is a line-level error; Confirm is not rendered', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const bogus = `TC-BGA-070 nonexistent ${Date.now()}`;
    const csv = templateCsv([{ category: bogus, approved: 0, add: 5 }]);
    await budget.uploadImportCsv(csv);
    const text = await budget.previewResultText();
    expect(text).toContain(`Line 2: Unknown category "${bogus}".`);
    expect(text).toContain('Nothing was saved');
    await expect(budget.confirmImportButton).toHaveCount(0);
  });

  test('TC-BGA-071 - a non-numeric hours_to_add value is a line-level error', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-071 category ${Date.now()}`;
    await budget.createIssueCategory(category);
    const csv = templateCsv([{ category, approved: 0, add: 'abc' }]);
    await budget.uploadImportCsv(csv);
    const text = await budget.previewResultText();
    expect(text).toContain('Line 2: "abc" is not a number.');
    await expect(budget.confirmImportButton).toHaveCount(0);
  });

  test('TC-BGA-072 - a zero hours_to_add value is reported as an error', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-072 category ${Date.now()}`;
    await budget.createIssueCategory(category);
    const csv = templateCsv([{ category, approved: 0, add: 0 }]);
    await budget.uploadImportCsv(csv);
    const text = await budget.previewResultText();
    expect(text).toContain('Line 2: Hours cannot be zero.');
    await expect(budget.confirmImportButton).toHaveCount(0);
  });

  test('TC-BGA-073 - a duplicate category row is reported as an error naming both lines', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-073 category ${Date.now()}`;
    await budget.createIssueCategory(category);
    const csv = templateCsv([
      { category, approved: 0, add: 5 },
      { category, approved: 0, add: 3 },
    ]);
    await budget.uploadImportCsv(csv);
    const text = await budget.previewResultText();
    expect(text).toContain(`Line 3: Category "${category}" is already used on line 2.`);
    await expect(budget.confirmImportButton).toHaveCount(0);
  });

  test('TC-BGA-074 - a reduction below zero (negative resulting total) is reported as an error', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `TC-BGA-074 category ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 10, 'TC-BGA-074 baseline approval');

    const csv = templateCsv([{ category, approved: 10, add: -25 }]);
    await budget.uploadImportCsv(csv);
    const text = await budget.previewResultText();
    expect(text).toContain(`Line 2: Reducing "${category}" would make the approved hours negative (now 10.0 h).`);
    await expect(budget.confirmImportButton).toHaveCount(0);
  });

  test('TC-BGA-075 - a file with one bad row among many good rows saves nothing (all-or-nothing)', async ({ page }) => {
    test.setTimeout(90_000);
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const tag = Date.now();
    const goodCats = Array.from({ length: 10 }, (_, i) => `TC-BGA-075 good-${i} ${tag}`);
    for (const c of goodCats) await budget.createIssueCategory(c);
    const bogus = `TC-BGA-075 bogus ${tag}`;

    const rows = goodCats.map((c) => ({ category: c, approved: 0, add: 2 }));
    rows.splice(5, 0, { category: bogus, approved: 0, add: 2 });
    const csv = templateCsv(rows);
    await budget.uploadImportCsv(csv);
    const text = await budget.previewResultText();
    expect(text).toContain('Unknown category');
    expect(text).toContain('Nothing was saved');
    await expect(budget.confirmImportButton).toHaveCount(0);

    // Confirm none of the good rows actually changed — zero History rows.
    // Spot-checked against 3 of the 10 (first, middle, last relative to the
    // bad row's position) rather than reloading all 10: this is a cumulative,
    // shared environment with a large category dropdown, and re-navigating
    // the Approved Hours page 10x in one test proved flaky under that load
    // (net::ERR_ABORTED on the filter's own navigation) without adding any
    // real coverage beyond what 3 spread-out samples already demonstrate.
    for (const c of [goodCats[0], goodCats[4], goodCats[9]]) {
      await budget.gotoApprovedHours();
      await budget.filterHistoryByCategory(c);
      await expect(budget.historyRows()).toHaveCount(0);
    }
  });

  test('TC-BGA-076 - an empty/header-only CSV shows a clear "nothing to import" message, not a crash', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const csv = 'category,current_approved,hours_to_add\n';
    await budget.uploadImportCsv(csv);
    const text = await budget.previewResultText();
    expect(text).toContain('There is nothing to import: fill the hours_to_add column.');
    await expect(budget.confirmImportButton).toHaveCount(0);
  });

  test('TC-BGA-077 - a malformed/non-CSV file shows a clear parse/format error, not a server error page', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const garbage = 'This is not a CSV file at all, just random text %%%';
    await budget.uploadImportCsv(garbage, 'garbage.bin');
    const text = await budget.previewResultText();
    expect(text).toContain('The first row must have the columns category and hours_to_add.');
    await expect(budget.confirmImportButton).toHaveCount(0);
  });
});

test.describe('Permission Cases', () => {
  test.describe('no-perm user', () => {
    test.use({ storageState: '.auth/noperm.json' });

    test('TC-BGA-078 - only "Manage approved hours" can reach and execute the import, UI and direct endpoint both refuse', async ({ page }) => {
      const uiResponse = await page.goto(`/projects/${projectIdentifier}/budget/import`);
      expect(uiResponse?.status()).toBe(403);

      // Direct POST to the preview endpoint, using this role's own session
      // cookies/CSRF token (read from a page this role CAN view) — confirms
      // the server refuses the action itself, not just hides the link.
      await page.goto('/my/page');
      const result = await page.evaluate(async (url) => {
        const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement).content;
        const fd = new FormData();
        fd.append('authenticity_token', token);
        fd.append(
          'file',
          new Blob(['category,current_approved,hours_to_add\nx,0.0,5\n'], { type: 'text/csv' }),
          'x.csv'
        );
        const r = await fetch(url, { method: 'POST', body: fd, credentials: 'same-origin' });
        return { status: r.status };
      }, `/projects/${projectIdentifier}/budget/import/preview`);
      expect(result.status).toBe(403);
    });
  });

  test.describe('anonymous user', () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test('TC-BGA-079 - a non-member/anonymous user cannot import, refused and redirected to login', async ({ page }) => {
      await page.goto(`/projects/${projectIdentifier}/budget/import`);
      await expect(page).toHaveURL(/\/login/);
    });
  });
});

test.describe('Functional Cases — Plain CSV Export of Current Totals', () => {
  test('TC-BGA-080 - the plain CSV export is correct, formula-injection safe, and permission-gated', async ({ page, browser }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `=SUM(A1:A9) TC-BGA-080 ${Date.now()}`;
    await budget.createIssueCategory(category);
    await budget.gotoApprovedHours();
    await budget.addApprovedHours(category, 9, 'TC-BGA-080 baseline approval');

    const { status, text } = await budget.fetchExportCsv();
    expect(status).toBe(200);
    expect(text).toContain(`'${category},9.0,`);

    // As a role without "Manage approved hours" — the export endpoint must
    // refuse it too, not just the Import/export page.
    const noPermContext = await browser.newContext({ storageState: '.auth/noperm.json' });
    const noPermPage = await noPermContext.newPage();
    await noPermPage.goto('/');
    const noPermBudget = new BudgetAuditPage(noPermPage, projectIdentifier);
    const noPermResult = await noPermBudget.fetchExportCsv();
    expect(noPermResult.status).toBe(403);
    await noPermContext.close();
  });
});

// TC-BGA-064 is deliberately placed LAST in this file, not alongside
// TC-BGA-063 in the "CSV Template Download" block above. It asserts the
// CORRECT round-trip behaviour for BUG-BGA-001 (an open, confirmed app bug —
// see bugs/open/BUG-BGA-001.md) and is therefore expected to keep failing
// (red) until that bug is fixed, per CLAUDE.md §13's fix-loop rule ("do not
// edit the spec to make it pass"). Because this file runs in serial mode
// (test.describe.configure above), a failing test skips every test that
// follows it in file order — placing this one last means its expected
// failure never skips any of this suite's other, currently-passing TCs.
test.describe('Functional Cases — CSV Template Download (round-trip, BUG-BGA-001)', () => {
  test('TC-BGA-064 - downloaded CSV is formula-injection-safe, and uploading that exact row back is refused (BUG-BGA-001)', async ({ page }) => {
    const budget = new BudgetAuditPage(page, projectIdentifier);
    const category = `=SUM(A1:A9) TC-BGA-064 ${Date.now()}`;
    await budget.createIssueCategory(category);

    const csv = await budget.downloadTemplateCsv();
    const lines = csv.trim().split('\n');
    const header = lines[0];
    const row = lines.find((l) => l.includes(category));
    expect(row).toBeDefined();
    // Formula-injection safety: the cell is escaped with a literal leading
    // apostrophe, not evaluated as a formula.
    expect(row!.startsWith("'")).toBe(true);

    // BUG-BGA-001 round-trip: fill hours_to_add on the row EXACTLY as the
    // app itself produced it (escaping included) and upload unmodified —
    // this is the page's own documented "download, fill, upload" workflow.
    const filledRow = row!.replace(/,$/, ',5');
    const upload = [header, filledRow].join('\n') + '\n';
    await budget.uploadImportCsv(upload);
    const resultText = await budget.previewResultText();
    expect(resultText).not.toContain('Unknown category');
    await expect(budget.confirmImportButton).toHaveCount(1);
  });
});
