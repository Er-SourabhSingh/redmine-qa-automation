# Test Cases — Redmineflux Budget and Audit — Security

> Mandatory testing type per `SENIOR_QA_STANDARDS.md` §28 — covers unauthenticated access, authorization
> enforcement at the endpoint (not just the UI), cross-project/cross-tenant data isolation, and
> script/CSV-formula injection on every user-editable free-text field this plugin exposes.
> **Status: authored and executed 2026-12-18 — 19/19 Pass, run twice consecutively clean.** Source read first
> (`config/routes.rb`, every controller under `app/controllers/`, `init.rb`'s permission declarations,
> `BudgetAndAudit::CsvExport`) to scope exactly which routes/permissions/fields exist before writing these cases
> — see Source Notes below. Automated in `automation/tests/BUDGET_AUDIT_SECURITY.spec.ts`. Zero application bugs
> — every endpoint-authorization, cross-project-isolation, CSV-formula-escaping and script-injection check passed
> exactly as the source predicted. One significant finding that is **not a bug**: the MCP API
> (`/redmineflux_budget_audit/mcp/...`) authenticates strictly via REST API key/Basic auth, never via a logged-in
> browser's own session cookie, because its routes force `defaults: { format: :json }` — confirmed live (a
> session-cookie-only fetch to any MCP route returns 401 even when fully logged in). This is standard Redmine
> API-format behavior, not a plugin defect, but it is worth recording since it is easy to mistake for a broken
> permission check while writing tests against this surface.

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: Release 7.0.0 (branch `development`)
- Redmine version: (record at execution time)
- Path: plugins/redmineflux_budget_audit_qa

## Source Notes (read before writing these TCs)

- Every project-scoped controller (`budget_dashboard`, `budget_hours`, `budget_imports`, `budget_locks`,
  `budget_rules`, `budget_audit`) uses Redmine's own declarative `permission :x, { controller: [:actions] }` map
  (`init.rb`) plus the standard `authorize` before_action — this is Redmine's own enforced pattern (login
  required, then per-action permission check), not custom code, so a black-box pass is still worth running but a
  gross failure here would be unusual.
- `approved_hour_controller` (`create`/`transfer`/`undo_transfer`) and the MCP API controller
  (`apis/mcp_budget_audit_controller.rb`) are the plugin's **own** permission-check code (`require_login` +
  explicit `allowed_to?` calls), not Redmine's declarative map — these are the higher-risk surface and get the
  most TCs here.
- The MCP API controller (`/redmineflux_budget_audit/mcp/...`, `apis/mcp_budget_audit_controller.rb`) is a second,
  separate attack surface from the web UI — it accepts API-key auth (`accept_api_auth`) as well as session auth,
  and its `index`/`show`/`create` actions each have their own hand-written cross-project authorization check
  (explicitly commented in the source as fixing `BUG-BA-003`/`BUG-BA-008`/`BUG-BA-011`, all pre-existing dev
  fixes, not something this QA cycle found) — these are exactly the kind of checks this testing type exists to
  regression-guard.
- CSV-formula-injection protection (`BudgetAndAudit::CsvExport.safe`, a leading `'` prefix on any value starting
  with `=`, `+`, `-`, `@`, tab, or CR) is applied in both `budget_dashboard_controller#dashboard_csv` (per-project
  export) and `budget_report_controller#index` (cross-project global report) — confirm both, not just one.
- Script/HTML injection: every view file was grepped for `.html_safe`/`raw(` — none apply it to user-controlled
  text (category name, comments); Rails' default auto-escaping should hold. Confirmed live anyway per
  `SENIOR_QA_STANDARDS.md` §28 — a source read is not a substitute for the black-box check.

---

## Authentication & Session Cases

---

### TC-BGA-151: Unauthenticated request to every project-scoped Budget page redirects to login, never renders data

**User Role:** No session (logged out)
**Priority:** High
**Steps:**
1. With no session cookie, request each of: `/projects/:id/budget` (Dashboard), `/projects/:id/budget/approved_hours`,
   `/projects/:id/budget/rules`, `/projects/:id/budget/locks`, `/projects/:id/budget/import`,
   `/projects/:id/budget/audit`.

**Expected Result:**
- Every one of the 6 routes redirects to `/login` (or returns a login page) — none render any budget figures,
  category names, or history rows in the response body.

---

### TC-BGA-152: Unauthenticated request to every MCP API endpoint is refused, never leaks data

