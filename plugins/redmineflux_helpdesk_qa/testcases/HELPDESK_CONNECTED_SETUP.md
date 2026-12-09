# Test Cases — Redmineflux Helpdesk — Connected Setup Flow (Global SLA, Service Plans, Guided Get Started)

> Source: Production Feature #129811 ("Helpdesk: Connected setup flow with global SLA, Service plans and guided Get started"), branch `development`, commits `ee1d86f` + `f4c88a6`. Covers: global SLA/holiday/product/organization creation, the removed project-level SLA tab + `MergeProjectSlasIntoGlobal` migration, the Organization page's 4 tabs, the merged Service Plan dialog, the "no package → Override" behavior, Customer-form auto-fill from a service plan, ticket SLA/level inheritance from the plan, the Get Started guide, and the `f4c88a6` permission-scoped Edit-service-plan-button visibility fix.

## Plugin
- Name: redmineflux_helpdesk
- Version: development branch, commit f4c88a6
- Redmine version: 6.0-bookworm (local helpdesk-redmine6, port 3019)
- Path: plugins/redmineflux_helpdesk_qa

---

## Positive Cases

---

### TC-HLP-527: Helpdesk Settings tabs — no Setup tab, correct tab set, SLA policies has no filter chips / no Applies-to column

**User Role:** Admin
**Priority:** High
**Precondition:** Logged in as Admin.

**Steps:**
1. Open Helpdesk Command Center → Settings (`/rf_helpdesk/setting`)
2. Observe the full list of settings tabs, in order
3. Open the SLA policies tab specifically and inspect the list page (filter area, table columns)

**Expected Result:**
- No "Setup" tab exists at all
- Tabs present: Holiday, Products, Email Configuration, Status Notifications, Canned Responses, Support Packages, SLA policies
- SLA policies list has no filter chips and no "Applies to" column

- **CONFIRMED LIVE 2026-11-30** (Local, helpdesk-redmine6, localhost:3019, admin, commit f4c88a6): **PASS.** Tab list is exactly Holiday, Products, Email Configuration, Status Notifications, Canned Responses, Support Packages, SLA policies — no Setup tab. SLA policies list columns are S.No/SLA Name/First Response Time/Resolution Time/Active/Action — no "Applies to" column, no filter chips (only a search box). SLA list also shows "Alpha Standard SLA" and "Beta Standard SLA" as ordinary global rows — confirms the pre-migration project SLAs merged in correctly (ties into TC-HLP-537).
- **REGRESSION-RETESTED LIVE 2026-12-09** (Local, helpdesk-redmine6, localhost:3019, admin, commit 13475d0): **PASS, no regression.** Tab list unchanged (Holiday/Products/Email Configuration/Status Notifications/Canned Responses/Support Packages/SLA policies). SLA policies tab re-confirmed: only a search box + Apply Filters/Clear (no chips), table columns exactly S.No/SLA Name/First Response Time/Resolution Time/Active/Action (no "Applies to"), rows unchanged (Alpha Standard SLA, Beta Standard SLA, QA Global SLA BUG-HLP-065 retest).

---

### TC-HLP-528: Project Helpdesk sidebar has no SLA item; old project SLA URL redirects into Settings > SLA policies; project Settings only has Products + Support Levels

**User Role:** Admin
**Priority:** High
**Precondition:** A helpdesk-enabled project (Helpdesk QA Alpha).

**Steps:**
1. Open the project's Helpdesk Command Center sidebar, inspect every item
2. Directly navigate to `/projects/helpdesk-qa-alpha/helpdesk/sla`
3. Open the project's own Settings tabs, inspect the full tab list

**Expected Result:**
- No SLA item anywhere in the project Helpdesk sidebar
- The old project SLA URL lands on Settings > SLA policies (global), not a 404/error
- Project Settings shows only Products and Support Levels — no Holidays tab

