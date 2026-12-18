# Plugin Memory — Redmineflux Budget and Audit

> Plugin-specific observations only. Global rules live in root MEMORY.md.

## Known Quirks

- **The MCP API (`/redmineflux_budget_audit/mcp/...`) authenticates strictly via REST API key/Basic auth, never
  a logged-in browser's own session cookie** — confirmed live while writing the Security suite 2026-12-18. Its
  routes force `defaults: { format: :json }`, so Redmine's own `user_setup` treats every request here as an API
  request; a plain `fetch(..., { credentials: 'same-origin' })` from an already-logged-in page still gets a bare
  401. Any test or tool calling this API must pass `X-Redmine-API-Key` (or HTTP Basic) explicitly — session
  cookies work for every other page in this plugin, just not this one. Not a plugin bug — standard Redmine
  API-format behavior, easy to mistake for a broken permission check the first time it's hit.
- **The Category Locks page (`/budget/locks`) only ever renders a table row for a category that is already
  locked** — an unlocked category appears solely as an `<option>` in the Lock form's own category-picker
  `<select>`, never as its own row. A test asserting "this category is not locked" must assert the row is
  **absent** (count 0), not that an existing row merely lacks an Unlock link — the latter throws
  "element(s) not found" since the row was never rendered at all.
- **`PortfolioSummary#rows`** (the global Budget Report, `/budget_report`) only lists a project that has **at
  least one `ApprovedHour` record** (`next if list.empty?`) — a brand-new project with the module auto-enabled
  but zero budget activity is silently filtered out of the report entirely, even though it is a perfectly valid
  project the admin can see. Seed at least one approved-hour record (e.g. via the MCP `create` endpoint) before
  asserting anything about a fresh project's row in this report.
- `IssueCategory.name` is capped at Redmine's standard **30-character** column limit — a long literal (e.g. an
  XSS payload plus a descriptive suffix) silently truncates rather than erroring; keep category-name test
  fixtures short when the exact string matters for a later assertion.

- The Roadmap page's "Versions" sidebar/article list sorts **descending by version name**, not by creation
  timestamp — the Settings → Versions admin table is a separate, unpatched, ascending-alphabetical listing.
  "Newest version first" only reads correctly when versions are named so later ones sort alphabetically after
  earlier ones (e.g. `v1.0` < `v2.0`).
- Logging time on an issue whose category has no approved-hours budget (or insufficient budget) is correctly
  refused in Block mode with `#errorExplanation` text `"Hours exceed the approved limit"` — but this is easy to
  miss in a test: the redirect/re-render looks like any other page load if the result isn't checked.
- The Budget rules page's enforcement-mode radios (`#rules_over_budget_mode_block`/`_warn`) have **no `for`-linked
  `<label>`** — each radio is itself the child of its own enclosing `<label class="budget_rf_tile">`.
- CSV import (RBA-023): the Import/export page's "Download CSV" template escapes any category name starting
  with `=`/`+`/`-`/`@` with a literal leading `'` (formula-injection safety, confirmed correct for that purpose
  in isolation) — but the import reader does NOT strip that same prefix back off when matching an uploaded row
  against the category list, so re-uploading the template completely unmodified for such a category falsely
  reports "Unknown category". See `BUG-BGA-001` (open). The plain CSV export (`?format=csv`) escapes the same way.
- The plain CSV export of current totals is the Budget **dashboard's** own "Export CSV" link (`?format=csv`),
  not an action on the Import/export sub-page — the ticket/testcase text's phrasing ("Export action on the
  Import/export page") is a wording nuance, confirmed live, not a defect.
- Estimated vs Approved (RBA-019): the Dashboard's warning chip ("Estimate above approved", CSS class
  `budget_rf_chip_warning`) is strictly `estimated > approved` — absent at exact equality and above. Its `title`
  attribute carries the exact wording `"Issues are estimated at X h, approved is Y h"`. The Add Approved Hours
  popup's estimate hint reads `"Currently approved: X h · spent: Y h · estimated on issues: Z h. New approved
  total: W h."` and refreshes fully on a category change — its category-combo button's accessible name becomes
  the selected category's own name once chosen, so a second category change must be matched by its stable CSS
  class (`budget_rf_combo_btn`), not by role name.