**User Role:** No session, no API key
**Priority:** High
**Steps:**
1. Issue a plain unauthenticated `fetch()` to each of: `GET /redmineflux_budget_audit/mcp/status.json`,
   `GET .../approved_hours.json`, `GET .../approved_hours/:id.json`, `POST .../approved_hours.json`,
   `GET .../projects/:id/dashboard.json`, `GET .../projects/:id/budget_status.json`.

**Expected Result:**
- Every endpoint responds with an authentication failure (401, or Redmine's standard unauthenticated-API
  redirect/response) — none return `200` with budget data in the JSON body. `status` itself requires login per
  the controller's own `before_action :require_login` (it is login-gated even though it exposes no budget
  figures), so it must refuse too, not just the 5 data-bearing actions.

---

### TC-BGA-153: A stale/logged-out session is rejected, not silently honored

**User Role:** Project member (any seeded role), then logged out
**Priority:** Medium
**Steps:**
1. Log in as a normal member, confirm `/projects/:id/budget` renders normally.
2. Log out via the real **Sign out** link (not a bare `GET /logout`, which does not reliably end a Redmine
   session — see `BUDGET_AUDIT_MEMORY.md`).
3. Re-request `/projects/:id/budget` using the same browser context/cookies as step 1.

**Expected Result:**
- Step 3's request is redirected to `/login` — the dashboard does not render using the now-invalid session.

---

## Authorization-at-the-Endpoint Cases

---

### TC-BGA-154: A no-perm user's direct POST to lock a category is refused at the endpoint, not just hidden in the UI

**User Role:** "No Budget Permissions" seed user (no `lock_budget_category`)
**Priority:** High
**Steps:**
1. Logged in as the no-perm user, issue a direct authenticated `fetch()` `POST /projects/:id/budget/locks` with a
   real `category_id` and CSRF token (bypassing the UI, where the Lock button is already known to be hidden).

**Expected Result:**
- The request is refused (403, or Redmine's standard "not authorized" page) — the category is **not** locked as
  a side effect. Confirm via the Category Locks page afterward (as the admin) that no new lock exists.

---

### TC-BGA-155: A no-perm user's direct POST to create an Approved Hour is refused at the endpoint

**User Role:** "No Budget Permissions" seed user (no `manage_approved_hours`)
**Priority:** High
**Steps:**
1. Logged in as the no-perm user, issue a direct authenticated `fetch()` `POST /approved_hour` with a real
   `project_id`/`category_id`/`hour`/CSRF token.

**Expected Result:**
- The request is refused (403) — the category's approved-hours total is unchanged afterward (confirm via the
  Dashboard as admin).

---

### TC-BGA-156: A no-perm user's direct POST to transfer hours is refused at the endpoint

**User Role:** "No Budget Permissions" seed user (no `manage_approved_hours`)
**Priority:** High
**Steps:**
1. Logged in as the no-perm user, issue a direct authenticated `fetch()` `POST /approved_hour_transfer` naming two
   real categories and an hours amount, with CSRF token.

**Expected Result:**
- The request is refused (403) — neither category's approved total changes (confirm via Dashboard as admin).

---

## Cross-Project / Cross-Tenant Data Isolation Cases

---

### TC-BGA-157: MCP `create` refuses a category that belongs to a different project (BUG-BA-003 regression guard)

**User Role:** Admin (acting as the MCP API caller), two real projects with their own categories
**Priority:** High
**Steps:**
1. Create (or reuse) a second project, Project B, with at least one of its own issue categories.
2. As a user with `manage_approved_hours` in Project A, call `POST /redmineflux_budget_audit/mcp/approved_hours.json`
   with `project_id` = Project A's id but `category_id` = a category that belongs to Project B.

**Expected Result:**
- The request is refused with `422 Unprocessable Entity` and an error message naming the category's *actual*
  owning project (e.g. `"Category #N '...' belongs to project #B, not project #A."`) — the record is **not**
  created against Project A. This is the already-fixed `BUG-BA-003` defense; this TC exists to catch a future
  regression of it, not to re-discover it.

---

### TC-BGA-158: MCP `show` of another project's ApprovedHour record is refused for a user without permission there