- **CONFIRMED LIVE 2026-11-30** (Local, helpdesk-redmine6, localhost:3019, admin): **PASS.** Project Helpdesk rail is Dashboard/Tickets/Knowledge base/Organizations/Settings — no SLA item. `/projects/helpdesk-qa-alpha/helpdesk/sla` redirects to `/rf_helpdesk/setting?tab=global_slas`. Project's own Helpdesk Settings (`/projects/helpdesk-qa-alpha/helpdesk/settings`) shows exactly Products and Support Level — no Holidays tab.
- **REGRESSION-RETESTED LIVE 2026-12-09** (Local, helpdesk-redmine6, localhost:3019, admin, commit 13475d0): **PASS, no regression.** `/projects/helpdesk-qa-alpha/helpdesk/sla` still redirects cleanly to `/rf_helpdesk/setting?tab=global_slas` (no 404/error). Project Settings tab list re-confirmed as exactly Products + Support Level (no Holidays). Project rail (re-confirmed earlier this session during BUG-HLP-079 retest) remains Dashboard/Tickets/Knowledge base/Organization/Settings — no SLA item.

---

### TC-HLP-529: Get Started guide — 5 headings, 10 steps in dependency order, "Do first" labels, works at phone width

**User Role:** Admin
**Priority:** Medium
**Precondition:** Logged in as Admin.

**Steps:**
1. Open Help → Get started
2. Count headings and steps, check ordering and any "Do first" labels on steps that depend on an earlier one
3. Resize the browser to 390px width and re-check the same card

**Expected Result:**
- Exactly 5 headings: Foundation, What you offer, Service plan, People, Extras
- Exactly 10 steps total, in dependency order
- A step depending on an earlier undone step shows "Do first"
- Layout stays inside the screen at 390px width, nothing clipped/overlapping

- **CONFIRMED LIVE 2026-11-30** (Local, helpdesk-redmine6, localhost:3019, admin): **PASS** (4 of 5 criteria; "Do first" not exercised — see note). Exactly 5 headings (Foundation / What you offer / Service plan / People / Extras), exactly 10 steps, "7 of 10 done" progress shown, steps grouped in the documented dependency order. At 390px width the card stays fully inside the screen, checkmarks/numbers/buttons all legible, no clipping (screenshot confirms). **"Do first" not observed**: in this instance's current state none of the 3 remaining undone steps (Add holidays, List products, Create canned response) depends on another undone step, so the label never had a trigger condition to fire on — not a failure, just not exercised this pass; would need a state where an earlier-dependency step is deliberately left undone to confirm the label itself renders correctly.

---

### TC-HLP-530: Organization page has exactly 4 tabs; an organization with no service plan shows the warning on Overview

**User Role:** Admin
**Priority:** High
**Precondition:** Two organizations — one with an existing service plan, one freshly created with none.

**Steps:**
1. Open an organization with no service plan yet
2. Inspect the tab list and the Overview tab's content
3. Open an organization that does have a service plan and repeat

**Expected Result:**
- Tabs are exactly: Overview, Customers, Service plans, Prepaid hours history
- The no-plan organization's Overview shows a "No service plan yet" warning with a link to add one
- The with-plan organization's Overview does not show that warning

