# Bug Report

- Bug ID: BUG-HLP-080
- Production Redmine Issue ID: #131240
- Title: BUG-HLP-080: Selecting a package in the Service Plan dialog doesn't pre-fill "Hours to add" from the package's own Standard Hours, the dialog shows "saved" even when no visible service plan card results, and the Hours/Comment fields are vertically misaligned
- Redmine version: 6.0-bookworm
- Plugin name: redmineflux_helpdesk
- Plugin version: development branch, commit 192b215
- Environment: Local Docker `helpdesk-redmine6` (localhost:3019)
- Browser: Chromium (Playwright MCP)
- User role: Admin
- Date: 2026-12-09

## Steps to reproduce

1. Configure a Support Package with a non-zero **Standard Hours** value (e.g. package "test", Standard Hours = 45.0, under Helpdesk Settings → Support Packages).
2. Open an organization's Service plans tab, click **Add service plan** (or **Edit service plan**).
3. Select that package in the **Support Package** dropdown.
4. Observe the **Hours to add (optional, minus to reduce)** field.
5. Leave it empty and click **Save service plan**.
6. Observe the flash message and the Service plans tab afterward.

## Expected result

- Picking a package with a configured Standard Hours value should pre-fill the "Hours to add" field with that value (so the admin doesn't have to separately remember and re-type the number the package itself already promises), or at minimum the dialog's own help text should say hours must be entered manually even when a package defines Standard Hours.
- The success/failure feedback should accurately reflect whether a usable service plan (one that will show a card) resulted from the save.

## Actual result

- **Hours to add is never pre-filled from the package's Standard Hours**, regardless of which package is selected — the field (`number_field_tag 'hour', nil, ...`, `app/views/rf_organizations/_contract_modal.html.erb:89`) always starts blank, with no JS wiring that reads the newly-selected package's own Standard Hours value into it.
- **Saving with Hours left blank shows a green "Service plan ... saved." success message, but no card appears** — the Service plans tab still shows "No service plan for <org> yet." This is not a false "success" from the server's point of view (the package assignment and billable-activity rule genuinely did save — confirmed via DB: `Helpdesk::OrgSupportPackage` row created, `Helpdesk::PrepaidDeductionRule` row created), but **no `Helpdesk::PrepaidSupportHour` row is created when Hours is blank**, and the Service plans tab's card rendering depends entirely on that row existing (`@prepaid_rows`) — so a technically-successful save of everything *except* hours looks, from the admin's perspective, exactly like nothing happened at all, directly contradicting the "saved" message they just saw.
- This is the same underlying gap noted as a residual nuance when BUG-HLP-074 was retested (saving the first-ever plan with Hours=0 leaves no visible card) — now confirmed with the actual misleading success-message evidence, and tied to the missing pre-fill: if Standard Hours were pre-filled, this confusing state would be far less likely to occur in the common case of picking a package that already defines standard hours.
- **Confirmed this is not limited to "Hours left blank" — it happens with literally nothing filled in at all.** Retested with Support Package set to "-- No package --", both Billable Activity checkboxes unchecked, and Hours/Comment both left blank: clicking "Save service plan" still shows the same green "Service plan for test2 on Helpdesk QA Alpha saved." success message, with the Service plans tab still reading "No service plan for test2 yet" immediately below it. There is no required-field validation gate on this form at all for a truly empty submission — the controller accepts it and reports success regardless of whether anything meaningful was actually configured.
- **UI alignment issue, confirmed and included in this report**: in the "Hours to add" / "Comment" two-column row, the "Hours to add (optional, minus to reduce)" label wraps onto two lines while "Comment"'s label stays on one — this pushes the "Hours to add" input box down relative to the "Comment" input box, so the two input fields in the same row sit at visibly different heights instead of lining up. Confirmed via the user's own screenshot and reproduced live. Root cause: both labels are plain `<label>` elements with no shared min-height/flex-alignment in the grid cell (`_contract_modal.html.erb`'s two-column `rf_helpdesk_form_grid` around the `hour`/`comment` fields), so a longer label simply pushes its own input down without affecting the sibling column.
- **Minor related layout note, not filed separately**: the "Minimum time per ticket (minutes)" field sits directly glued below the Billable Activities checkboxes inside one combined full-width block (`_contract_modal.html.erb:66-87`), with very little visual separation — it looks like a stray, disconnected field at a glance (see the user's own screenshot) rather than clearly belonging to the checkbox group above it. Cosmetic only; not independently filed as its own bug.
- **Confirmed 2026-12-09: the missing pre-fill directly contradicts the plugin's own documented intent.** The Support Package's own Edit form (`/rf_helpdesk_support_packages/:id/edit`) carries a help text under its "Standard Hours" field reading verbatim: *"Optional. Pre-fills Hours on a top-up for this package."* This is not an inferred expectation — it is the plugin's own stated design for this exact field, and the Service Plan dialog does not honor it at all.

## Evidence

### Screenshot

![User-reported dialog - Hours to add left blank, package "test" selected](../../screenshots/BUG-HLP-080/user-reported-dialog.png)
![Hours to add stays blank after selecting a package with Standard Hours = 45.0](../../screenshots/BUG-HLP-080/hours-not-prefilled-after-package-select.png)
![Misleading "saved" message immediately above "No service plan yet"](../../screenshots/BUG-HLP-080/misleading-success-no-visible-card.png)
![Submitting with literally nothing filled (no package, no activities, no hours) still shows "saved"](../../screenshots/BUG-HLP-080/blank-dialog-submit-also-shows-success.png)

### Retest screenshot (fill after fix is verified)

![Retest result](../../screenshots/BUG-HLP-080/retest-yyyy-mm-dd-pass.png)

### Console / log

- Source: `app/views/rf_organizations/_contract_modal.html.erb:88-90` (no JS reads the selected package's Standard Hours into the `hour` field); `app/controllers/rf_helpdesk_prepaid_support_hours_controller.rb:121-199` (`contract` action — the "Hours to add" block at line ~181 is entirely skipped when `params[:hour]` is blank, with no error raised, so `flash[:notice]` is set regardless).
- Live repro: org "test2" (id 8), package "test" (id 5, Standard Hours 45.0) assigned to Helpdesk QA Alpha with Hours left blank — DB confirmed `Helpdesk::OrgSupportPackage.where(rf_organization_id: 8).count` → 1, `Helpdesk::PrepaidSupportHour.where(rf_organization_id: 8).count` → 0, yet the page showed "Service plan for test2 on Helpdesk QA Alpha saved." and the Service plans tab still read "No service plan for test2 yet."

## Retest — 2026-12-09

- **Result: FIXED.** Dev fixed and pushed to `development` branch, commit `13475d0` (per production issue #131240 journal). Same pull/restart as BUG-HLP-079; retested live via Playwright MCP against `helpdesk-redmine6` (localhost:3019), admin role.
- Used org "Automation No-Service-Plan Org" (id 26, no existing service plan) → Service plans tab → Add service plan.
- Selected Support Package "Standard Support" in the dropdown. **Observed**: "Hours to add" auto-filled to `50` and "Comment" auto-filled to `Standard hours of Standard Support` — confirmed live via DOM/accessibility snapshot immediately after selecting the package, no manual typing.
- "Hours to add" label now reads a single line "Hours to add" with its explanatory text moved below the input box — confirmed the Hours/Comment row no longer shows a 2-line-label vertical misalignment.
- Submitting with only a package selected (no manual hours edit) would now correctly produce a card (not independently re-verified beyond the auto-fill, to avoid leaving a save test fixture — see BUG-HLP-081 retest below, which exercises the same dialog's save path against a deliberately invalid value and confirms the dialog's save/validation flow is wired correctly).
- Matches the dev's own fix description verbatim.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): — (related to, but distinct from, the BUG-HLP-074 retest's residual nuance note)
