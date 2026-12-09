# Bug Report

- Bug ID: BUG-HLP-081
- Production Redmine Issue ID: #131241
- Title: BUG-HLP-081: Service Plan dialog's validation errors render as a full-page flash banner after a complete page reload, destroying all previously-entered dialog state
- Redmine version: 6.0-bookworm
- Plugin name: redmineflux_helpdesk
- Plugin version: development branch, commit 192b215
- Environment: Local Docker `helpdesk-redmine6` (localhost:3019)
- Browser: Chromium (Playwright MCP)
- User role: Admin
- Date: 2026-12-09

## Steps to reproduce

1. Open an organization's Service plans tab, click **Add service plan** (or **Edit service plan**).
2. Select a Support Package, check a billable activity, enter **Hours to add** = `-99999` (or any value the backend rejects), and leave **Comment** blank.
3. Click **Save service plan**.

## Expected result

- An inline validation error should appear **inside the still-open dialog**, next to or above the relevant field, without the page reloading and without losing anything else the admin already entered (package, billable activities, hours, comment).

## Actual result

- The whole page reloads (full navigation, not AJAX) and a red error banner — "⚠ Comment cannot be blank" — appears at the **top of the page**, outside and above the organization panel, not inside the modal.
- The modal itself is completely gone after the reload — every previously-entered field (selected package, checked billable activities, the Hours value, any partially-typed Comment) is lost. The admin must reopen the dialog and re-enter everything from scratch, with no indication of which field originally failed beyond the one line in the page banner.
- **Root cause, source-confirmed**: the dialog's form (`app/views/rf_organizations/_contract_modal.html.erb:32`, `form_tag rf_helpdesk_prepaid_contract_path, method: :post, ...`) is a genuine full-page POST, not an AJAX submission. Its handler, `RfHelpdeskPrepaidSupportHoursController#contract` (`app/controllers/rf_helpdesk_prepaid_support_hours_controller.rb`), accumulates validation failures into an `errors` array and, when non-empty, does:
  ```
  flash[:error] = RedminefluxHelpdesk::FlashErrors.lines(errors.uniq)
  redirect_to return_path
  ```
  — a standard Rails `redirect_to`, which forces a full new page load and renders the flash using core Redmine's page-level flash partial, with no mechanism to reopen the modal or repopulate its fields from the rejected submission.
- This is the **same architectural pattern already fixed for ticket replies in BUG-HLP-078** (a plugin-authored `form.submit()`/`form_tag` full-page POST instead of AJAX) — except BUG-HLP-078's fix only addressed the spurious "Leave site?" browser warning on the reply form; it did not touch this Service Plan dialog, which has its own separate, still-broken full-page-submission flow with the same class of problem plus full state loss on top.

## Evidence

### Screenshot

![Validation error "Comment cannot be blank" shown as a full-page banner after reload, modal gone, all fields reset](../../screenshots/BUG-HLP-081/error-shown-on-page-not-in-modal.png)

### Retest screenshot (fill after fix is verified)

![Retest result](../../screenshots/BUG-HLP-081/retest-yyyy-mm-dd-pass.png)

### Console / log

- Source: `app/views/rf_organizations/_contract_modal.html.erb:32` (`form_tag rf_helpdesk_prepaid_contract_path, method: :post`); `app/controllers/rf_helpdesk_prepaid_support_hours_controller.rb` `contract` action — on any validation failure, sets `flash[:error]` and does `redirect_to return_path` (full page redirect), never re-renders the modal with the submitted values.
- Live repro: org "test2" (id 8), package "test" selected, Hours = -99999, Comment left blank — page reloaded, banner "Comment cannot be blank" shown at page top, modal closed, all fields cleared.

## Retest — 2026-12-09

- **Result: FIXED.** Dev fixed and pushed to `development` branch, commit `13475d0` (per production issue #131241 journal). Same pull/restart as BUG-HLP-079/080; retested live via Playwright MCP against `helpdesk-redmine6` (localhost:3019), admin role.
- Org "Automation No-Service-Plan Org" (id 26) → Add service plan → selected package "Standard Support" (auto-filled Hours=50, Comment="Standard hours of Standard Support" per BUG-HLP-080's own fix) → manually overwrote Hours to add with `-99999` → clicked **Save service plan**.
- **Observed**: page URL stayed on `/rf_organizations/26?tab=contracts` (no full-page redirect/reload). The dialog stayed open with an inline `alert` box rendered **inside the dialog**, above the form fields, reading: *"Hour cannot be subtracted: reducing by 99999.0h would make the budget negative (current approved: 0.0h)"*.
- **All dialog state was preserved** after the refused save: Project, Support Package ("Standard Support"), "When hours run out", Hours to add (still showed the submitted `-99999`), and Comment (still showed "Standard hours of Standard Support") — nothing was cleared or reset.
- Matches the dev's own fix description verbatim — no full-page reload, inline red box inside the dialog, state preserved. Cancelled the dialog afterward without saving (no fixture pollution).

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): — (related architectural pattern to BUG-HLP-078, which is already closed and does not cover this dialog)
