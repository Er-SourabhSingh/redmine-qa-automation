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

- **Several Budget Rules toggle checkboxes (`rules_email_alerts`, `rules_repeat_monthly`) are real `<input
  type=checkbox>` elements rendered invisible (`opacity:0; width:0; height:0`) inside a custom CSS toggle-switch
  (`<span class="budget_rf_switch">...<span class="budget_rf_switch_slider"></span></span>`), with no `<label
  for=...>` element.** A plain `.click()` fails "element is not visible"; `click({force:true})` also fails
  ("Element is outside of the viewport") since force-click still needs real on-screen coordinates. **Fix:**
  locate the checkbox via `getByRole('checkbox', {name})`, then click its slider span instead:
  `checkbox.locator('xpath=ancestor::span[contains(@class,"budget_rf_switch")][1]/span[contains(@class,"budget_rf_switch_slider")]').click()`.
  Root-caused via Playwright MCP live DOM inspection. (`setSendBudgetEmails` on the Admin plugin Configure page
  and `setRecipientChecked` use normal checkbox markup and work fine with a plain `.click()` — this is not a
  blanket rule for every checkbox in the plugin.)
- **`runRailsScript()`'s underlying `dockerExec` wraps the whole Ruby script in single quotes** for `bash -c
  '...'`. Any single-quoted Ruby string literal inside the script (e.g. `Date.current.strftime('%Y-%m')`)
  prematurely closes the outer bash quoting and corrupts the whole command — produces a confusing "Please
  specify a valid ruby command" plus a Ruby syntax error, easy to mistake for an app-side failure. **Always use
  double-quoted Ruby string literals inside a `runRailsScript` call, never single-quoted.**
- **`fetchFormPostDirect`/`applyPluginSettingsRaw` (and any other raw-POST page-object helper using a
  same-origin `fetch()` inside `page.evaluate`) need the page already navigated to a real same-origin page
  first** — calling one right after `browser.newPage()` or on a page that never did its own `goto` throws
  `Failed to parse URL from /path` (a relative URL has no base on `about:blank`). Always `page.goto(...)` (or a
  page-object nav helper like `gotoPluginConfigure()`/`gotoBudgetRules()`) immediately before the raw-POST call.
  The same helper's own `fetch()` follows redirects by default (no `redirect: 'manual'`), so a *successful*
  Apply/save that server-side 302-redirects still reports back `res.status === 200` (the final, followed GET's
  status) — don't assert `.toBe(302)` against it.
- **`/projects/:id/budget/rules` is a Rails `patch` route, not `post`** — a raw POST via `fetchFormPostDirect`
  gets a plain 404 unless the body also carries `_method: 'patch'` (Rails' standard method-override convention).
- **`IssueCategory`'s `has_many :issue_categories` association on `Project` carries its own default
  `order(:name)` scope** (case-sensitive/byte-order, so e.g. "DevOps..." sorts before "Development..." since
  'O' < 'e' in ASCII) — **Rails merges an appended `.order(:id)` onto that existing order rather than replacing
  it**, so `project.issue_categories.order(:id)` effectively sorts by `name, id`, not pure id/creation order.
  Use **`.reorder(:id)`** instead to force a true id-based ordering. Root-caused by comparing two independent
  rails-runner queries of the same `(id, name)` pairs (ruling out a print-buffering artifact) against ASCII
  name-sort order.
- **`TimeEntry` has no `comment` attribute — the real column is `comments` (plural).** `TimeEntry.create!(...,
  comment: "...")` raises `unknown attribute 'comment' for TimeEntry`. When writing a rails-runner `TimeEntry`
  setup line, prefer non-bang `create` + an explicit `puts te.persisted?; puts te.errors.full_messages.join(" |
  ")` diagnostic over a silent `create!`/no-check, so this class of attribute-name error surfaces immediately
  rather than via a confusing downstream assertion failure.
- **`User.current` in a `rails runner` context resolves to a truthy `AnonymousUser`, not `nil`** — a
  `user: User.current || User.find(1)` fallback never falls through to the real admin user, and `TimeEntry`
  then rejects the anonymous user ("Validation failed: User is invalid"). Use `User.find(1)` (or another known
  real user) directly in rails-runner fixture setup, never the `User.current ||` pattern.
- **Logging a very large single-entry hours value (e.g. 999h) can be silently refused by some Redmine/plugin
  numeric-sanity limit unrelated to the Issue-Estimate rule being tested** — hit on TC-BGA-207 (a no-estimate
  issue, so nothing *should* have blocked it); switching the fixture value down to 50h resolved it cleanly. Not
  deeply root-caused beyond confirming a smaller value works — avoid very large (900+) single time-entry hour
  values in fixtures.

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

- **E-mail Alerts/Digest, Repeat-Monthly, Issue-Estimate Rule, Settings (commit `5e714a5`'s 4 new feature areas)
  — real signatures/behavior, confirmed by reading the actual plugin source (not inferred):**
  `BudgetAndAudit::AlertService.check(project_id, category_id, period: nil)` / `.check_version(project_id,
  version_id)` take **no spent-hours argument** — both recompute spent/approved internally from real DB state, so
  a test must create real `TimeEntry`/`ApprovedHour`/`VersionBudget` rows to produce the desired ratio, never
  pass a fake number. `BudgetAndAudit::Rules.for(project_id)` takes an **integer id**, not a Project object;
  `rules.email_alerts?` ANDs the project-level `email_alerts` column with the plugin-wide
  `Rules.email_allowed?` (`Setting.plugin_redmineflux_budget_and_audit['send_email']`); `rules.alerts_enabled`
  is a separate, pre-existing in-app-alerts master toggle both `check`/`check_version` require true before
  creating/updating an `AlertState` row at all, independent of the e-mail switch.
  `BudgetAndAudit::Digest.due?(rules, today)` requires **both** args (no default); `Digest.deliver_due(today =
  Date.current)` has the default. `BudgetAndAudit::Recipients.for(project)` takes a **Project object**; filters
  `Recipient.chosen_ids ∩ Recipient.eligible(project)` (active, has e-mail, `allowed_to?(:view_budget_dashboard,
  project)`) minus `mail_notification == 'none'`. `BudgetAndAudit::Recipient.sync(project, user_ids)` silently
  ignores any id outside `eligible(project)` (a non-member, or a member whose role lacks
  `view_budget_dashboard`).
  `BudgetAndAudit::Repeater.run(project_id, date = Date.current)` **only ever targets the real current month**
  (early-returns unless `period == Date.current.strftime('%Y-%m')`) — there is no "advance to next month"
  simulation; a test must create *source* budgets in real past periods and call `run` to write into the real
  current month. `run_all(date)` sums `run` over every `repeat_monthly: true` project. `latest_period(project_id,
  period)` returns `{category_id => newest period < target with a budget}`. Both `budget_dashboard_controller#index`
  and `budget_hours_controller` call `Repeater.run(@project.id)` on **every page load** — confirmed via source
  grep, so there is a real lazy trigger (no rake/cron needed to see the current-month row appear).
  `check_issue_estimate` (`time_entry_patch.rb`): leaf-only (`issue.leaf?`), fires only when
  `estimate_check == 'block'`, compares `logged (excluding self) + new hours > estimate` via `BigDecimal`; error
  key `budget_rf_err_over_estimate` → `"exceed the estimate of this issue (%{estimate}h estimated, %{spent}h
  already logged)"`. `warn_when_issue_estimate_passed` fires only on crossing from `≤estimate` to `>estimate` in
  one save (`BudgetAndAudit::Event.record(:estimate_exceeded, ...)`, message key
  `budget_rf_estimate_exceeded_text`), gated on `estimate_check == 'warn'`. Both are independent of, and run
  alongside, the pre-existing `check_approved_hour` validation — which separately requires `issue.category_id`
  present on **any** TimeEntry regardless of estimate-rule relevance, a pre-existing unrelated constraint every
  fixture issue in these suites must satisfy.
  `ProjectPatch::InstanceMethods::DEFAULT_CATEGORY_NAMES` has exactly 13 names (including the literal typo
  "Development - Chrome Extention"); `default_category_names` reads
  `Setting...['default_categories'].to_s.lines.map(&:strip).reject(&:empty?).uniq` (case-sensitive `.uniq`),
  falling back to the hardcoded 13 only when blank (currently blank in this environment). `create_default_categories`
  is an `after_create` callback — fires only for brand-new projects, so an existing project's immunity to a
  settings change is structural, not something a toggle can "undo." It does `IssueCategory.create(name: name[0,
  60], project_id: id)` per name — silent truncation, no count cap, non-bang `create` (a failure doesn't raise).

- **This shared Docker environment's issue-category count can grow large enough to cause genuine client-side
  rendering slowness, not just flaky navigation.** Confirmed 2026-12-21 during the full final-cycle regression:
  2,441 categories had accumulated system-wide (1,872 in the main `budget-qa` project alone) purely from months
  of fixture creation with no suite ever deleting its own categories. This made the "Add Approved Hours" modal's
  category `<select>` populate slowly enough to fail even at 150–180s per-test timeouts — confirmed via
  server-side `curl` timing (plain page ~0.02s, Approved Hours page ~7.3s) that this was real client-rendering
  cost, not a server crash or network issue. Bulk-deleting `IssueCategory` rows down to the 13 original seed
  categories is safe (confirmed via source read: `ApprovedHour`/`Lock`/`Quota` all declare
  `belongs_to :category, optional: true`, no DB foreign-key constraint, and `_history.html.erb` already renders
  a graceful "deleted category" label for an orphaned row) — re-confirmed via a clean re-run (a previously
  8+-minute, failing suite ran 16/16 Pass in 1.6 minutes afterward). **No suite in this plugin currently deletes
  its own throwaway categories** — this will recur at the same scale unless a future session adds per-suite
  category cleanup (an `afterAll` deleting whatever categories that suite itself created).
- **Several pre-existing test-design bugs in this plugin's own specs were only surfaced by running a genuinely
  clean full regression for the first time** (2026-12-21) — the shared environment had always previously been in
  some ambiently-contaminated state that happened to mask them. None were application defects:
  - `BUDGET_AUDIT_CORE_VIEW_OVERRIDES.spec.ts` assumed `over_budget_mode` starts on "Block" without setting it
    itself — fixed with a `test.beforeAll` that explicitly navigates to Budget Rules and sets+saves Block mode.
  - A shared seed category ("Development - Desktop Application") can accumulate un-undone leftover transfers from
    an earlier interrupted test run (e.g. killed mid-test by the category-volume slowness above) — a TC assuming
    a seed category's "normal total is always 0" can be wrong for reasons having nothing to do with its own spec.
  - `BUDGET_AUDIT_EMAIL_ALERTS_DIGEST.spec.ts`'s TC-BGA-185 ("a recipient who loses the permission drops out
    silently") needs a fixture user that **legitimately** starts with `view_budget_dashboard` — using a role that
    only has it due to a permission leak (see "Budget Lock Only" below) means fixing that leak breaks this TC;
    use "Budget View Only"/Willow Belle instead, who correctly and solely has that one permission.
  - `BUDGET_AUDIT_EMAIL_ALERTS_DIGEST.spec.ts`'s TC-BGA-190 and `BUDGET_AUDIT_ISSUE_ESTIMATE_RULE.spec.ts`'s
    TC-BGA-202–211 all create a fresh category with **zero approved budget** and expect a plain time entry (or
    raw `TimeEntry.create!`) to succeed — this silently depends on the project's ambient `over_budget_mode` being
    "Warn", not "Block". Since "Block" is the plugin's own correct persistent default (see above), any TC testing
    something *other* than the category-budget check (an estimate rule, a version-level alert) must grant the
    category real budget headroom first, or the category-level check refuses the entry before the thing actually
    under test is ever reached.
  - `BUDGET_AUDIT_EXPORT_PDF_CSV.spec.ts`'s TC-BGA-098 asserted the global Budget Report CSV has exactly 2 lines
    (header + one project row) — an assumption only valid in a genuinely single-project environment, long since
    invalidated by other suites' own throwaway projects. Assert structurally instead (≥1 data row, no "Total"
    row, the project name present) rather than an exact row count.
  - `BUDGET_AUDIT_PERFORMANCE.spec.ts`'s TC-BGA-167 compared a CSV export's row count against
    `page.locator('table tbody tr').count()` on the Dashboard — but the Dashboard page actually renders **3
    separate `<table>` elements** (Categories, Member Quota, Versions), so the plain locator sums all three,
    not just the Categories table the CSV actually exports. Scope the locator to the "Budget by category"
    section specifically.
- **A "Budget Lock Only" role gaining `view_budget_dashboard` is the same leaked-permission class already
  documented for "No Budget Permissions" above, just a different role** — re-verify any single-permission fixture
  role's actual permission list after a Permissions Upgrade suite run, not just the "No Budget Permissions" one.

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

- **Redmine 7 compatibility (RBA-017/TC-BGA-054, confirmed 2026-12-22): the plugin (`ba72f8e`) is fully compatible
  — zero application bugs found.** Every genuine difference found was Redmine 7 core behavior, now handled in
  `automation/`, never worked around in the plugin itself:
  - Redmine 7 adds a **"Confirm your password to continue"** step-up re-authentication gate before certain admin
    actions (e.g. this plugin's own Configure page), absent in Redmine 6. It is **time-limited, not
    one-time-per-login** — it can re-trigger well into a long serial test run even after being cleared once at
    login. A page-object method or spec that visits an admin page needing it must check-and-clear it on every
    visit (see `gotoPluginConfigure()` in `BudgetAuditPage.ts`), not just once in `auth.setup.ts`.
  - Redmine 7's account menu is avatar-only (initials), with no literal "Logged in as X" text until clicked — a
    version-agnostic login check should assert leaving `/login` and the Login button's absence, not look for
    specific "logged in" text.
  - A genuinely fresh Redmine 7 instance has zero Trackers/IssueStatuses/custom Roles/Enumerations until `bin/rails
    redmine:load_default_data` is run explicitly — Redmine 6's Docker image apparently ships pre-seeded, masking
    this until a truly from-scratch Redmine 7 instance was tried.
  - **`RolesController#new` prefills a brand-new role's permission checkboxes from the built-in Non member role's
    current permission set** (`Role.non_member.permissions`), confirmed via Redmine core source. A role-creation
    flow that only ever *adds* its intended permission(s), without first clicking "Uncheck all" (`exact: true` —
    the non-exact match also hits 10+ per-module "Check all / Uncheck all" toggle links and causes a strict-mode
    violation), silently leaks whatever Non-member currently has (e.g. `view_time_entries`) into every seed role.
  - **REST API (`Setting.rest_api_enabled`) is off by default** on a fresh instance and is **not** covered by
    `redmine:load_default_data` — a direct API call against a freshly-bootstrapped instance gets a `403` with an
    **empty body** (not a JSON error), which breaks naive `res.json()` parsing with a confusing
    `SyntaxError: Unexpected end of JSON input` that looks unrelated to permissions. Enable it explicitly during
    bootstrap (`Setting.rest_api_enabled = '1'`).
- **Several pre-existing test-automation gaps were only surfaced by running the full suite against a truly fresh
  instance for the first time (2026-12-22) — none are Redmine-7-specific, all would reproduce on a brand-new
  Redmine 6 too, all fixed:**
  - The Dashboard's Period filter dropdown is purely data-driven (`ApprovedHour.periods(@project.id)`) — a month
    with zero prior approvals isn't an option, and Playwright's `selectOption({label})` silently no-ops (doesn't
    throw) on a missing label, hanging the paired `waitForURL` for the full timeout. `filterDashboardByPeriod()`
    now checks the option exists first and returns `false` without navigating if not, so callers can treat that as
    a definitive 0 instead of timing out.
  - `BUDGET_AUDIT_PERMISSIONS_UPGRADE.spec.ts`'s unscoped `rake ... permissions APPLY=1` run sweeps every role
    project-wide lacking `view_budget_dashboard` that has any other budget permission, not just the Developer/
    Reporter the test explicitly checks — its own `afterAll` must also restore every one of this plugin's own
    custom seed roles to their exact intended single permission, or the corruption silently persists into later
    runs' earlier-alphabetical tests (same class of bug as the "No Budget Permissions"/"Budget Lock Only" leaks
    already documented above, now confirmed to require the sweep's own cleanup to be complete, not just the two
    roles it directly asserts on).
  - A fixture user chosen for "is this recipient eligible" must actually have `view_budget_dashboard` — a role
    that only ever had it by accident via the above rake-sweep leak stops being eligible once the leak is fixed
    (hit on TC-BGA-184, corrected to reuse `willow.belle`/"Budget View Only" as TC-BGA-185 already does).
  - The plugin's monthly-repeat sweep (`BudgetAndAudit::Repeater.run`) is genuinely project-wide, not scoped to one
    test's own fixture category — an assertion of "exactly 1 category swept" can be broken by an unrelated
    fixture elsewhere in the shared project that happens to also qualify (e.g. its period coincides with the real
    calendar's actual "last month"); assert `>= 1`, not `=== 1`, unless the test fully isolates its own project.
- `C:\budget-audit-redmine7` (Redmine 7.0.3-bookworm, `localhost:3021`) was a **disposable, one-off compatibility
  check stack** — do not assume it still exists in a future session. `C:\budget-audit-redmine` (Redmine 6,
  `localhost:3020`) remains this plugin's regular/primary environment and was left untouched throughout.
- **The plugin cannot run on Redmine 5.x at all — by its own explicit design, not a bug.** Confirmed 2026-12-22 by
  actually building and booting a disposable Redmine 5.1-bookworm instance (`C:\budget-audit-redmine5`, since torn
  down) with the plugin at `ba72f8e`: Redmine's `db:migrate`/plugin-loading boot sequence aborts immediately with
  `Redmine::PluginRequirementError: redmineflux_budget_and_audit plugin requires Redmine 6.0.0 or higher but
  current is 5.1.12.stable` — enforced by the plugin's own `init.rb`
  (`requires_redmine version_or_higher: '6.0.0'`). No automation suite can run against Redmine 5.x for this plugin
  at all; TC-BGA-054's Redmine 5.x half is Pass as "correctly refuses to run," closing this TC fully alongside the
  Redmine 7.x confirmation above. **Independently re-verified twice more** (same stack rebuilt from scratch each
  time): (1) a second `docker logs` capture showed the identical `PluginRequirementError`, with the container
  visibly crash-restart-looping (`Up N seconds (health: starting)` resetting every few seconds); (2) a Playwright
  MCP browser navigation to `http://localhost:3022/login` returned `net::ERR_EMPTY_RESPONSE` — confirms at the
  HTTP layer, independent of container logs, that Puma never starts listening inside this container. All three
  pieces of evidence (plugin source, container logs ×2, live browser request) agree.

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
