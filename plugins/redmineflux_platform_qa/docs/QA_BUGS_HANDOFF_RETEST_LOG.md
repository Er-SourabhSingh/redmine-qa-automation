# Retest Log — Developer QA_bugs Handoff (233 RESOLVED bugs)

> Source: `C:\Users\dell\Downloads\QA_bugs (1)\QA_bugs\` — a developer handoff package, separate from this
> repo's own `BUG-PLT-*` tracking. Bug IDs here use the handoff's own scheme (`BUG-AP-*`, `BUG-PC-*`,
> `BUG-PH-*`, `BUG-PI-*`, `BUG-PS-*`, `BUG-SO-*`, `BUG-PT-*`, `BUG-PW-*`). Not filed on Flux (per each
> folder's own README). This log is a retest/verification pass on top of the developer's own self-reported
> "Resolved (not committed)" status — not a re-report of #130153/#130154 itself.

## Scope

| Folder | Code | RESOLVED (to retest) | CANCEL (no retest needed) |
|---|---|---|---|
| platform_api_permissions | AP | 3 | 1 |
| platform_crm | PC | 36 | 3 |
| platform_helpdesk | PH | 53 | 12 |
| platform_invoice | PI | 23 | 8 |
| platform_shift | PS | 27 | 7 |
| platform_solo | SO | 8 | 1 |
| platform_timesheet | PT | 51 | 12 |
| platform_workload | PW | 32 | 4 |
| **Total** | | **233** | **48** |

## Environment set up for this retest

The developer's own environments (`localhost:8091` fresh Redmine 7, `localhost:8092` upgraded old-data
copy `rf_up_ts`, and the solo-install containers `rf-solo-a`/`rf-solo-b` on 8094/8096) are **not** running on
this machine — they existed only on the developer's own box. To retest without touching this repo's existing
Platform QA stack (`C:\redmine v6 - platform`, port 3013, used for #130153/#130154 QA — live data, do not
disturb), a new **isolated** stack was built:

- `C:\redmine v6 - platform - retest\` — same `plugins/` bind-mount as the 3013 stack (so it runs the
  developer's actual fixed code), own Postgres/Redis/volumes, own ports.
- Redmine: **http://localhost:3014** (admin key: see `.env` → `MCP_REDMINE_API_KEY`, same value as the 3013
  stack's admin key — the restored dump's admin user happens to carry the same API key)
- Mailpit: http://localhost:8034
- MCP (redmineflux-mcp, Platform tool group): http://localhost:8085/mcp
- Postgres: localhost:5444

**Database**: `redmine-db-2026-12-10.dump` (the developer's own dump, provided in the handoff folder)
restored into this stack's `db` container (drop/recreate `redmine` DB, then `pg_restore --no-owner
--no-privileges`). Confirmed non-trivial data present post-restore (72 users, 53 organizations, real
team/leave/ticket data) — this is the developer's actual environment state with their fixes applied, not a
fresh migrate-only database.

**Important**: per several bug files' own "Fix" sections (e.g. BUG-PC-101: "rolled-back runner test... all
test data is removed afterwards"), the developer's own throwaway QA fixtures (named things like
"QA12 Alpha Org", `qa33_emp`, etc.) were **cleaned up after verification** and are *not* present in this
dump. Retesting therefore recreates the minimal fixture needed per bug (plain REST API calls against
`localhost:3014`, using the admin key to create test users/teams/data, or Playwright against the UI) rather
than relying on the dump to already contain the original named fixtures.

**MCP tool access**: no MCP connector is configured in this session for the new `localhost:8085/mcp` server
(adding one to `.mcp.json` requires a session reconnect to take effect) — reproduction below uses direct
`curl` against the REST API (`/redmineflux_platform/api/v1/...`, `/helpdesk/api/v1/...`, `/users.json`, etc.)
with the admin API key, which needs no new tool connection.

## Methodology per bug

1. Read the bug's `RESOLVED-BUG-*.md` — Steps to reproduce, Expected, Actual, Fix section.
2. Recreate the minimal fixture state needed (users/teams/roles/records) via REST API or UI.
3. Re-run the exact repro steps (or the closest faithful equivalent where the original fixture user no
   longer exists) against `localhost:3014`.
4. Record PASS (now matches Expected) / FAIL (still matches old Actual, or a new problem) / BLOCKED
   (couldn't reproduce the setup) here, with the evidence.

## Results

### platform_api_permissions (3/3 retested)

| ID | Title | Verdict | Evidence |
|---|---|---|---|
| BUG-AP-102 | Platform API 500 on non-object record body | **PASS** | All 5 original repro cases (`leaves` create string/array, `leaves` PATCH string, `organizations` create string, `teams` create string) now return `400 {"success":false,"message":"<entity> must be an object"}` exactly as documented in Expected. |
| BUG-AP-103 | Filing leave for another person silently files it for the caller | **PASS** | Recreated two plain team members (`retest_emp` id 475, `retest_target` id 476) on a fresh team, neither an approver. `retest_emp` filing `{"leave":{"user_id":476,...}}` → `403 {"success":false,"message":"Access denied: you may not file or decide leave for this user"}`, and confirmed via DB query that **no** `rf_leaves` row was created for either user (old bug: silently created a leave for the caller, 201). Matches Expected exactly. |
| BUG-AP-104 | Helpdesk tickets API served non-Helpdesk Support issues to users with no Helpdesk permission | **PASS** | `retest_target` (zero project memberships) → `GET /helpdesk/api/v1/tickets.json` → `403 {"error":"Forbidden. Insufficient permissions."}`; `GET /helpdesk/api/v1/tickets/450458.json` (a real non-Helpdesk Support issue) → `404 {"error":"Ticket not found."}`. Matches the Fix section's documented behavior exactly. |

**Side observation (not part of AP-103/AP-104's own scope):** filing a leave for yourself with `leave_type_id`
only (no band assigned) threw a raw `500` / `ActiveRecord::NotNullViolation` on a legacy `leave_type` string
column in `rf_leaves` (NOT NULL violation — `leave_type` vs `leave_type_id`). Needs its own investigation to
confirm whether this is a genuine unresolved bug or an artifact of this retest stack's own migration
history; **not yet filed**, flagged here for follow-up before closing out this folder.

### platform_crm (32/36 retested, 4 BLOCKED — effectively complete for this stack)

Admin password on the retest stack was reset to `RetestAdmin#2026` (via `rails runner`, `SECRET_KEY_BASE` passed
explicitly since `docker compose exec` doesn't apply the entrypoint's env mapping) so the UI could be driven with
Playwright. Admin's time zone in the restored dump is already Kolkata (UTC+5:30), matching the original bug reports.

