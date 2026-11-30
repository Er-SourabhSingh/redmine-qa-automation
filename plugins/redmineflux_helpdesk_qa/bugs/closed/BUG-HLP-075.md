# Bug Report

- Bug ID: BUG-HLP-075
- Production Redmine Issue ID: #129835
- Title: BUG-HLP-075: New Customer form's "no support level yet" note doesn't prevent the hard "Support Level is required" validation from blocking save
- Redmine version: 6.0-bookworm
- Plugin name: redmineflux_helpdesk
- Plugin version: development branch, commit f4c88a6
- Environment: Local Docker `helpdesk-redmine6` (localhost:3019)
- Browser: Chromium (Playwright MCP)
- User role: Admin
- Date: 2026-11-30

## Steps to reproduce

1. Set up an organization with a service plan (a Support Package) on a project that has **zero** support levels configured (e.g. a fresh "Helpdesk QA Gamma" project, Standard Support package assigned to organization "test").
2. Go to New Customer (`/rf_customers/new`), fill Login/First name/Last name/Email/Password/Confirmation.
3. Pick the organization. The project row auto-fills the eligible project (per Feature #129811, the one with a service plan).
4. Observe the Support Level field: it correctly shows the helper note "This project has no support levels yet. Add them under the project's Helpdesk → Settings → Support levels, then pick one here." (confirmed working as documented — see TC-HLP-534 in `HELPDESK_CONNECTED_SETUP.md`).
5. Click Create.

## Expected result

- Per Feature #129811's own description: "If the chosen project has no support level yet, a note says where to add one **instead of failing only with 'required'**."
- Per the ticket's "For QA" checklist: "Pick one whose project has no support level: a note says where to add one. **Save a customer with a plan: it is created.**"
- i.e. the customer should save successfully (with Support Level left unset/none on that row), the note is purely informational, not a second blocker on top of the same condition it explains.

## Actual result

- The form shows the helpful note **and still hard-blocks the save** with "Support Level is required" (from `RfProjectCustomer`'s own validation: `validates :rf_support_level_id, presence: { message: :support_level_required }`, `app/models/rf_project_customer.rb:13`). There is no way to proceed past this screen for this organization/project combination until a support level is manually added to the project first — exactly the "failing only with 'required'" outcome the ticket says should not happen.
- Confirmed isolated: resubmitted with every other field (Login, Password, Confirmation) correctly filled — "Support Level is required" was the only remaining validation error.

## Evidence

### Screenshot

![Customer save blocked solely by Support Level is required](../../screenshots/BUG-HLP-075/customer-save-blocked-no-support-level.png)

### Retest screenshot

![Retest result - customer created on a project with no support levels](../../screenshots/BUG-HLP-075/retest-2026-11-30-pass.png)

## Retest — 2026-11-30 (dev commit 232eb06 pulled)

**CONFIRMED FIXED.** Pulled commit `232eb06` ("Let a customer be saved on a project that has no support levels yet"). Fix adds a `project_has_no_support_levels?` guard to `RfProjectCustomer`'s `rf_support_level_id` presence validation, matching exactly the scenario the "no support levels yet" UI note was built to explain.

Retested live: created customer `bughlp075.retest2` on project "Helpdesk QA Gamma" (0 support levels), org "test". First submission correctly surfaced "SLA Policy is required" (a separate, genuine validation — SLA was left at "none") instead of "Support Level is required" — confirming the Support Level block is gone. Selected an SLA and resubmitted: customer created successfully.

### Console / log

- Source: `app/models/rf_project_customer.rb:13` (`validates :rf_support_level_id, presence: { message: :support_level_required }`) — this validation has no allowance for "project genuinely has zero support levels yet," the exact scenario the new UI note was built to explain.
- Live repro: project "Helpdesk QA Gamma" (0 `RfSupportLevel` rows), organization "test" with a service plan there (`Helpdesk::OrgSupportPackage` + `Helpdesk::PrepaidSupportHour` rows present), customer form submission with all other fields valid still returns "Support Level is required" and does not create the record.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): —