**User Role:** A user with `manage_approved_hours` in Project A only (not Project B)
**Priority:** High
**Steps:**
1. As an admin, note the `id` of an existing ApprovedHour record that belongs to Project B (via the MCP `index`
   endpoint, filtered by Project B's `project_id`).
2. As the Project-A-only user, call `GET /redmineflux_budget_audit/mcp/approved_hours/:id.json` with that
   Project-B record's id.

**Expected Result:**
- The request is refused (403) — the response does not include Project B's budget figures, category name, or
  comment. Confirms the permission check is scoped to the **record's own project**, not the caller's own project
  membership generally.

---

### TC-BGA-159: MCP `index` without a `project_id` filter (the cross-project aggregate) is admin-only

**User Role:** (a) a non-admin user with `manage_approved_hours` in multiple projects, (b) an admin
**Priority:** Medium
**Steps:**
1. As the non-admin user (a), call `GET /redmineflux_budget_audit/mcp/approved_hours.json` with no `project_id`
   parameter at all.
2. As the admin (b), repeat the identical call.

**Expected Result:**
- (a) is refused (403) — a non-admin cannot list every project's approved-hour records in one call, even one with
  genuine `manage_approved_hours` access on several of them individually.
- (b) succeeds (200) with records spanning more than one project.

---

## Injection Cases

---

### TC-BGA-160: A `<script>`-bearing category name renders as literal text everywhere it appears, never executes

**User Role:** Project member with `manage_approved_hours`
**Priority:** High
**Steps:**
1. Create an issue category named `<script>window.__bga_xss=1</script>QA-Sec` (or an equivalent payload).
2. View the Dashboard (category table), the Approved Hours history (after adding an approved-hours row against
   it), and the Audit Log (after that same action is logged).

**Expected Result:**
- On all three surfaces the literal text `<script>...` is visible in the page (escaped, e.g. as `&lt;script&gt;`
  in the HTML source) — the script never executes (`window.__bga_xss` stays undefined in the page's own JS
  context).

---

### TC-BGA-161: A `<script>`-bearing comment renders as literal text in History and Audit Log, never executes

**User Role:** Project member with `manage_approved_hours`
**Priority:** High
**Steps:**
1. Add an Approved Hours entry (or a transfer) using a comment containing `<script>window.__bga_xss2=1</script>`.
2. View the Approved Hours History row and the Audit Log entry for this action.

**Expected Result:**
- Both surfaces show the literal escaped text, not an executed script (`window.__bga_xss2` stays undefined).

---

### TC-BGA-162: A formula-leading category name is CSV-escaped on the per-project Dashboard export

**User Role:** Project member with `view_budget_dashboard`
**Priority:** Medium
**Steps:**
1. Create a category named `=1+1` (a bare spreadsheet formula).
2. Download the Dashboard's CSV export (`/projects/:id/budget?format=csv`) and read the raw CSV text for that
   category's row.

**Expected Result:**
- The category name field in the CSV is written as `'=1+1` (a leading apostrophe prepended) — not the bare
  `=1+1`, which a spreadsheet application would evaluate as a formula on open (CSV-formula-injection).

---

### TC-BGA-163: The same CSV-formula protection applies on the global cross-project Budget Report export

**User Role:** Admin (global `view_budget_report` permission)
**Priority:** Medium
**Steps:**
1. Using the TC-BGA-162 project/category (or an equivalent formula-leading **project name**), download the
   global Budget Report's CSV export (`/budget_report?format=csv`).

**Expected Result:**
- Any formula-leading project name in that CSV is equally prefixed with a leading apostrophe — confirms
  `BudgetAndAudit::CsvExport.safe` is applied consistently across both CSV export code paths, not only the
  per-project one.

---

## Evidence Map

| Case ID | Screenshot | Log | Bug reference |
|---------|------------|-----|---------------|
| TC-BGA-151–163 | — (no bugs found) | `automation/tests/BUDGET_AUDIT_SECURITY.spec.ts` — 19/19 Pass, run twice | — |

## Production Testcases

> Created 2026-12-18 in ztflux project #122, test suite "Security Testing (Budget and Audit)" (#592, child of
> #578 "Budget and Audit"). Category: Development - Quality Assurance & Testing. Assignee: Sourabh Singh. Status: New.

| TC ID | Production Issue |
|-------|-------------------|
| TC-BGA-151 | #133878 |
| TC-BGA-152 | #133879 |
| TC-BGA-153 | #133880 |
| TC-BGA-154 | #133881 |
| TC-BGA-155 | #133882 |
| TC-BGA-156 | #133883 |
| TC-BGA-157 | #133884 |
| TC-BGA-158 | #133885 |
| TC-BGA-159 | #133886 |
| TC-BGA-160 | #133887 |
| TC-BGA-161 | #133888 |
| TC-BGA-162 | #133889 |
| TC-BGA-163 | #133890 |