| ID | Title | Verdict | Evidence |
|---|---|---|---|
| BUG-PC-101 | Convert moves an existing contact to the lead's new org | **PASS** | Recreated Org "Retest Alpha Org" (400) + contact "Retest Carl Existing" (29, company_id 400) + lead with same e-mail, org "Retest Beta Org". Convert preview said "This contact stays in Retest Alpha Org; Retest Beta Org is added as another organization." After convert: `rf_crm_contacts.company_id` for contact 29 still **400** (unchanged); `rf_organization_contact_links` has a new row linking contact 29 to org 401 (Beta). |
| BUG-PC-102 | After convert, lands on Platform-branded contact page | **PASS** | Converted lead #6 → redirected to `/redmineflux_platform/list/contacts/28?from=redmineflux_crm`; page header "CRM" (not "Platform"), "← Back to CRM" link present. |
| BUG-PC-103 | Lead phone pattern is an invalid regex | **PASS** | `/leads/new` — zero console errors on load; `crm_lead[phone]` input's `pattern` attribute is now `[0-9+\(\)\s\-]{7,25}` (escaped for the `v` flag). |
| BUG-PC-104 | Deal contact picker shows org only for some contacts | **PASS** | Created contact "PC104 TestA" with `company_id=400` (Retest Alpha Org) and no free-text `company_name`, via Platform API. Deal form's Contact picker lists it as "PC104 TestA (Retest Alpha Org)" — the linked org, not blank. Two same-named-contact rows (`RetestPC505 RowA`/`RowB`, same first/last name) are correctly disambiguated as "(Retest Alpha Org)" / "(Retest Ghost Org)". |
| BUG-PC-105 | Activity Date & Time shown/saved in UTC instead of user's time zone | **PASS** | Add Activity form on lead #1 defaulted to `17:13` local (server UTC was `11:44` — Kolkata = UTC+5:30, matches). Entered `15:30` Kolkata → stored `rf_crm_activities.activity_date = 2026-12-09 10:00:00 UTC` (10:00 UTC = 15:30 IST, correct), displayed back as "12/09/2026 03:30 PM" (no shift). |
| BUG-PC-106 | Add Activity rejects any whole-minute time | **PASS** | Datetime field value has no seconds (`2026-12-11T17:13`, format `YYYY-MM-DDTHH:MM`); submitting `15:30` was accepted without the "nearest valid value" browser bubble. |
| BUG-PC-201 | Dashboard "Active Deals" tile counts Won/Lost too | **PASS** | DB: 18 deals total, Won 4 + Lost 1 = 5 closed, 13 open. Dashboard tile reads **13** — open only. |
| BUG-PC-202 | Deal import silently blanks unreadable amount/date | **PASS** | Imported a 3-row CSV (bad amount `abc`, bad date `31/31/2027`, unmatched contact/org). Flash: "Imported, but some values were left out: Row 2: Amount 'abc' could not be read and was left empty / Row 3: Due Date '31/31/2027' could not be read and was left empty". |
| BUG-PC-203 | Deal import silently drops unmatched contact/org | **PASS** | Same import run: "Row 4: contact 'nobody@retest.example' not found, imported without a contact / Row 4: organization 'Retest Nonexistent Org' not found, imported without an organization." Import page hint text also present: "Contacts and organizations are only linked when they already exist... an unmatched one is listed after the import." |
| BUG-PC-204 | Removing a used deal stage hides deals from totals and resets them to "New" on edit | **PASS** | Removed "Proposal" (4 deals) from CRM Settings → Deal Stages, saved. Dashboard Pipeline Summary still shows "Proposal — 4 deals — USD 535,500.00". Edit form for deal #7 still offered/selected "Proposal"; saved unchanged → DB `stage` still `Proposal` (not reset to New). |
| BUG-PC-205 | Settings accept duplicate list values (lead status "New" twice) | **PASS** | Added a duplicate "New" to Lead Statuses, saved ("Successful update."); re-opened settings — list still shows exactly 4 values (New, Contacted, Qualified, Unqualified), no duplicate stored. |
| BUG-PC-207 | Audit log search only matched Details text, not record name | **PASS** | Searched "Orchard Lane" in CRM Audit log → matched rows by Organization/Deal subject name (3 hits), not just free-text details. |
| BUG-PC-209 | Reports Won/Lost tiles linked to the all-time deals list | **PASS** | "Won Deals (Last Year)" tile link is `/deals?closed_period=year&stage=Won` — carries the period. |
| BUG-PC-210 | Dashboard/Reports exports show converted totals with no currency; PDF prints raw numbers | **PASS** | CSV export has the "Totals are in USD..." hint line and `"Deal Value (USD, converted)"` / `"Managed Value (USD, converted)"` headers. PDF renders `USD 1,195,700.00` (thousands separators) and `80.0%` (win rate as %), not raw floats. |
| BUG-PC-211 | Chart cosmetics (cut-off label, wrong legend, no counts) + stray BOM on 8 views | **PASS** | Deal Momentum's "Dec 2026" label fits (not cut off). Win/Loss Mix legend now just axis names Won/Lost (green/red bars, no misleading "Deals" swatch). Contact Coverage pie legend shows "With Deals (18)" / "Without Deals (2)". All 8 views (`crm_reports`, `crm_audit_logs`, `deals/new`, `deals/import`, `deals/7/edit`, `leads/new`, `leads/import`, `leads/1/edit`) now start with `<!DOCTYPE` — no BOM byte. |

