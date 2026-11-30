# Bug Report

- Bug ID: BUG-HLP-076
- Production Redmine Issue ID: #130139
- Title: BUG-HLP-076: "Add service plan" dialog shows "No data to display" for Billable activities on a project with no existing plan yet
- Redmine version: 6.0-bookworm
- Plugin name: redmineflux_helpdesk
- Plugin version: development branch, commit 3f65376
- Environment: Local Docker `helpdesk-redmine6` (localhost:3019)
- Browser: Chromium (Playwright MCP)
- User role: Admin
- Date: 2026-11-30

## Steps to reproduce

1. Create a fresh organization and a customer linked to a project that has never had a service plan before (e.g. a brand-new org, customer on "Helpdesk QA Beta").
2. Open the organization's Service plans tab (empty state, per BUG-HLP-074's fix there is now an "Add service plan" button).
3. Click "Add service plan". The dialog opens with the project pre-selected (the one eligible project, Beta in this case).
4. Look at the "Billable activities" section of the dialog.

## Expected result

- Per the controller's own code comment: "Per project, not one shared list — Redmine lets a project override which activities it accepts at all (`TimeEntryActivity.available_activities`), and the modal must only ever offer an activity the project would actually let a logged entry use."
- Beta's own Time tracking settings (`/projects/helpdesk-qa-beta/settings/activities`) show both "Design" and "Development" enabled/checked — identical to Alpha's settings.
- The dialog should therefore offer "Design" and "Development" as billable-activity checkboxes for Beta, exactly as it does for Alpha.

## Actual result

- The "Billable activities" section shows **"No data to display"** — no checkboxes at all — even though Beta genuinely has 2 enabled activities.
- **Root cause, source-confirmed**: `app/controllers/rf_organizations_controller.rb:344-346`:
  ```ruby
  @billable_activities_by_project = @prepaid_rows.each_with_object({}) do |row, hash|
    hash[row[:project].id] = TimeEntryActivity.available_activities(row[:project])
  end
  ```
  `@billable_activities_by_project` is only populated for projects that already appear in `@prepaid_rows` — i.e. projects that already have at least one `Helpdesk::PrepaidSupportHour` row (an existing plan). It is never populated for a project that is merely *eligible* (`@prepaid_org_projects`, the list the dialog's own Project dropdown is built from) but has no plan yet. Before BUG-HLP-074 was fixed, this case was unreachable through the UI at all (no way to open the dialog for a brand-new project); now that the "Add service plan" button exists, this secondary gap is directly hit on the very first use of the new flow.
- Confirmed reproducible on two separate attempts (dialog re-opened both times, same result).

## Evidence

### Screenshot

![Billable activities shows No data to display for Beta](../../screenshots/BUG-HLP-076/beta-no-billable-activities.png)

### Retest screenshot

![Retest result - Design/Development checkboxes now show for Beta](../../screenshots/BUG-HLP-076/retest-2026-11-30-pass.png)

## Retest — 2026-11-30 (dev commit 253602d pulled)

**CONFIRMED FIXED.** Pulled commit `253602d` ("Show billable activities in the service plan dialog for a project with no plan yet"). Reopened the Edit service plan dialog for Helpdesk QA Beta (org "hello") — the Billable activities section now shows real "Design" and "Development" checkboxes, matching Beta's own enabled activities, instead of "No data to display".

### Console / log

- Source: `app/controllers/rf_organizations_controller.rb:344-346` (the `each_with_object` loop iterates `@prepaid_rows`, not `@prepaid_org_projects`/`@prepaid_can_manage`-eligible projects).
- Live repro: fresh org "Fresh Retest Org" (id 6, local DB), customer linked to Helpdesk QA Beta, zero prior `PrepaidSupportHour` rows anywhere for this org. Beta's own `/projects/helpdesk-qa-beta/settings/activities` shows Design + Development both checked/active.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): —
