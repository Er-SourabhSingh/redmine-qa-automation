# Redmineflux Budget and Audit — Security Testing Report — 2026-12-18

> Sourced directly from `npx playwright test BUDGET_AUDIT_SECURITY.spec.ts --project=admin --reporter=line`
> against `automation/tests/BUDGET_AUDIT_SECURITY.spec.ts`. Mandatory testing type per `SENIOR_QA_STANDARDS.md`
> §28. Source read first — `config/routes.rb`, every controller under `app/controllers/`, `init.rb`'s permission
> declarations, `BudgetAndAudit::CsvExport` — to scope which routes/permissions/fields this suite targets; see
> `testcases/BUDGET_AUDIT_SECURITY.md`'s Source Notes for the full rationale. Run twice consecutively clean
> (19/19 Pass both times) after a multi-issue fix-loop (see Notes).

## Test Case Execution

| TC ID | Result |
|-------|--------|
| TC-BGA-151 | Pass |
| TC-BGA-152 | Pass |
| TC-BGA-153 | Pass |
| TC-BGA-154 | Pass |
| TC-BGA-155 | Pass |
| TC-BGA-156 | Pass |
| TC-BGA-157 | Pass |
| TC-BGA-158 | Pass |
| TC-BGA-159 | Pass |
| TC-BGA-160 | Pass |
| TC-BGA-161 | Pass |
| TC-BGA-162 | Pass |
| TC-BGA-163 | Pass |

**Summary:** Total executed — 19 / 19 Pass, 0 Fail, 0 Blocked, 0 Skipped.

## Bugs / Defects Found

None. Every security check covered this cycle — unauthenticated access, endpoint-level authorization for a
no-perm user bypassing the UI, cross-project/cross-tenant data isolation on the MCP API's own hand-written
checks, and script/CSV-formula injection on every user-editable free-text field this plugin exposes — passed
exactly as the source code predicted.

## Notes / Findings

- **Redmine Version:** Redmine 6.0-bookworm (Docker, `localhost:3020`)
- **Environment:** `C:\budget-audit-redmine`, plugin `development`@`2437c94`
- **Test Date:** 2026-12-18

**Fix-loop (test bugs only, no application bugs):**
1. A fresh Playwright `page`/`browser.newPage()` starts at `about:blank` — any page-object method doing a
   relative `fetch()` via `page.evaluate()` fails with `Failed to parse URL` until the page navigates somewhere
   same-origin first. Fixed by adding an explicit `page.goto()` before every such call in this suite.
2. The "No Budget Permissions" seed user cannot manage categories via Settings (that needs a separate core
   Redmine permission it does not have) — fixed by creating the test's categories once as admin in a
   `beforeAll`, then making only the direct-POST attempt itself as the no-perm user.
3. The Category Locks page only ever renders a table row for an **already-locked** category — an unlocked one
   appears solely in the Lock form's own `<select>`. Fixed the "no side effect" assertion from "row exists but
   lacks Unlock" to "row count is zero."
4. The MCP API (`/redmineflux_budget_audit/mcp/...`) **refuses a logged-in browser session's own cookie** — its
   routes force `defaults: { format: :json }`, so Redmine authenticates these routes strictly via REST API key
   or HTTP Basic auth. Confirmed live: a session-cookie-only fetch to any MCP route returns 401 even when fully
   logged in. Fixed by adding a per-role API key (`APPROVEONLY_API_KEY`, fetched via `docker exec ... rails
   runner`) and rewriting `fetchMcpDirect()` to send `X-Redmine-API-Key` instead of relying on the session.
5. `addApprovedHours()` needs the Approved Hours sub-page already loaded (not wherever the previous step last
   navigated to) — the same page-assumption gotcha first documented in the Undo Transfer suite. Fixed by adding
   an explicit `gotoApprovedHours()` before the call in TC-BGA-161.
6. The global Budget Report (`/budget_report`) silently omits any project with **zero `ApprovedHour` records**
   at all (`PortfolioSummary#rows` does `next if list.empty?`) — a brand-new throwaway project never appeared in
   the report until TC-BGA-163 was fixed to seed one approved-hour record via the MCP API first.
7. Two CSV-assertion regexes wrongly assumed Ruby's CSV writer always wraps an escaped value in quotes — it only
   quotes a field that itself needs quoting (comma/quote/newline inside it); fixed both TC-BGA-162/163 regexes
   to match the unquoted leading apostrophe directly.

**Confirmed working (not previously verified live for this plugin):**
- Every project-scoped Budget page (Dashboard, Approved Hours, Rules, Locks, Import, Audit Log) redirects an
  unauthenticated request to `/login`, with no budget data in the response body.
- The MCP API refuses every action without a valid API key, including `status` (which itself exposes no budget
  figures but still requires login per its own `before_action`).
- A no-perm user's direct POST to lock a category, create an approved hour, or transfer hours is refused with
  403/401 at the endpoint itself, independent of the UI hiding the controls — and has zero side effect.
- The MCP API's own cross-project checks (pre-existing dev fixes `BUG-BA-003`/permission-scoped `show`/
  admin-only cross-project `index`) all hold exactly as documented in the controller's own comments.
- A `<script>`-bearing category name or comment renders as literal escaped text (`&lt;script&gt;`) on every
  surface checked (Dashboard, Approved Hours picker, History, Audit Log) — never executes.
- A formula-leading category/project name (`=1+1`, `=2+2`) is CSV-escaped with a leading apostrophe on both the
  per-project Dashboard export and the global cross-project Budget Report export, confirming
  `BudgetAndAudit::CsvExport.safe` is applied consistently across both code paths.
