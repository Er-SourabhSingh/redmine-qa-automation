# Bug Report Template

- Bug ID: BUG-PLT-038
- Production Redmine Issue ID: #123284
- Title: "Timesheet Approval" and "Workload & Skills" buttons on Platform's own Team page navigate away to a full duplicate Team-management screen in another plugin — instead of surfacing just the one relevant inline action (assign an Approval Schema / assign a Skill) — defeating the point of Platform being the canonical screen
- Redmine version: 6 (Rails 7.2.3.1)
- Plugin name: redmineflux_platform (the two buttons) / redmineflux_timesheet / redmineflux_workload (the pages they link to)
- Plugin version: `redmineflux_platform` branch, current tip
- Environment: `redmine-docker-6-platform`, `localhost:3013`
- Browser: Chromium (Playwright)
- User role: Admin
- Date: 2026-10-13

## Steps to reproduce

1. Open any Team's detail page on Platform's own screen (`/redmineflux_platform/teams/<id>`).
2. Click **"Timesheet Approval"**.
3. Separately, from the same Team page, click **"Workload & Skills"**.

## Expected result

- These two buttons exist specifically because Timesheet and Workload each read this shared Team for one specific piece of plugin-specific configuration (an Approval Schema; a Skill assignment). Clicking them should let the admin perform **that one action** without leaving Platform's canonical page — e.g. an inline panel/section on Platform's own Team page, or at most a focused modal — not take them to an entirely separate, full Team-management page.

## Actual result

**"Timesheet Approval" → `/timesheet/teams/<id>`** — confirmed live: this is Timesheet's own **complete Team detail page**, duplicating controls Platform's own page already has:
- Its own "Delete" button, "Edit" link (routes back to Platform's edit form), and "Manage Members" link (routes back to Platform's member list) — three controls that already exist on the page the admin just came from.
- Its own (empty) "Members" list with its own search box — a second, separately-rendered copy of the same member list.
- The one thing actually needed — "Timesheet Approval Schema" — appears buried further down the page as "Not Assigned", with no assignment control at all on this page; it only offers *"No active approval schemas are available. **Create one**"* linking out to a *third* page (`/approval_schemas/new`).

**"Workload & Skills" → `/rf_teams/<id>`** — confirmed live: this is Workload's own **complete Team detail page**, with the same duplication (own Delete/Edit/Manage Members, own Members list) plus a "Team Availability" widget. **Critically, this page has no Skills UI anywhere on it** — despite the button being labeled "Workload **& Skills**". Skill assignment lives entirely separately, under Workload's own global "Skills" catalog (`/rf_skills` — a flat list/matrix of skill *definitions*, not a per-member assignment screen reachable from here). An admin clicking "Workload & Skills" expecting to assign a skill to this team's member finds no path to do so from the page the button actually lands on.

### Why this matters

Both destinations are themselves instances of the exact duplication problem `BUG-PLT-016` already documents architecturally (Team independently re-implemented in 4 plugins) — these two buttons are Platform actively routing the admin *into* that duplication rather than around it. The admin came from Platform specifically because it is meant to be the one canonical screen; these buttons send them right back into the per-plugin screens the consolidation was supposed to replace, for a task (schema/skill assignment) that is not even Team-management, so there is no reason it should require Team-management controls (Delete/Edit/Members) to be duplicated on the way to it.

## Evidence

### Screenshot

![Timesheet Approval button redirects to a full duplicate Team page with its own Delete/Edit/Members, schema itself still unassigned](../../screenshots/BUG-PLT-038/timesheet-approval-redirects-to-duplicate-team-page.png)

![Workload & Skills button redirects to a full duplicate Team page with no Skills UI anywhere on it](../../screenshots/BUG-PLT-038/workload-skills-redirects-no-skills-ui.png)

### Retest screenshot (fill after fix is verified)

![Retest result](../../screenshots/BUG-PLT-038/retest-yyyy-mm-dd-pass.png)

### Console / log

- No error — this is a navigation/UX design defect, not a crash.

## Duplicate check

- Duplicate found: No — related in spirit to `BUG-PLT-016` (architectural: every shared entity independently re-implemented per consumer plugin) but a distinct, concrete finding specific to these two cross-plugin action buttons on the Team page, not previously tested.

## Recommendation (user-directed, 2026-10-13)

Replace both buttons with inline sections on Platform's own Team page:
- A "Timesheet Approval Schema" field/dropdown directly on the Team page (assign an existing schema, or a link to create one if none exist) — no navigation away at all for the common case.
- A per-member "Skill" assignment directly in (or from) the Members table row — not a separate "go manage skills elsewhere" button.

This matches the same consolidation direction as `BUG-PLT-037`/`BUG-PLT-039`: Platform's Team page should be able to do everything relevant to a team without routing the admin through each consumer plugin's own duplicate screen.

## Fix Verification (Retest 2026-10-15)

Retested live against the rebuilt `redmineflux_platform` environment (`redmine-docker-6-platform`, `localhost:3013`).

**Fix**: both redirect buttons have been replaced with inline sections directly on Platform's own Team page, exactly per this bug's own Recommendation:
- "Timesheet Approval" is no longer a navigate-away button — it is now an inline section on the Team page itself.
- "Workload & Skills" is no longer a navigate-away button either — Workload's `/rf_teams/<id>` destination has been reduced to a pure, read-only **"Team Availability"** view, with no duplicate Delete/Edit/Manage-Members CRUD anywhere on it any more.

Confirmed live: opening a Team's detail page on Platform no longer routes to a second, full Team-management screen in either Timesheet or Workload for these two actions — the duplication (own Delete/Edit/Manage-Members controls, separately-rendered Members list) that was the core of this bug's finding is gone.

**CONFIRMED FIXED.** Production issue #123284 synced: status In QA → Done, % done → 100.

Moving to **Closed**.

## Follow-up verification (2026-12-16)

The 2026-10-15 retest above confirmed the duplicate page was gone but did not actually exercise skill-assignment
itself end-to-end. Closed that remaining gap today: on `CRUD Test Team` (team id 5), Platform's own Team page now
has an inline **"Manage Skills"** button per member under its "Availability & skills" panel — no navigation away
at all. Opened it for member Ann Silver, checked skill "test", set proficiency to "Expert" via the 5-point
slider (Master/Expert/Advanced/Intermediate/Beginner), saved — confirmed via flash message and both the Members
table's "Skills" column and the Availability & Skills table updating immediately, and confirmed persisted on
reopening the modal. See `PLATFORM_ENTITY_CRUD_AND_FIELD_VALIDATION.md` TC-PLT-236's own follow-up note for full
detail. No new defect — this is additional positive confirmation of the already-closed fix, not a reopening.

## Production report

Reported to production as **#123284**, linked to Testcase #121706 ("Entity CRUD and Field Validation") inside Run #586 ("Redmineflux Platform QA - Feature #120043"), Suite #397, environment `Win + Chrome + Ver6`. Assigned to Prashant Chaurasia. Priority: Medium | Defect Severity: Medium-severity | Defect priority: Medium | Defect Type: Functional.
