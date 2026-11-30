# Bug Report

- Bug ID: BUG-HLP-074
- Production Redmine Issue ID: #129834
- Title: BUG-HLP-074: No UI path exists to create an organization's first-ever service plan
- Redmine version: 6.0-bookworm
- Plugin name: redmineflux_helpdesk
- Plugin version: development branch, commit f4c88a6
- Environment: Local Docker `helpdesk-redmine6` (localhost:3019)
- Browser: Chromium (Playwright MCP)
- User role: Admin
- Date: 2026-11-30

## Steps to reproduce

1. Create a fresh project, enable the Helpdesk module on it (e.g. "Helpdesk QA Gamma").
2. Take an organization that is eligible to manage this project (has at least one `RfProjectCustomer` link there, e.g. org "test" linked to "Helpdesk QA Alpha" via an existing customer) but has **zero** `Helpdesk::PrepaidSupportHour` rows for any project yet — i.e. an organization that has never had a single service plan / contract before.
3. Open that organization's **Overview** tab. It shows a "No service plan yet" warning with an "Add service plan" link.
4. Click "Add service plan" — it navigates to `?tab=contracts` (Service plans tab).
5. On the Service plans tab, observe the empty state: "No prepaid hours set for <org>. Pick a project and add hours. Usage is then tracked against the tickets this organization's customers raise on it."
6. Look for any control — button, link, "+Add" — anywhere on this page (Service plans tab, Prepaid hours history tab, Overview tab) that opens the "service plan" dialog described in Feature #129811.

## Expected result

- Per Feature #129811 ("Helpdesk: Connected setup flow..."): "One dialog for service plan and prepaid hours ... Choosing a project fills the dialog with what it has now, so the same dialog edits an existing plan." This implies the same dialog must also be reachable to **create** a plan for the first time.
- The Overview tab's own "Add service plan" link, and the Service plans tab's own "Pick a project and add hours" hint, both imply a working entry point exists.

## Actual result

- No such control exists anywhere in the UI when the organization has zero existing service-plan cards. Source-confirmed: the contract-opening dialog's only trigger element in the entire codebase is `data-contract-open` on the per-project card's "Edit service plan" strip button (`app/views/rf_organizations/_tab_prepaid_support_hours.html.erb:152`), which is rendered only inside the `@prepaid_rows.any?` branch — i.e. only once at least one `PrepaidSupportHour` row already exists for the organization. The empty-state branch (`_tab_prepaid_support_hours.html.erb:159-169`) renders only descriptive text, no button, even when `@prepaid_can_manage` is `true` (confirmed live: org "test" has `eligible_project_ids_for` = `{1}` i.e. Helpdesk QA Alpha is a genuinely eligible project via its existing customer link, and `@prepaid_can_manage` is therefore `true`, yet there is still no way to open the dialog).
- The Overview tab's "Add service plan" link (`_tab_overview.html.erb:37`) just navigates to `?tab=contracts`, landing on the same dead-end empty state — it does not itself open the dialog.
- **Workaround exists only indirectly**: if the organization already has at least one OTHER project with an existing service plan, that project's own "Edit service plan" button opens a dialog whose Project dropdown lists every eligible project (not just the card's own project), so a plan for a second, not-yet-funded project can be created that way. But an organization with **zero** existing plans anywhere has no such card to click, and is completely stuck — the one documented path ("Add service plan" → empty-state hint) leads nowhere actionable.

## Evidence

### Screenshot

![No add button on empty Service plans tab](../../screenshots/BUG-HLP-074/no-add-button-service-plans-tab.png)
![Overview's Add service plan link leads to the same dead end](../../screenshots/BUG-HLP-074/overview-add-service-plan-link.png)

### Retest screenshot

![Retest result - Add service plan button now present](../../screenshots/BUG-HLP-074/retest-2026-11-30-pass.png)

## Retest — 2026-11-30 (dev commit 594244b pulled)

**CONFIRMED FIXED.** Pulled commit `594244b` ("Add an 'Add service plan' button when an organization has no plan yet") and `3f65376` (release-notes cleanup, filed separately as a chat note, not a bug). Built a fresh fixture (new organization + a customer linked to Helpdesk QA Alpha, zero plans anywhere — the exact repro condition) and confirmed:

- The Service plans tab's empty state now shows a genuine "+ Add service plan" button.
- Clicking it opens the service-plan dialog, correctly pre-filled (Project = Alpha, "1 customer(s) following the package").
- Picking a package + entering hours and saving creates the plan; the card then renders correctly.

**One residual nuance, not treated as a new bug**: saving the dialog with "Hours to add" left at 0 creates the underlying `OrgSupportPackage` record but no `PrepaidSupportHour` row, so no card renders and the admin lands back at the same empty state with no visible confirmation anything happened. The field is labeled "optional" but is effectively required for the card to appear on a first save. Minor UX rough edge, flagged to the developer as an FYI, not re-opened as a defect.

### Console / log

- Source trace: `app/controllers/rf_organizations_controller.rb:397-414` (`load_prepaid_manageable_projects`), `app/views/rf_organizations/_tab_prepaid_support_hours.html.erb:59-169`, `app/views/rf_organizations/_contract_modal.html.erb:147` (`data-contract-open` is the only trigger selector), `app/views/rf_organizations/_tab_overview.html.erb:35-38`.
- Live confirmation command: `Helpdesk::OrgSupportPackage.eligible_project_ids_for(RfOrganization.find(3))` → `#<Set: {1}>` (Alpha genuinely eligible), `Helpdesk::PrepaidSupportHour.where(rf_organization_id: 3).count` → `0` (zero existing plans) — exactly the `@prepaid_can_manage == true` + `@prepaid_rows.empty?` combination that has no UI trigger.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): —
