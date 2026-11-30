# Bug Report

- Bug ID: BUG-HLP-077
- Production Redmine Issue ID: #130142
- Title: BUG-HLP-077: A customer with no project access row is invisible on the organization's own Customers tab, even though they genuinely belong to it
- Redmine version: 6.0-bookworm
- Plugin name: redmineflux_helpdesk
- Plugin version: development branch, commit 3f65376
- Environment: Local Docker `helpdesk-redmine6` (localhost:3019)
- Browser: Chromium (Playwright MCP)
- User role: Admin
- Date: 2026-11-30

## Steps to reproduce

1. Go to New Customer (`/rf_customers/new`).
2. Fill Login/First name/Last name/Email/Password/Confirmation, pick an Organization.
3. Delete the default (empty) Project access row so no project is selected at all — the form's own hint text explicitly allows this: "Leave empty to create the account without project access."
4. Click Create. The customer is created successfully and appears in the global Customers list (`/rf_helpdesk/customers`) with the organization correctly assigned.
5. Open that organization's **Customers** tab.

## Expected result

- The organization's Customers tab should show this customer — they genuinely belong to the organization (`rf_organization_id` set), and the New Customer form itself explicitly supports creating an account "without project access" as a valid state, not an error condition.

## Actual result

- The customer does **not** appear on the organization's Customers tab at all — the table is driven entirely by `@org_links` (`RfProjectCustomer` rows, i.e. project-access rows), confirmed from the view's own code comment: "Customers tab: the customers of this organization, **one row per project they can raise tickets on**" (`app/views/rf_organizations/_tab_customers.html.erb:2-4`). A customer who belongs to the organization but has zero project-access rows has no row to appear as, so they are silently invisible on this screen — the admin has no way to discover such a customer exists under this organization except by going to the global Customers list and checking each one's Organization field manually.
- Live-confirmed: customer `noproject.customer` (id 36), `rf_organization_id = 5` ("hello"), `RfProjectCustomer.where(customer_id: 36)` returns `[]`. The organization's Customers tab shows only the one other customer that does have a project row; `noproject.customer` is absent.
- This directly matches the user's own first-reported observation this session ("customer organization ke customer tab me nahi dikha"), which an earlier retest (with a customer that DID have a project row) had failed to reproduce — this isolates the real trigger condition precisely: it's specific to a customer with zero project-access rows, not a general display/refresh issue.

## Evidence

### Screenshot

![Customers tab missing the org-only customer](../../screenshots/BUG-HLP-077/customer-without-project-missing.png)

### Retest screenshot

![Retest result - org-only customer now shows with "No project access"](../../screenshots/BUG-HLP-077/retest-2026-11-30-pass.png)

## Retest — 2026-11-30 (dev commit b7c71e6 pulled)

**CONFIRMED FIXED.** Pulled commit `b7c71e6` ("Show a customer on their organization's Customers tab even without project access"). Created a fresh customer with organization "hello" selected and zero project-access rows — the org's Customers tab now shows this customer with Project/SLA/Support Level as "—" and "SLA from" reading "No project access", instead of being silently omitted.

### Console / log

- Source: `app/views/rf_organizations/_tab_customers.html.erb:2-4, 18` (`<% if @org_links.any? %>` — `@org_links` sourced from `RfProjectCustomer`, never from `User.where(rf_organization_id: ...)` directly).
- Live repro: `User.find_by(login: 'noproject.customer').rf_organization_id` → `5`; `RfProjectCustomer.where(customer_id: 36)` → `[]`.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): —
