# Plugin Memory — Redmineflux Budget and Audit

> Plugin-specific observations only. Global rules live in root MEMORY.md.

## Known Quirks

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

## Recurring Issues

- One confirmed application bug so far across 9 suites (145 TCs): `BUG-BGA-001` (CSV import round-trip of a
  formula-escaped category name, see Known Quirks above). Every other fix-loop iteration to date has been a
  test-design or environment issue, not a real app defect.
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