- Export (RBA-024): the project Dashboard's "Export CSV"/"Export PDF" links and the global Budget report's own
  (`/budget_report?format=csv|pdf`) are two separate, independently-permissioned export surfaces — "View budget
  dashboard" gates the former, "View budget report (all projects)" gates the latter. The global report's status
  filter posts `status=over|warning|on_track`, not the more guessable `over_budget` — and `status=over` matches
  a project having ≥1 over-budget category, independent of that project's own on-screen Status column value
  (confirmed live: a project whose Status column reads "On track" still appears under `status=over` because it
  has over-budget categories, and correctly does not appear under `status=warning`). "View spent time" gates the
  dashboard CSV export's "Logged by" column's per-row *values*, not the column's presence. The "Add Approved
  Hours" button lives only on the **Approved Hours** sub-page, never on the Dashboard itself — a page object
  method that needs it must navigate there first, not assume it's reachable from wherever the page happens to be.
- A fresh `browser.newPage()` starts at `about:blank`, which has no base URL — any page-object method that does
  a relative `fetch()` inside `page.evaluate()` (e.g. `fetchExportCsv()`/`fetchBudgetReport()`) will throw
  "Failed to parse URL" if called before the page has navigated anywhere real at least once.
- **Never trust a redirect alone as proof a time entry succeeded under Block-mode enforcement.** A time-entry
  form submission refused by Block mode (e.g. logging hours against a zero-approved category) can still land on
  what looks like a normal post-success redirect (`/time_entries`) — the only reliable proof is re-checking the
  issue's own Spent time field (or the time-entries list) directly afterward. A manual exploration pass that
  trusted the redirect alone produced a false "app bug" conclusion for the Overview Card suite's "No budget"
  chip fixture, which was only caught because the automated spec's own `beforeAll` assertion failed on the real
  underlying refusal. If a TC needs to build a zero-approved-but-spent fixture under an environment that
  defaults to Block mode, switch enforcement to "Warn only" just long enough to log the entry, then switch it
  back to "Block the time entry" immediately after (see `setEnforcementMode()` in `BudgetAuditPage.ts`).
- **A spec that shells out (CLI/rake tasks with no UI equivalent) must use `execFileSync` with an argv array,
  never `execSync` with an interpolated shell string.** On this Windows host, `execSync`'s default shell is
  `cmd.exe`, which parses `%i[...]`-style Ruby percent-literal arrays as its own variable-expansion token and
  silently mangles any embedded Ruby/rake invocation containing one — `execFileSync` bypasses the host shell's
  quoting/expansion entirely (env vars go through `-e` flags, not string interpolation). See
  `automation/utilities/permissionsRake.ts` (Permissions Upgrade suite, RBA-014) for the working pattern.
- **A Docker Desktop (Windows) bind mount through a directory symlink snapshots content at container-create
  time and does not pick up a later `git checkout` inside the symlink's target**, even after a container
  restart. Testing an actual version upgrade (old plugin commit → new) needs the compose volume pointed at the
  git worktree directory *directly*, not through a symlink — otherwise the container keeps serving the old
  commit's files indefinitely, which can look exactly like a missing feature (nearly produced a false app bug
  for RBA-014's project-module migration before the stale mount was found and fixed).
- **`rake redmineflux_budget_and_audit:permissions`'s `PERMISSIONS=` flag requires `ROLES=` too** — running it
  alone aborts cleanly (`"Give PERMISSIONS=... together with ROLES=..."`). This is a deliberate guard in the
  `.rake` source, not an oversight; confirmed live. `ROLES=`+`PERMISSIONS=` together override the suggestion
  rules entirely — an admin can force even a "never suggested" permission (e.g. `manage_budget_rules`) onto a
  named role.
- **An unscoped `rake ... permissions APPLY=1` run can silently sweep an unrelated shared fixture role into its
  blanket grant.** Confirmed live (2026-12-17): the "No Budget Permissions" role (backing `.auth/noperm.json`,
  meant to have zero budget permissions by design) had accidentally gained `view_budget_dashboard` and
  `view_time_entries` — traced to an earlier suite's unscoped run sweeping it in via the suggestion rule
  "`view_time_entries` → grant `view_budget_dashboard`" (see Confirmed Working above). This produced a real false
  negative on TC-BGA-137 until found and fixed with `Role.find_by(name: "No Budget Permissions").remove_permission!(:view_budget_dashboard)`.
  **After any session runs the Permissions Upgrade suite's `APPLY=1` TCs, re-verify every "should have zero
  budget permissions" fixture role's actual permission list before trusting it in a later suite** — don't assume
  it's still untouched just because no TC in that later suite touches permissions directly.