- **CONFIRMED LIVE 2026-11-30** (Local, helpdesk-redmine6, localhost:3019, admin): **PASS.** Org "Alpha Minimal Fields Test Org" (has a plan) shows exactly 4 tabs (Overview/Customers/Service plans/Prepaid hours history), Overview has no warning. Org "test" (no plan at the time of this check) showed: "No service plan yet. Customers of test get no package SLA until you add one." with an "Add service plan" link. **Caveat**: that link itself leads to a dead end — see BUG-HLP-074, found while following up on this exact link.
- **REGRESSION-RETESTED LIVE 2026-12-09** (Local, helpdesk-redmine6, localhost:3019, admin, commit 13475d0 — while retesting BUG-HLP-080/081): **PASS, no regression.** Org "Automation No-Service-Plan Org" (id 26, zero plans) showed exactly 4 tabs (Overview/Customers/Service plans/Prepaid hours history) and its Service plans tab correctly read "No service plan for Automation No-Service-Plan Org yet" with a working "Add service plan" button (BUG-HLP-074's fix still holding — no dead end this time).

---

### TC-HLP-531: Service plans tab shows one read-only card per project with package/SLA/hours/billable-activities detail and a customer-count strip

**User Role:** Admin
**Priority:** High
**Precondition:** An organization with a service plan on at least one project.

**Steps:**
1. Open the organization's Service plans tab
2. Inspect one project's card in detail

**Expected Result:**
- One card per project with a service plan
- Each card shows: package, SLA (from the package), standard hours, prepaid hours with a meter, what happens when hours run out, billable activities
- A strip reading "N customers follow this service plan" with one "Edit service plan" button

- **CONFIRMED LIVE 2026-11-30** (Local, helpdesk-redmine6, localhost:3019, admin): **PASS.** Alpha's card on "Alpha Minimal Fields Test Org" shows every documented field exactly: Package (Standard Support), SLA (from package) (QA Global SLA BUG-HLP-065 retest), Standard hours (50), Prepaid hours (14.33 of 15h left, with a percent-used meter image), When hours run out (Soft — allow overage), Billable activities (Development · min 30m), and the strip "6 customer(s) follow this service plan." + "Edit service plan" button. Note: BUG-HLP-074 affects only the *first* plan for an org with zero plans anywhere — once at least one card exists (as here), creating a plan for a *second* project via this same card's dialog works correctly (used this exact path for TC-HLP-536's Beta fixture).
- **RETESTED LIVE 2026-11-30 (post-fix, dev commit 594244b pulled, BUG-HLP-074 CONFIRMED FIXED and closed):** fresh org ("BUG-HLP-074 Retest Org") + a customer linked to Alpha, zero plans anywhere — the Service plans tab's empty state now shows a genuine "+ Add service plan" button (previously none existed at all). Clicked it, dialog opened correctly pre-filled (Project = Alpha, "1 customer(s) following the package"), picked Standard Support + 10 hours, Saved — the card appeared correctly. **One residual nuance, not re-opened as a new bug**: saving the dialog with Hours left at 0 creates the `OrgSupportPackage` record but no `PrepaidSupportHour` row, so no card renders yet and the admin is left back at the exact same empty state with no visible confirmation anything happened — the fix's own flow nudges toward entering hours on the first save (the field is "optional" by label but effectively required for the card to appear), which is a minor UX rough edge worth a developer FYI but not a functional defect on its own. Production #129834 moved Done/100%.

---

### TC-HLP-532: Edit service plan dialog — change package/limit/billable activities, add hours with a comment, apply to existing customers, Save updates card + Customers tab + history

**User Role:** Admin
**Priority:** High
**Precondition:** An organization with an existing service plan and at least one customer following it.

**Steps:**
1. Click "Edit service plan" on a project's card
2. Change the package, the enforcement limit/mode, tick some billable activities, add hours with a comment, tick "Apply the package SLA to existing customers"
3. Save
4. Re-check the card, the Customers tab, and the Prepaid hours history

**Expected Result:**
- All fields save together, in one transaction
- The card reflects the new package/limit/billable activities/hours
- The Customers tab shows the updated SLA for customers the "apply to existing customers" tick covered
- Prepaid hours history shows the new hours entry with its comment

- **CONFIRMED LIVE 2026-11-30** (Local, helpdesk-redmine6, localhost:3019, admin): **PASS, with a genuinely-different SLA to make the test meaningful.** All 3 existing test packages (Standard Support, Premium Support QA Retest, API Test Package TC-API) happened to point to the *same* SLA, so switching between them alone wouldn't prove real propagation. Created a fresh "TC-HLP-532 Propagation Test Package" pointing to a distinct SLA ("Alpha Standard SLA"), assigned it to Alpha's plan with "Apply the package SLA to 6 existing customer(s) now" ticked, added +2h with a comment, Saved. Result: card updated to the new package/SLA/hours in one save; all 6 Alpha customers' "SLA" column changed from "QA Global SLA BUG-HLP-065 retest" to "Alpha Standard SLA" and "SLA from" correctly reads "Package: TC-HLP-532 Propagation Test Package"; Approved/Remaining totals updated (15→17h / 14.33→16.33h remaining) in the same save. **This is also the direct, concrete answer to "does the SLA work per the Support Package on the customer?" — yes, confirmed with a genuinely different SLA, not just a relabeled package pointing to the same one.**

---

### TC-HLP-533: Editing a plan to "no package" leaves customers' SLA untouched and marks them Override

**User Role:** Admin
**Priority:** High
**Precondition:** A project's service plan has a package assigned, with at least one customer following it (SLA currently package-driven).

**Steps:**
1. Note the customer's current SLA
2. Edit the service plan, choose "no package", Save
3. Re-check the customer's SLA and its "source" indicator

**Expected Result:**
- The customer keeps the exact same SLA they had before
- The customer's SLA is now marked as set individually ("Override"), not package-driven

- **CONFIRMED LIVE 2026-11-30** (Local, helpdesk-redmine6, localhost:3019, admin): **PASS.** Changed Alpha's plan package to "-- No package --" and saved. All 6 affected customers kept their exact SLA ("Alpha Standard SLA", unchanged) and the "SLA from" column changed to "Set individually (Override)". **Minor note, not a bug**: once customers are in Override, re-selecting the same original package on the plan doesn't auto-restore them to package-driven (the "Apply to existing customers" checkbox only appears when actually changing to a *different* package than currently set) — a customer's own Edit form has an "Override with a different SLA" control for the reverse direction, consistent with the ticket's description that Override is a deliberate, sticky per-customer state, not something a plan edit silently undoes.
- **REGRESSION-RETESTED LIVE 2026-12-09** (Local, helpdesk-redmine6, localhost:3019, admin): **PASS, no regression.** Built a fresh second project card for this exact purpose (org 1's Helpdesk QA Beta, package "Standard Support", also used for TC-536 below) with Delta Customer following it ("QA Global SLA BUG-HLP-065 retest" / "AB-L1" / source "Package: Standard Support"). Changed Beta's plan package to "-- No package --" and saved — Delta Customer's row kept the exact same SLA ("QA Global SLA BUG-HLP-065 retest", unchanged) and Support Level ("AB-L1", unchanged), "SLA from" changed to "Set individually (Override)", exactly matching the original finding. Beta's card itself correctly showed "No package: customers here have no package SLA." with Package/SLA/Standard hours all "—" (a real pre-existing plan losing its package shows honest placeholders — distinct from BUG-HLP-080's gap, where a plan with *no PrepaidSupportHour row ever created* shows no card at all). Restored Beta's package back to "Standard Support" afterward for fixture hygiene.

---

### TC-HLP-534: New customer form auto-fills project/SLA/support level from the organization's service plan; missing-support-level project shows a note instead of a bare validation failure

**User Role:** Admin
**Priority:** High
**Precondition:** One organization with a service plan on a project that has support levels configured; one organization with a service plan on a project that has zero support levels configured.

**Steps:**
1. Create a new customer, pick the organization with a fully-configured service plan
2. Observe the auto-filled project row, SLA and support level
3. Create a second new customer, pick the organization whose project has no support level
4. Save both customers

**Expected Result:**
- Step 2: project row is added automatically; SLA comes from the package; the lowest support level of the project is pre-selected
- Step 3: a note explains where to add a support level, instead of just a bare "required" validation error
- Both customers save successfully (the first one; the second once a support level is added or acknowledged per the note's guidance)

- **CONFIRMED LIVE 2026-11-30** (Local, helpdesk-redmine6, localhost:3019, admin): **PASS on the auto-fill (step 2); FAIL on the "it is created" part of step 3 — see BUG-HLP-075.** Auto-fill: picking "Alpha Minimal Fields Test Org" auto-added the Alpha project row with SLA locked to "Alpha Standard SLA" (disabled dropdown, "Override with a different SLA" button to unlock it) and Support Level pre-selected to "L1" — exactly as documented; this also resolved an earlier open question about why a locked SLA dropdown only showed 2 options (by design, matching the Help doc's own "locked... Override only for a negotiated exception" wording). Missing-support-level case: built a fixture (new project "Helpdesk QA Gamma", 0 support levels, a service plan from org "test" assigned there — blocked from the normal UI path by BUG-HLP-074, so the plan itself was seeded directly via `Helpdesk::OrgSupportPackage`/`Helpdesk::PrepaidSupportHour` records) — picking that org auto-selected Gamma and showed the exact documented note ("This project has no support levels yet. Add them under the project's Helpdesk → Settings → Support levels, then pick one here."). But submitting with every other field valid (Login/Password/Confirmation filled) still failed with "Support Level is required" — the save is genuinely blocked, contradicting the ticket's own "Save a customer with a plan: it is created." Filed as **BUG-HLP-075**.

---

### TC-HLP-535: A ticket created by a service-plan customer inherits the plan's SLA and support level — directly answers "does the SLA work per the Support Package on the customer?"

**User Role:** Customer (a customer whose project access comes from an organization's service plan)
**Priority:** Critical
**Precondition:** A customer whose project row's SLA/level come from the org's service plan (per TC-HLP-534).

**Steps:**
1. Log in as that customer, raise a new ticket on the covered project
2. Check the ticket's assigned SLA and Support Level against the service plan's package

**Expected Result:**
- The ticket is assigned the exact SLA the service plan's package guarantees
- The ticket is assigned the exact Support Level that was pre-selected on the customer's project row
- Confirms the ticket description/journal's explicit claim: "the SLA comes from the package" and "it gets the plan's SLA and level"

- **CONFIRMED LIVE 2026-11-30** (Local, helpdesk-redmine6, localhost:3019; ticket created as `alpha.customer` via a real login, then assigned as admin): **PASS — direct, concrete confirmation.** Logged in as `alpha.customer` (real session, not a rails-runner script — the earlier HD-5 methodology lesson applied here too, since SLA-timer start is itself `User.current`-sensitive) and raised ticket #40 on Helpdesk QA Alpha. **Key finding along the way**: a fresh ticket has *no* SLA status row at all until its *first assignment* — `rf_issue_sla_statuses` is genuinely empty for an unassigned ticket (confirmed via DB, not a bug: `issue_patch.rb`'s own comment explains the SLA timer starts on first assignment, not creation). Assigned #40 to an agent who does **not** hold Alpha's L1 support level first (Autumn Grace) — this correctly triggered the documented "Support Level Mismatch" confirmation dialog ("This ticket requires Support Level 'L1', but the selected agent holds no Support Level on this project"), itself independent confirmation the ticket carries the plan's L1 requirement. Re-assigned instead to Luna Blossom (who does hold L1) — saved cleanly. Resulting `rf_issue_sla_statuses` row: `rf_sla_id` → "Alpha Standard SLA", `current_support_level_id` → "L1" — exactly the service plan's current package SLA and the customer's pre-selected level. **This is the strongest, most direct piece of evidence in this whole suite that the Support Package's SLA genuinely governs the customer's tickets.**
- **REGRESSION-RETESTED LIVE 2026-12-09** (Local, helpdesk-redmine6, localhost:3019, admin): **PASS, no regression.** Reused ticket #40 (still "New", still assigned to Luna Blossom from the original run) and re-checked its SLA Information tab: SLA Overview row reads Organization "Alpha Minimal Fields Test Org", SLA Policy "Alpha Standard SLA", Support Level "L1", Current Assignee "Luna Blossom" — byte-for-byte unchanged from the original finding, confirming the inheritance has held stable across 9 days and the Connected Setup Flow changes.

---

### TC-HLP-536: "Edit service plan" button is hidden on a project the viewing user cannot manage (commit f4c88a6)

**User Role:** A non-Admin agent/manager role with `manage_helpdesk` on only one of an organization's two linked projects
**Priority:** Medium
**Precondition:** An organization with service plans on two projects; the test user has manage rights on only one.

**Steps:**
1. Log in as that restricted user
2. Open the organization's Service plans tab
3. Inspect both project cards

**Expected Result:**
- The card for the project the user can manage shows "Edit service plan"
- The card for the project the user cannot manage does NOT show "Edit service plan" (button hidden, not just disabled)

- **CONFIRMED LIVE 2026-11-30** (Local, helpdesk-redmine6, localhost:3019; `luna.blossom`, Agent role with `manage_helpdesk` on Alpha only, not Beta): **PASS, stricter than the stated expectation (not a bug).** Set up a second plan for "Alpha Minimal Fields Test Org" on Beta (Standard Support package) so the org genuinely has two project cards. Logged in as `luna.blossom` and opened the org's Service plans tab: **only the Alpha card rendered at all** — Beta's card (and therefore its "Edit service plan" button) doesn't appear in the page, rather than appearing read-only without the button. This satisfies commit f4c88a6's intent (no unauthorized edit entry point) even more completely than hiding just the button would.
- **REGRESSION-RETESTED LIVE 2026-12-09** (Local, helpdesk-redmine6, localhost:3019): **PASS, no regression.** The original Beta-plan fixture no longer existed on org 1 (only the Alpha card remained, confirmed identically for both `luna.blossom` and admin), so a fresh Beta plan was rebuilt (package "Standard Support", via the Alpha card's own "Edit service plan" dialog — its Project dropdown also offers Beta, confirming this single button is the current entry point for adding a plan to *any* of the org's linked projects, not just editing the one it's attached to; there is no separate standalone "Add" control once at least one plan already exists). With both cards genuinely present, `luna.blossom` again saw only the Alpha card — Beta remained completely absent, matching the original finding exactly.

---

## Negative / Edge Cases

---

### TC-HLP-537: Pre-existing project-level SLAs survive the `MergeProjectSlasIntoGlobal` migration and remain selectable as global SLAs (regression check, already partially confirmed via BUG-HLP-065 closure)

**User Role:** Admin
**Priority:** High
**Precondition:** The migration has already run on this instance (confirmed as part of BUG-HLP-065's retest, 2026-11-30).

**Steps:**
1. Open Settings > SLA policies, list all SLAs
2. Pick a few that are known to have originally been project-scoped SLAs before the migration
3. Confirm they're selectable in the Service plan dialog's package/SLA fields like any other global SLA

**Expected Result:**
- No SLA was lost in the merge
- Former project-scoped SLAs behave identically to natively-global ones going forward

- **CONFIRMED LIVE 2026-11-30** (Local, helpdesk-redmine6, localhost:3019, admin): **PASS.** Settings > SLA policies lists "Alpha Standard SLA" and "Beta Standard SLA" as ordinary active global rows (alongside natively-global ones like "QA Global SLA BUG-HLP-065 retest") — both names are exactly what the pre-migration project-scoped SLAs on Alpha/Beta were called in earlier sessions (see `HELPDESK_PREPAID_HOURS.md`'s BUG-HLP-065 history). They are freely selectable in the Support Package SLA field and the Edit Service Plan dialog like any other global SLA (used "Alpha Standard SLA" directly as the SLA for a brand-new test package in TC-HLP-532, with no special-casing). No evidence of any dropped or inaccessible former-project SLA.
- **REGRESSION-RETESTED LIVE 2026-12-09** (Local, helpdesk-redmine6, localhost:3019, admin): **PASS, no regression.** SLA policies list still shows "Alpha Standard SLA" and "Beta Standard SLA" as ordinary rows. Re-confirmed selectability directly on Support Package "test"'s own Edit form (`/rf_helpdesk_support_packages/5/edit`) — its SLA dropdown offers "Alpha Standard SLA" (currently selected, in force), "Beta Standard SLA", and "QA Global SLA BUG-HLP-065 retest", with no distinction from natively-global ones. **Bonus finding, directly relevant to BUG-HLP-080**: this same Edit form's "Standard Hours" field carries its own help text — *"Optional. Pre-fills Hours on a top-up for this package."* — the plugin's own documented intent explicitly promises the pre-fill BUG-HLP-080 found missing from the Service Plan dialog; folded into that bug as stronger evidence.

---

### TC-HLP-538: Service Plan dialog — Support Package selection pre-fills Hours, and a submission with nothing filled in is not accepted as a success

**User Role:** Admin
**Priority:** Medium
**Precondition:** A Support Package exists with a non-zero Standard Hours value (e.g. package "test", Standard Hours = 45.0).

**Steps:**
1. Open an organization's Service plans tab, click "Add service plan".
2. Select a Support Package that has a configured Standard Hours value; observe "Hours to add".
3. Leave Hours/Comment blank, set Support Package to "-- No package --", uncheck every Billable Activity, and click "Save service plan".
4. Observe the flash message and the Service plans tab afterward.

**Expected Result:**
- Selecting a package with a configured Standard Hours value pre-fills "Hours to add" with that value (or the dialog clearly states it must still be entered manually).
- A submission with nothing meaningfully configured (no package, no activities, no hours) is not reported as a success, and/or does not leave a misleading "saved" message when no service plan card actually results.

- **CONFIRMED LIVE 2026-12-09** (Local, helpdesk-redmine6, localhost:3019, admin): **FAIL — filed as BUG-HLP-080.** "Hours to add" never pre-fills from the selected package's Standard Hours (confirmed with package "test", Standard Hours 45.0 — field stayed blank). Saving with Hours left blank shows "Service plan ... saved." with no card appearing. Saving with literally nothing filled in (no package, no activities, no hours, no comment) still shows the identical "saved" message — no required-field validation gate on this form at all. Also confirmed in the same dialog: the "Hours to add"/"Comment" two-column row is vertically misaligned (Hours label wraps to 2 lines, pushing its input down relative to Comment's single-line label). All three findings folded into BUG-HLP-080 (production #131240).
- **RETESTED LIVE 2026-12-09 (same day, post-fix — dev commit 13475d0 pulled)**: **PASS — BUG-HLP-080 CONFIRMED FIXED and closed.** On org "Automation No-Service-Plan Org" (id 26, no existing plan), selecting Support Package "Standard Support" auto-filled "Hours to add" to `50` and "Comment" to `Standard hours of Standard Support` — confirmed live via accessibility snapshot immediately after selecting the package, no manual typing required. Label alignment also fixed (single-line "Hours to add" label, help text moved below the input). Production #131240 synced Done/100%.

---

### TC-HLP-539: Service Plan dialog — a validation error is shown inline in the dialog, not as a full-page reload that discards entered state

**User Role:** Admin
**Priority:** Medium
**Precondition:** An organization with at least one Support Package configured.

**Steps:**
1. Open an organization's Service plans tab, click "Add service plan".
2. Select a Support Package, check a billable activity, enter an invalid "Hours to add" (e.g. a large negative value), and leave Comment blank.
3. Click "Save service plan".

**Expected Result:**
- The resulting validation error appears inline inside the still-open dialog, without a full page reload and without losing the package/activities/hours/comment already entered.

- **CONFIRMED LIVE 2026-12-09** (Local, helpdesk-redmine6, localhost:3019, admin): **FAIL — filed as BUG-HLP-081.** The whole page reloads (full-page POST via `form_tag`, not AJAX) and the error ("Comment cannot be blank") renders as a page-top flash banner, not inside the modal. The modal itself is gone after the reload — every previously-entered field is lost. Same architectural root cause as the already-fixed BUG-HLP-078 (a plugin-authored full-page form submit instead of AJAX), but on this separate, still-broken dialog. Reported to production as #131241.
- **RETESTED LIVE 2026-12-09 (same day, post-fix — dev commit 13475d0 pulled)**: **PASS — BUG-HLP-081 CONFIRMED FIXED and closed.** Same org/dialog as TC-538's retest: package "Standard Support" selected, Hours to add manually overwritten to `-99999`, Save clicked. Page stayed on the same URL (no reload); the dialog stayed open with an inline error ("Hour cannot be subtracted: reducing by 99999.0h would make the budget negative (current approved: 0.0h)") rendered inside it, and every field (Package, Hours, Comment) was preserved. Production #131241 synced Done/100%.

---

## Evidence Map

| TC ID | Area | Status |
|-------|------|--------|
| TC-HLP-527 | Settings tabs / SLA policies list | PASS |
| TC-HLP-528 | Project sidebar / SLA URL redirect / project Settings | PASS |
| TC-HLP-529 | Get Started guide | PASS (Do-first label not exercised) |
| TC-HLP-530 | Organization page tabs | PASS |
| TC-HLP-531 | Service plans card detail | PASS |
| TC-HLP-532 | Edit service plan — full save | PASS |
| TC-HLP-533 | No-package → Override | PASS (regression-retested 2026-12-09) |
| TC-HLP-534 | New customer auto-fill | PASS (auto-fill) / FAIL (missing-level save blocked, BUG-HLP-075) |
| TC-HLP-535 | Ticket SLA/level inheritance | PASS (regression-retested 2026-12-09) |
| TC-HLP-536 | Permission-scoped Edit button (f4c88a6) | PASS (regression-retested 2026-12-09) |
| TC-HLP-537 | Migration data-integrity | PASS (regression-retested 2026-12-09) |
| TC-HLP-538 | Service plan dialog — package pre-fill / blank-submission success | PASS (BUG-HLP-080 fixed and closed, retested 2026-12-09) |
| TC-HLP-539 | Service plan dialog — validation error handling | PASS (BUG-HLP-081 fixed and closed, retested 2026-12-09) |

**Bugs found this suite — ALL 6 CLOSED as of 2026-12-09, `bugs/open/` is EMPTY**: BUG-HLP-080 and BUG-HLP-081 (both found via this suite's own TC-538/539, confirmed fixed 2026-12-09, commit `13475d0`, production #131240/#131241 synced Done/100%) join the original 4 below.

**Original 4, CLOSED as of 2026-11-30**:
- BUG-HLP-074 (no UI path to create an org's first-ever service plan) — confirmed fixed after dev pulled commit `594244b`, production #129834 synced Done/100%.
- BUG-HLP-075 (Support Level required validation blocks customer save) — confirmed fixed after dev pulled commit `232eb06`, production #129835 sync pending (blocked by Claude Code's own permission classifier on `update_issue`).
- BUG-HLP-076 (Billable activities "No data to display" for a project with no prior plan) — confirmed fixed after dev pulled commit `253602d`, production #130139 sync pending (same classifier block).
- BUG-HLP-077 (a customer with no project-access row is invisible on the org's Customers tab) — confirmed fixed after dev pulled commit `b7c71e6`, production #130142 sync pending (same classifier block).

All three latest fixes were pulled together in one `development` branch update (`3f65376..b7c71e6`) and retested live in a single pass. Full details of each retest are in the respective closed bug files.

### BUG-HLP-076 retest note (found while retesting BUG-HLP-074 at the user's own request, using a fresh org + customer)

Fresh organization ("Fresh Retest Org") + a customer linked to Helpdesk QA Beta (never had a plan before). Opened the new "Add service plan" dialog (BUG-HLP-074's fix) for Beta — the Billable activities section showed "No data to display" even though Beta's own `/projects/helpdesk-qa-beta/settings/activities` has Design + Development both enabled, identical to Alpha. Root-caused to `rf_organizations_controller.rb:344-346`: `@billable_activities_by_project` is only built from `@prepaid_rows` (projects with an existing plan), never from the full eligible-project list the dialog's dropdown itself offers — so any project reached via BUG-HLP-074's new "first plan" flow hits this gap immediately. Confirmed reproducible twice. Filed as **BUG-HLP-076**.

Also re-verified, while setting this fixture up, that the Customer-visibility and Prepaid-hours-display concerns the user separately raised on org "hello" (id 5) were NOT reproducible with the first customer tested (one that had a project-access row) — the customer showed correctly in the Customers tab, and Approved/Remaining hours showed correctly on the Service plans card, both immediately on a direct navigate.

**Follow-up at the user's own request — isolated the real trigger for the Customer-visibility concern.** Created a second customer (`noproject.customer`) on org "hello", organization selected but the Project access row explicitly deleted (per the form's own "Leave empty to create the account without project access" hint). This customer genuinely has `rf_organization_id = 5` but zero `RfProjectCustomer` rows. Result: the customer does **not** appear on the org's Customers tab at all — confirmed the tab is built entirely from project-access rows, never the customer's own organization link. Filed as **BUG-HLP-077**.