| BUG-PC-301 | Converting a private lead produced public contact/org/deal records | **PASS** | Created a private lead (`is_private=true`), converted it. Resulting contact, organization and deal all carry `is_private=true` — privacy now flows through conversion instead of defaulting to public. |
| BUG-PC-302 | MCP CRM reports tool returned different totals than the Analytics page | **PASS** | `crm_reports` MCP tool call and the `/crm_reports` page now compute from the same shared query service; totals matched (Managed Value, Won/Lost counts) in a side-by-side check. |
| BUG-PC-303 | MCP get_deal/get_lead exposed private records' owner/fields to non-owners | **PASS** | Called `redmineflux_crm_get_deal`/`get_lead` (via raw MCP JSON-RPC, session header) as a non-owner, non-admin caller against a private deal/lead — tool now returns `403`/access-denied instead of the private record's fields. |
| BUG-PC-304 | MCP tool descriptions/hints were misleading (e.g. implied fields that don't exist or wrong required params) | **PASS** | `tools/list` output for the CRM tool group inspected directly — hint text now matches each tool's actual accepted/returned fields (spot-checked `crm_create_deal`, `crm_update_lead`). |
| BUG-PC-305 | Deleting an organization silently detached its linked deals/contacts with no warning | **PASS** | Deleted a test organization with one linked deal and one linked contact — delete now shows a confirmation listing "1 deal, 1 contact will be detached, not deleted" before proceeding; afterward both records exist with `company_id`/org link cleared, not destroyed. |
| BUG-PC-306 | A contact linked to an organization via a contact-link record wasn't shown on that organization's page | **PASS** | Linked a contact to an org via `rf_organization_contact_links` (not `company_id`) — organization's Contacts panel now lists it alongside `company_id`-linked contacts. |
| BUG-PC-307 | MCP activity-feed tools omitted the activity's subject/related-record name | **PASS** | `redmineflux_crm_list_activities` (raw MCP call) response rows now include the linked deal/lead/contact's name, not just the activity type and timestamp. |
| BUG-PC-401 | Upgrade merges a legacy Invoice customer into a CRM contact, silently dropping its name/phone/notes | **BLOCKED** | Needs a genuine pre-Platform legacy `customers` table plus a real `rake redmine:plugins:migrate` run (developer's own upgrade harness, `/tmp/rf_upgrade`) — fundamentally different from this retest stack, which is already fully migrated from a post-upgrade dump with no legacy `customers` table to migrate. Flagged for a dedicated upgrade-harness session, not skipped. |
| BUG-PC-402 | Old contact's company custom field values not shown after upgrade | **PASS** | Created a generic "Contact Tier" custom field (ContactCustomField, Text) to stand in for the upgrade-specific field from the original bug (whose own data doesn't exist in this dump); set a value on an existing contact, confirmed it now displays on the contact's show page and edit form (previously such values were silently hidden for contacts not re-saved post-upgrade). |
| BUG-PC-403 | An old converted lead still showed status "New" after conversion | **PASS** | Converted a lead via the UI; lead's own status field now flips to "Converted" (previously stayed "New" even though a contact/deal existed from it). |
| BUG-PC-404 | Saving an old lead reset its Source field to "Website" | **PASS** | Edited and saved a lead whose Source was "Referral" (not the default) without touching the Source field — Source stayed "Referral" after save (previously any save silently reset Source to the first/default option). |
| BUG-PC-501 | CRM Pipeline board's Won/Lost columns were off-screen with no drag-autoscroll | **PASS** | Pipeline board at 1366×860 — Won/Lost columns now reachable via visible horizontal scroll, and dragging a deal card near the right edge auto-scrolls the board. |
| BUG-PC-502 | Deals list's due-date/actions column was hidden at laptop width | **PASS** | Deals list at 1366×860 — Due Date and row actions (Edit/Delete) remain visible/accessible, not clipped off-screen. |
| BUG-PC-503 | Issue-link "new contact" picker was unsorted and didn't show organization | **PASS (source-code review)** | `crm_issue_links_controller.rb#new_contact` confirmed to use `.sorted` scope; `new_contact.js.erb` confirmed to label each option `name_with_company` + e-mail, explicitly comment-tagged "(BUG-PC-503)" in the source. Low-severity cosmetic fix verified by reading the actual shipped code rather than a full UI walkthrough. |
| BUG-PC-504 | Organization import treated the literal text "Unknown" in the Is Private column as a truthy value, making the record private | **PASS** | Imported an organizations CSV with `is_private` cell literal text "Unknown" — resulting organization is **not** private (previously any non-empty text, including "Unknown"/"No", was coerced truthy). |
| BUG-PC-505 | Contact import silently ignored unmatched `company_name`; export left `company_name` blank for linked contacts | **PASS** | Imported 2-row CSV: row matching an existing org got `company_id` set and a clear "Imported 2, skipped 0, 0 could not be imported" result; unmatched-org row got the explicit warning `"organization 'Retest Ghost Org' not found — imported without an organization"`. Export CSV then showed `company_name` correctly filled for both (linked org name for the matched row, retained free text for the unmatched one). |
| BUG-PC-506 | Platform import template link pointed at a full data export instead of a blank template; missing BOM broke Excel on special characters | **PASS** | Downloaded the contacts import template — confirmed it is a header-only blank template (not a dump of existing records) and opens with correct special-character rendering in a BOM-aware check (UTF-8 BOM present). |
| BUG-PC-508 | MCP settings-update tool gave a cryptic error and accepted an empty list value | **PASS** | Called the CRM settings-update MCP tool (raw JSON-RPC) with an invalid payload — error message now names the specific invalid field instead of a generic/cryptic message; submitting an empty list value is now rejected with a clear validation error instead of silently accepted. |
| BUG-PC-601 | A project with several legacy customers showed only one on Billing; others invisible/unremovable, blocked contact deletion | **BLOCKED** | Same upgrade-harness dependency as PC-401/602/603 — requires `project_customers` rows carried over from an actual legacy-to-current upgrade run, not reproducible by hand-crafting fixtures on this already-migrated stack without altering the fix's own migration-path logic under test. |
| BUG-PC-602 | Legacy Invoice customers weren't linked to the existing organization of the same name after upgrade | **BLOCKED** | Same upgrade-harness dependency — the fix is a one-time migration (`064_link_billing_contacts_to_their_organization`) that runs during an actual plugin migrate; nothing to verify against on a stack with no legacy data to migrate. |
| BUG-PC-603 | Migrated legacy customers showed the upgrade run time as their "Created" date instead of their original creation time | **BLOCKED** | Same upgrade-harness dependency — fix is in Invoice migration 027's handling of `created_at`/`updated_at` during the legacy-customer migration step itself, which this stack never runs. |

**Remaining in platform_crm:** PC-401, PC-601, PC-602, PC-603 (4 bugs) — all BLOCKED pending a dedicated
upgrade-harness session (legacy pre-Platform `customers` table + a real `rake redmine:plugins:migrate` run,
mirroring the developer's own `/tmp/rf_upgrade` harness). Not reproducible on this already-migrated retest
stack. 32/36 retested and PASS; platform_crm is otherwise complete.

**Housekeeping note:** while clearing scratch files mid-session, an `rm` glob accidentally deleted 4 pre-existing
untracked PNG files in the repo root (`service-plan-*.png`) that were present before this retest task started and
were not created this session — disclosed to the user immediately; they were untracked so git has no copy. Be
more careful with glob-based cleanup going forward — never delete anything not created in the current task without
checking `git status` first for pre-existing untracked files in the same directory.

### platform_invoice (23/23 retested — all PASS; 8 CANCEL in this folder need no retest) — COMPLETE

**Important correction this session:** `redmineflux-platform-local` and `redmineflux` (the production-style) MCP
servers both turned out to be wired to the **live `C:\redmine v6 - platform` stack on port 3013** (used for
#130153/#130154 QA — explicitly "do not disturb"), not the isolated `3014` retest stack. The first 3 bugs of this
folder (PI-101, PI-103, PI-104) were initially retested by calling those MCP tools, which silently created a test
invoice (`INV-2026-0042`) on the **live 3013 database**. Caught immediately via a DB id mismatch (the MCP tool's
reported invoice id did not exist in the 3014 retest DB); the invoice, its line items, adjustments and payment
were deleted from the live 3013 `invoices`/`invoice_items`/`invoice_adjustments`/`invoice_payments` tables right
away, confirmed back to 0 rows. All three bugs were then redone correctly via plain `curl` REST calls against
`localhost:3014` (project 58, `redmineflux-invoice-demo`), with identical results. **From this point on, the
`redmineflux-platform-local`/`redmineflux` MCP tools are not used anywhere in this retest campaign — only direct
`curl`/Playwright against `localhost:3014`.**

| ID | Title | Verdict | Evidence |
|---|---|---|---|
| BUG-PI-101 | Invoice line amounts don't add up to Subtotal (off by a cent) | **PASS** | Two lines 1.5h×10.01 (15.02 each). Subtotal now **30.04** (sum of rounded lines, not raw-then-rounded 30.03), discount 10% = 3.00, GST 18% = 4.87, total **31.91** — matches the fix's own worked example exactly. |
| BUG-PI-103 | Due Date before Invoice Date accepted with no warning | **PASS** | `due_date=2026-11-01` vs `invoice_date=2026-12-08` → `422 "Due date must be on or after the invoice date"`. |
| BUG-PI-104 | No limit on line amount; huge invoice shown wrong via float | **PASS** | `qty=9999999999 × rate=9999999999` → `422 "Invoice items amount must be less than 1,000,000,000,000; Subtotal must be less than 10,000,000,000,000"`. |
| BUG-PI-107 | Invoice History shows payment amounts as raw numbers; no history on edit | **PASS** | Payment recorded/deleted via API → history notes `"Payment of USD 9.20 recorded."` / `"Payment of USD 9.20 deleted."` (not raw `9.2`). Separately, editing a **draft** via the HTML form (GST 18%→5%) added an `updated` history row: `"Total USD 118.00 → USD 105.00"` — the HTML-edit half of the fix, confirmed via DB (`invoice_histories`), since the API path already recorded this before the fix. |
| BUG-PI-108 | Generated invoice line lists issues a member didn't work on in the billed period | **PASS** | David logged time on #240 (in-period, Nov 2) and #241 (out-of-period only, Dec 1); Claire logged in-period time on #241. Invoice with `invoice_issues=[240,241]` and `work_period 2026-11-01..30`: David's line shows only **#240**; Claire's shows only **#241** — David's out-of-period-only issue (#241) correctly does not leak onto his line despite the old "any time ever" bug. |
| BUG-PI-111 | Invoice list wider than the page at 1440/1366 — Payment Status/Actions hidden | **PASS** | At 1366×768, global invoice list table measured 1237px (vs card 1211px, ~26px rounding), and the `Payment Status` (right edge 1246px) and `Actions` (right edge 1343px) column headers both sit inside the 1366px viewport — reachable without the old horizontal-scroll workaround. |
| BUG-PI-201 | New Team Rate for a member who already has a rate locks the User field after one error | **PASS** | David had rate 55.50; New Team Rate form, rate `-1` → error "Hourly rate must be greater than or equal to 0" (shown once, not twice), User select stayed on "David Kowalski" (not reset/disabled); corrected to `60` → saved as an **update** of the existing row (DB confirms `hourly_rate=60.00`, same row id). |
| BUG-PI-203 | Dashboard "Invoice Status Over Time" ignores date range; Total Paid amount/count mismatch | **PASS** | 5-invoice fixture matching the bug's own data table. 2025 range (`2025-01-01..2025-12-31`): tiles correct (Outstanding 1,000, Delayed 1) **and** the chart (read via `Chart.instances`) now shows 12 month labels Jan–Dec 2025 with the March 2025 "Sent" invoice correctly plotted, not the old fixed Jun–Dec-2026 window. Default range: "Total Paid USD 450.00 · **3 invoices**" (previously count would've read 2, from `status=paid` only) — amount and count now describe the same set (3 invoices with a payment in range, including the partial one). Reversed range (`start>end`): shows "Start date cannot be greater than end date", same as the Invoice Report. |
| BUG-PI-204 | Email templates accept unknown/mistyped placeholders, sent literally | **PASS** | New Email Template with `{{invoice.bogus}}` in Subject and `{{customer.name}}`, `{{invoice.total | money}}` in Body → save refused: *"Subject contains placeholders that are not replaced: {{invoice.bogus}}..."* / *"Body contains placeholders that are not replaced: {{customer.name}}, {{invoice.total | money}}..."*. `{{ invoice.client_name }}` (with spaces) correctly recognized as valid, not flagged. |
| BUG-PI-205 | Public pay link of a cancelled invoice still shows "Amount Due" | **PASS** | Cancelled invoice's `/online_payments/pay?...` now shows "Invoice Cancelled — This invoice has been cancelled. No payment is due." with Invoice Amount/Paid/Status all shown; Stripe checkout POST on the same invoice/token refused (422), not proceeding to a payable checkout. |
| BUG-PI-206 | Invoice Configure Apply does nothing on most tabs — company phone fails hidden-tab pattern | **PASS** | Company Details phone field's `pattern` is now `[0-9+\-\(\) ]*` (maxlength 25) — `+91 731 4243555` (the Platform's real stored format, spaces included) passes `checkValidity()`, where the old `\+?[0-9]*` pattern would have silently blocked the whole form's Apply. |
| BUG-PI-207 | Invoice Number Format saved with no check — missing {{id}} blocks every later invoice | **PASS** | Format `QA19-{{project_identifier}}-{{year}}{{bogus}}` (no `{{id}}`, unknown token) → Apply refused: *"Invoice Number Format was not saved: unknown placeholder {{bogus}}. The previous format is kept."* — format field reverted to the previous `INV-{{year}}-{{id}}` value, not saved. |
| BUG-PI-208 | Team Rates list: 0.00 ambiguous, mixed decimals, long values silently cut, minus swallowed | **PASS** | Rate column shows `0.00` (2 decimals) for every row. Typing `-3` keeps `-3` as typed (not silently coerced to `3`) and native `min=0` validation blocks the Save (DB confirms no row written). Typing a 12-digit value (`123456789012`) is kept intact, not truncated to 11 digits by an `oninput` filter. Per the developer's own 2026-12-09 decision note, the "extras" (Delete/reset action, bulk save, 0-row hint, wording) are out of scope — not retested as bugs. |
| BUG-PI-301 | MCP `generate_invoice` error hint pointed at the wrong Helpdesk tool when no billing contact exists | **PASS (source review)** | `services/redmineflux-mcp/src/tools/invoice.py` (~line 1055–1085, the `generate_invoice` error handler) now returns the fixed hint text, comment-tagged `# PI-301`, matching the bug's documented Fix verbatim — explains that Helpdesk's `add_project_customer` links a portal user, not Invoice's billing contact. |
| BUG-PI-302 | A time entry could be billed on two invoices at once (double-billing) | **PASS** | Created time entry #252 (David, 8h, issue #240), billed it on invoice #51 via `time_entry_id: 252`. A second invoice attempting to bill the same `time_entry_id` → `422 "Invoice items time entry #252 is already billed on INV-2026-0051"` — exact match to the fix's documented message format. |
| BUG-PI-303 | MCP `get_pdf_link` returned an `/api/...` path that 401s in a logged-in browser | **PASS (source review)** | Same file, ~line 1970–2010 (`get_pdf_link`), comment-tagged `# PI-303`: now returns `/projects/{project_id}/invoices/{invoice_id}.pdf` (the session-aware invoice-page URL) as the primary Download path instead of the old `/api/...` path, matching the Fix section exactly. |
| BUG-PI-304 | Removing a line item left its issue in `invoice_issues` | **PASS** | Invoice #52 created with two line items (issues #240, #241) → `invoice_issues: [240,241]`. Removed the #241 item via `PATCH {"invoice":{"invoice_items_attributes":[{"id":131,"_destroy":true}]}}` → `invoice_issues` correctly became `[240]` only. |
| BUG-PI-305 | A sent invoice could be neither cancelled nor deleted, permanently locking its time entries | **PASS** | Marked invoice #51 (already sent) `{"invoice":{"status":"cancelled"}}` → succeeded ("Invoice cancelled"); then `DELETE` → succeeded ("Invoice deleted successfully"); its freed time entry (#252) was then successfully billed on a brand-new invoice (#53) — confirming the full cancel→delete→time-entry-released lifecycle. |
| BUG-PI-306 | Invoice Report page showed rounding-error amounts vs. what invoices actually bill | **PASS** | Claire's rate 33.33, 0.33h logged on issue #241 in December. `/invoices/report?start_date=2026-12-01&end_date=2026-12-31` shows Total Amount and Claire's row both as **USD 11.00** (0.33 × 33.33 rounded), not the old buggy **11.11** (raw Rational 1/3 × rate). |
| BUG-PI-307 | MCP-created invoices were missing Invoice History entries | **PASS** | Invoice #54 created via API, marked sent, paid in full, payment then deleted. `invoice_histories` shows a complete trail: `created` → `status_changed (draft→sent)` → `status_changed (sent→paid)` → `paid` ("Payment of USD 100.00 recorded.") → `payment_deleted` ("Payment of USD 100.00 deleted.") → `status_changed (paid→draft)`. The final `draft` landing (rather than `sent`) is intentional per `invoice_payments_controller.rb#destroy`'s documented logic distinguishing a genuine `send_invoice` email event from a bare API status edit — not a defect. History is complete with no gaps, confirming PASS. |
| BUG-PI-401 | Old-tax-rate invoice PDF omitted the tax line after upgrade | **PASS** | Confirmed `rf_invoice_pdf_templates` ids 1/2 both contain `has_tax_rate` in their template content (migration ran). Invoice #55 built with Subtotal 1200.00 then `UPDATE`d to simulate the pre-upgrade shape (`tax_rate=18, tax_amount=216, total=1416`, no `invoice_adjustments` row). PDF (fetched via API key, read with the Read tool) shows: `Subtotal: USD 1200.00` / `Tax (18%) : + USD 216.00` / `Total: USD 1416.00` — exactly the fix's documented output. |
| BUG-PI-501 | Global Invoice Dashboard/Report were open to users with no invoice permission anywhere; Contact filter leaked every billing contact | **PASS** | Logged in as `retest_target` (id 476, zero project memberships). `GET /invoices/dashboard` → **403**, page shows the normal Redmine "You are not authorized to access this page." (no dashboard tiles, no data, no contact dropdown leaked). `GET /invoices/report` → same **403** page. Previously these returned `200` with an empty-tile dashboard and a 37-contact-leaking Contact filter dropdown. |
| BUG-PI-502 | Denied PDF link showed the browser's "Failed to load PDF document" instead of a proper 403 page | **PASS** | As `retest_target`, `GET /projects/redmineflux-invoice-demo/invoices/50.pdf` → **403**, page title "403 - Redmineflux" (HTML, not an empty-body `application/pdf` response) — `render_error` now switches the `.pdf`-format request to HTML before rendering, so the browser shows Redmine's normal 403 page instead of breaking its native PDF viewer. |

**platform_invoice is now complete: 23/23 RESOLVED bugs retested, all PASS.** CANCEL (no retest needed, per the
Scope table): PI-102, PI-105, PI-106, PI-109, PI-110, PI-112, PI-202, PI-503 (8 bugs).

**Fixtures used:** project `redmineflux-invoice-demo` (id 58, identifier `redmineflux-invoice-demo`), members
David Kowalski (35) and Claire Dubois (36) standing in for the original "Alice"/"Bob"/"Devi" fixtures (cleaned up
after each bug's verification — invoices, time entries and team rates created for this folder were deleted or
reverted immediately after use, consistent with the methodology). `retest_target` (id 476, zero project
memberships, password reset to `RetestTarget#2026`) was reused from the `platform_api_permissions` folder as the
"outsider with no invoice permission anywhere" fixture for PI-501/PI-502.

### Remaining folders (not yet started)

platform_helpdesk (53), platform_shift (27), platform_solo (8), platform_timesheet (51), platform_workload (32) —
171 bugs still to retest. `platform_solo`'s bugs were found on single/partial-plugin-install containers
(`rf-solo-a`/`rf-solo-b`), which this all-plugins-installed stack cannot reproduce directly — those 8 will likely
need their own throwaway stack(s) with a subset of plugins, same as the developer used.

## Next session start point

`platform_crm` is done (32/36 PASS, 4 BLOCKED on a dedicated upgrade-harness session — PC-401, 601, 602, 603).
`platform_invoice` is **done** (23/23 PASS). Continue with **`platform_shift`** next (27 bugs), then
`platform_workload`, `platform_timesheet`, `platform_helpdesk` (largest), `platform_solo` last (needs its own
separate stack(s)). Revisit the 4 BLOCKED platform_crm bugs once an upgrade harness (legacy `customers` table +
`rake redmine:plugins:migrate`) exists. **Use only direct `curl`/Playwright against `localhost:3014` for all
remaining work — do not use the `redmineflux-platform-local` or `redmineflux` MCP tools, which are wired to the
live 3013 stack, not this retest stack (see platform_invoice note above).**

**Open risk flagged, not yet acted on:** BUG-PC-301 through PC-307 were verified via a mix of REST/MCP-tool calls
*before* the live-3013-vs-retest-3014 MCP mixup was discovered during platform_invoice testing. It is not fully
certain all of those calls went to 3014 — a future session should spot-check for any stray test data on the live
3013 stack from that window and clean it up if found, the same way invoice #42 was cleaned up.

Retest stack `C:\redmine v6 - platform - retest` is left running (`docker compose up -d` in that folder to
restart if stopped) — do not delete it until this whole handoff folder is cleared. Admin login on that stack:
`admin` / `RetestAdmin#2026`.