- **Undo a transfer (RBA-022):** the Undo link (`_history.html.erb`) appears only on a transfer pair's
  transfer_in row, gated by `h.transfer_group.present? && h.kind == 'transfer_in'` and not-already-reverted; its
  confirm popup is rendered as a real HTML `role="alertdialog"` (not `role="dialog"`, and not a native
  `confirm()`) named "Undo transfer". Undoing creates a reverse transfer pair with the fixed, app-generated
  comment `"Reverts transfer of {N} h"` (not derived from the original transfer's own comment) and restores both
  categories' totals exactly; the original pair gets a "Reverted"-class chip, the new reversal pair gets its own
  distinct chip, and neither the reverted pair nor the reversal pair ever offers its own Undo link again. A
  second undo attempt on an already-undone `transfer_group` is refused with flash `"This transfer was already
  undone."`, no double reversal. Undo is refused once the transferred hours are already spent in the receiving
  category, flash `"The hours are no longer free in the receiving category (they are already spent)."`.
  Undoing a transfer whose source category has since been deleted is refused cleanly with flash `"Category is
  invalid"` — no crash. A direct POST to `/approved_hour_undo_transfer` without `manage_approved_hours` is
  refused 403 (`["You are not authorized to access this page."]`), independent of the link being hidden in the
  UI — `require_manage_approved_hours` runs before any group/business-logic lookup, so even a bogus/nonexistent
  group still 403s. A simulated pre-7.0.0 row (`transfer_group: nil`, the column added by migration
  `20261215000001`) never renders an Undo link, confirmed via a `rails runner`-created row — a logically
  consistent compatibility boundary, not an explicit version check, and not a bug. Plain Adjustment
  (non-transfer) rows never get an Undo link either. The route
  (`approved_hour_undo_transfer_path(project_id:, group:)`) puts both params in the query string via `link_to`,
  not a path segment — `Project.find(params[:project_id])` accepts either the numeric id or the identifier slug.
- **A `docker exec` session does not inherit `SECRET_KEY_BASE`.** The official Redmine Docker image's entrypoint
  script derives `SECRET_KEY_BASE` from `REDMINE_SECRET_KEY_BASE` (or generates `config/initializers/secret_token.rb`)
  only when the container's own CMD/entrypoint runs — a bare `docker exec <container> bundle exec rails runner
  '...'` bypasses that entirely and fails with `Missing 'secret_key_base' for 'production' environment`. Fix:
  pass it explicitly, e.g. `docker exec -e SECRET_KEY_BASE=<value> <container> bundle exec rails runner '...'`
  (the value is visible via `docker inspect <container> --format '{{range .Config.Env}}{{println .}}{{end}}'`,
  look for `REDMINE_SECRET_KEY_BASE`).

- **A page-object helper (`filterHistoryByCategory()`, and implicitly `addApprovedHours()`/`transferHours()`)
  assumes its caller is already on the right page** — these need the Approved Hours sub-page loaded, not the
  Dashboard, and don't navigate there themselves. Calling one right after a Dashboard-reading helper (e.g.
  `categoryApprovedAndSpent()`) without an explicit `gotoApprovedHours()` first waits indefinitely for an element
  that was never on the page, silently consuming the entire test timeout before any real error surfaces.
- **Calling `filterHistoryByCategory()` twice in a row (different categories) without navigating away in
  between is a race.** Its own `waitForURL(/history_category=/)` is satisfied the instant it's called if the
  *current* URL already matches that pattern (true right after a previous filter call) — so the second call's
  `Promise.all` can resolve before the new navigation has actually landed, and a caller reading the table
  immediately after sees the previous (stale) category's content. Return to the unfiltered Approved Hours page
  between consecutive filter calls to force a real, pattern-mismatching navigation each time.
- **A literal comment string needs the same per-run-unique-suffix treatment as a category name does, in this
  shared, cumulative environment.** Unlike category names (which already varied this session), a plain comment
  string reused across a failed run's retry attempts collides with stale rows left by earlier attempts on
  exact-text matches — confirmed live, this caused a real flaky pass/fail on TC-BGA-139 before every transfer/
  spend comment in `BUDGET_AUDIT_UNDO_TRANSFER.spec.ts` was given a `${ts}` suffix. An app-generated fixed-format
  comment (the reversal row's `"Reverts transfer of {N} h"`) can't be made unique this way at all — scope
  lookups against it by category (itself `ts`-unique) instead of by comment text.

## Confirmed Working

- Category-move budget check (RBA-010): Block mode refuses a move the target category's approved-and-unused
  hours can't cover, exact message `"<category> has only Xh approved and unused, but Yh logged on this issue
  would move with it. Approve or transfer hours first."`; allows at exact-equality boundary; Warn mode always
  allows; applies identically via single-issue edit, bulk-edit (per-issue, not all-or-nothing), and the REST API
  (422, same message, no partial apply).
- Core view patches (RBA-017): Spent time's "Estimated time" total column is correct overall and filtered to one
  issue; Admin → Plugins' external links (plugin URL + author link) carry `target="_blank" rel="noopener"`.
- Project Overview card (RBA-011): the "Hours approved per category" card on Redmine's own core project Overview
  page correctly shows a red "No budget" chip, in its own row, for a category with approved=0 and spent>0,
  instead of folding it into the "N more categories have no approved hours" hidden-count line (which correctly
  stays limited to true 0-approved/0-spent categories). Over-budget rows' Spent cell still carries
  `budget_rf_text_danger` as expected (unaffected regression). The whole card is correctly gated behind the
  "View budget dashboard" permission — absent entirely for a role without it, while the rest of Redmine's own
  Overview page content stays visible. Zero app bugs found once the test fixture itself was built correctly
  (see Known Quirks above on the Block-mode/redirect lesson).
- Permissions on Upgrade (RBA-014): a real version upgrade (replayed via a disposable Docker stack, pre-rba-014
  commit → current HEAD) grants zero new Budget and Audit permissions to any existing role automatically, while
  the "Budget and Audit" project module switches on for every pre-existing project and for new-project defaults
  — confirmed as two fully independent guarantees (module on ≠ permissions granted). `rake
  redmineflux_budget_and_audit:permissions` dry-run/`APPLY=1`/`ROLES=`/`PERMISSIONS=` all behave per source:
  additive only, never removes a manually-granted permission, aborts cleanly on an unknown role/permission with
  nothing partially applied, and its suggestion rules (manage_approved_hours → dashboard+audit;
  view_time_entries → dashboard only; neither → nothing; rules/locks/global-report never suggested) match the
  ticket exactly. RELEASE_NOTES.md documents the new permissions and roles. The Configure-page reminder table is
  confirmed absent (deliberately removed per the ticket). Zero app bugs.
- Minitest suite / disposable test DB (RBA-015): a genuinely separate, disposable Postgres test DB can be stood
  up alongside the main dev stack with zero cross-contamination of the production DB (confirmed via a marker
  value written/re-read byte-identical). The plugin's own Minitest suite runs fully green against it (182 runs,
  602 assertions, 0 failures/errors/skips) once the container's test gem group is actually installed
  (`bundle install --with test` — this container ships with `bundle config without: [:development, :test]`,
  so the test gems are not present by default even though declared in the Gemfile). CI integration is
  confirmed genuinely absent and tracked as deferred in `BUDGET_AUDIT_SCOPE.md`, not silently treated as done.
- Dashboard → Timesheet link-through (RBA-021): when the Timesheet plugin is not installed, the Dashboard's
  Spent figure correctly falls back to plain text (no link, no error), and the "Logged by" column's header
  itself is hidden entirely for a viewer lacking "View spent time" — the two gates (Timesheet installed; "View
  spent time" permission) produce the same safe fallback whether one or both are missing. A user without "View
  budget dashboard" at all is refused reaching the feature via a direct URL, and a user without "View spent
  time" is independently refused a direct fetch of the underlying Spent-time list URL — the feature has no
  permission bypass via either route.

## Recurring Issues

- One confirmed application bug so far across all 12 functional suites plus Security and Performance (169 TCs):
  `BUG-BGA-001` (CSV import round-trip of a formula-escaped category name, see Known Quirks above; reported to
  production as ztflux `#133462`, **fixed and closed 2026-12-18**, dev commit `5e714a5`). Every other fix-loop
  iteration to date has been a test-design or environment issue, not a real app defect.
- **The "No Budget Permissions" fixture role's permission contamination is a recurring issue, not a one-off** —
  it was fixed once already (7th pass, 2026-12-17: `view_budget_dashboard`/`view_time_entries` traced to an
  earlier suite's unscoped rake `APPLY=1` run) and then found contaminated again on 2026-12-18 during the
  BUG-BGA-001 retest's full-suite regression (same two permissions, cause this time not pinned down — not
  caused by the dev's pulled fix commit itself). Re-verify this role's actual permission list
  (`Role.find_by(name: "No Budget Permissions").permissions`) before trusting any no-perm-user negative test in
  this shared, cumulative environment, rather than assuming a prior fix is still holding.
- **Pulling a plugin fix from its own upstream repo can bring in much more than the one commit** — retesting
  BUG-BGA-001 required pulling 5 commits (the environment was that far behind), and the other 4 added
  substantial new functionality (budget versions, e-mail alerts/digest, repeat-month budgets) with 4 new DB
  migrations, none of it tested yet. Check `git log <old>..origin/development` before pulling a dev's fix, so
  the scope of what just changed is known rather than assumed to be just the one bug.
- A freshly-created Playwright `page` (via `browser.newPage()`, or a test's own default `page` fixture before
  any `goto`) starts at `about:blank` — any page-object method that does `fetch(relativeUrl)` via
  `page.evaluate()` throws `Failed to parse URL from ...` unless the page has already navigated somewhere
  same-origin first. Hit repeatedly writing the Security suite (every fresh admin/no-perm/approve-only page used
  for a direct-fetch check needed an explicit `page.goto()` first) — this is the same gotcha the Undo Transfer
  suite's `fetchUndoTransferDirect()` already worked around via `gotoOverview()`, just easy to re-forget on a
  brand-new page object call site.
- When a raw-HTML assertion needs to check "does this project/category name appear in the result", scope it to
  the actual content under test (a table cell, a specific `href`, an empty-state string) rather than the whole
  page's HTML — Redmine's own chrome (the "Jump to a project" flyout's "Recently used" list, in particular)
  lists recently-visited project names regardless of what a filter is actually showing, which produced a
  false-positive match in TC-BGA-096 (see Export, Known Quirks above).
- `filterHistoryByCategory()` in `BudgetAuditPage.ts` occasionally hits a `net::ERR_ABORTED` navigation race
  under this environment's now-very-large category dropdown (hundreds of categories accumulated across
  sessions) — it now retries once internally. If a spec still times out calling it, suspect this before
  assuming an app regression, and consider a generous `test.setTimeout()` for any test that calls it in a loop.
- Any TC whose purpose is to show a "gap"/"mismatch"/"triggering" state on a shared fixture (e.g. an
  estimated-vs-approved gap, a lock, an over-budget category) must close that state before the test ends, in
  this shared cumulative environment — otherwise a *later* run's own "state is absent/clean" assertion can fail
  against a prior run's never-closed fixture, not an app regression. Confirmed the hard way: TC-BGA-087/088's
  popup-hint fixture categories (left at 0h approved against 90h/25h estimated, since those tests only read the
  hint and Cancel) broke TC-BGA-086's "summary note is absent" check on a subsequent run, until both categories'
  gaps were closed in an `afterAll`.

## Environment Notes

- Redmine's own "auto-fill Identifier from Name" on `/projects/new` is driven by a keyup/keypress JS listener
  that Playwright's `.fill()` never triggers (it sets the value directly) — this is plain Redmine-core behavior,
  unrelated to this plugin. Any spec creating a project via the UI must fill the Identifier field explicitly.
- This Redmine instance's data is shared and cumulative across every session/suite (see Handoff's Blockers
  section) — in particular, ad-hoc fixtures created during live MCP exploration (e.g. versions, categories) are
  NOT automatically cleaned up and can skew a later automated assertion (e.g. a version literally named starting
  with `z` dominating every "first in descending order" check) until explicitly deleted.
- Running `BUDGET_AUDIT_CORE_VIEW_OVERRIDES.spec.ts` under the repo's default `fullyParallel` config (4 workers)
  produces pure-contention navigation timeouts, because its tests mutate shared project-level budget-rule state —
  the spec forces `test.describe.configure({ mode: 'serial' })` to stay reliable regardless of invocation.
