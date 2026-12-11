# Shared Rules Consolidation, Known-Defects List, and UI Unification — Ticket #130153 (Sections 4 & 5)

> Covers the two parts of #130153's own acceptance criteria NOT exercised by `PLATFORM_COMBO_MATRIX.md` or
> `PLATFORM_DATA_MIGRATION_INTEGRITY.md`: Section 4 ("remove what is still separate in the plugins", including
> the audit's own named known-defects list) and Section 5 ("Unified UI"). Method: source-code read against the
> real-dump stack's checkout (`C:\redmine v6 - platform\plugins\`), cross-referencing each claim to the exact
> code comment, test file, or CSS evidence that proves or disproves it — not a live click-through, since these
> are business-rule/architecture questions a UI pass alone cannot answer. TC range continues the plugin-wide
> sequence from TC-PLT-410.

## Part A — Known-Defects List (ticket's own Section 4 bullet)

All 7 confirmed FIXED via direct source evidence (a code comment or dedicated test file naming the exact same
defect described in the ticket).

| TC ID | Known defect (ticket's own wording) | Result | Evidence |
|-------|--------------------------------------|--------|----------|
| TC-PLT-411 | Shift holidays API error | PASS (fixed) | `shift_management_api/v1/holidays_controller.rb` `holiday_json`: comment "The Platform's association; there is no rf_holiday_schema, and calling it made every holidays API response a 500" — now reads `h.holiday_scheme`. |
| TC-PLT-412 | Workload member removal deleting planned work | PASS (fixed) | Dedicated test `test/functional/apis/workload_members_removal_test.rb` (`WorkloadMembersRemovalTest`), 4 tests, all asserting a removed member's `RfWorkloadUser`/`RfWorkloadAllocation` rows survive single and bulk removal when allocations exist. File's own header comment names the exact pre-fix behavior ("deleted every row again, allocations and all"). |
| TC-PLT-413 | Workload "who is away" showing pending leave | PASS (fixed) | `RedminefluxPlatform::Leave` model: `scope :taking_time_off, -> { approved }` (line 329), with an explicit comment citing `BUG-WKL-003` and stating every consumer ("capacity, scheduling, calendars, availability, 'who is away'") now asks this one scope. Workload's `rf_leaves_controller.rb#team_on_leave` uses `.taking_time_off_between`, with its own comment quoting the exact pre-fix symptom ("This listed every teammate's PENDING leave too, with no visibility check"). |
| TC-PLT-414 | Private organizations shown in Helpdesk lists | PASS (fixed) | `rf_customers_controller.rb#load_assignment_options`: `@assignable_organizations = RedminefluxPlatform::Organization.visible(User.current)...`, comment "BUG-HLP-064: ... .visible as well: a private CRM company must not be offerable here." |
| TC-PLT-415 | CRM lead conversion skipping contact validation | PASS (fixed) | `crm_lead.rb#convert_to_contact_and_deal`: comment directly above `save_converted_contact!` states the old code "used save!(validate: false)... which skipped every other rule too. Now only... custom-field errors are excused; anything else stops the conversion with its message." |
| TC-PLT-416 | Leave decidable twice (race) | PASS (fixed) | `leave.rb#approve!`/`reject!` wrap the decision in `with_lock do / next unless pending? / ...`, i.e. a row-locked re-check of `pending?` immediately before applying either decision — a second concurrent caller's lock wait re-reads the now-decided row and no-ops. |
| TC-PLT-417 | Leave-balance race in Shift Management | PASS (fixed) | `leave_engine.rb`: `lock_balances_for` takes `.lock` inside `RfLeaveBalance.transaction do`, explicit comments citing `SEC-SM-005`/`SEC-SM-006` ("the lock up front... deducting here as well would take them twice... The row lock makes check-and-set atomic"). |

## Part B — Section 4: shared rules/settings/helpers no longer separate in the plugins

| TC ID | Claim | Result | Evidence |
|-------|-------|--------|----------|
| TC-PLT-418 | Organization name normalization + case-insensitive uniqueness live only in the Platform | PASS | `redmineflux_platform/app/models/redmineflux_platform/organization.rb`: `validates :name, uniqueness: { case_sensitive: false }`, `before_validation :normalize_name/:normalize_website/:normalize_email`. No competing normalization logic found in CRM/Helpdesk's own organization-adjacent code. |
| TC-PLT-419 | Settings (hours/day, working days, currency) read from the Platform, with a documented per-app override, not an independent copy | PASS | `workload_settings_controller.rb`: `RedminefluxPlatform::SettingsService.write_app_override`/`.working_hours_per_day(app: :redmineflux_workload)` — Platform default + explicit, documented per-app override layer (not silently duplicated logic). |
| TC-PLT-420 | Shared helpers (pagination, authorization) used from the Platform's own Concerns, not re-implemented per plugin | PASS | `RedminefluxPlatform::Concerns::Paginatable` and `::Authorizable` both found `include`d directly in Helpdesk's `RfCustomersController` and in CRM's controllers (`deals_controller.rb`, `leads_controller.rb`, `contacts_controller.rb`, `companies_controller.rb`, `crm_audit_logs_controller.rb`, etc.). |
| TC-PLT-421 | A leave decision is taken once, under a lock (same rule, re-verified at the model layer independent of the known-defects framing above) | PASS | Same `with_lock`/`pending?` re-check cited under TC-PLT-416; this TC exists separately because the ticket raises it twice (Section 4's own "a leave decision is taken once" bullet, independent of the known-defects list). |

**Not independently re-verified this pass** (would need either a live multi-tenant write-API client or a
second real-dump environment per claim, out of proportion to a documentation/consolidation check): the
write-API delegation claim beyond what TC-MCP-100–106 already covered for the MCP layer specifically, and the
full "no plugin uses another plugin's classes/methods unguarded" enforcement test claimed per-plugin (each
plugin's own `test/unit/plugin_boundaries_test.rb` file was *seen* to exist for Workload and Shift Management
during this pass, but its assertions were not read line-by-line for every plugin).

## Part C — Section 5: Unified UI — genuine, confirmed gap

| TC ID | Claim | Result | Evidence |
|-------|-------|--------|----------|
| TC-PLT-422 | No plugin loads its CSS/JS on every Redmine page (only on its own screens) | PASS | Helpdesk's `view_layouts_base_html_head` gates every `stylesheet_link_tag`/`javascript_include_tag` behind `helpdesk_owned_page?`/`helpdesk_support_issue_page?`/`helpdesk_issues_controller_page?` — a controller allowlist, not a blanket load. CRM's CSS is embedded per-view (`stylesheet_link_tag` inside each `.html.erb`), never in a page-wide hook. |
| TC-PLT-423 | Shared colour tokens (`--rf-accent` etc.) are the one consolidated design-token set, used identically across all 6 consumer plugins | **FAIL — genuine, confirmed gap, not a QA-testing gap** | CRM, Helpdesk and Invoice each ship a byte-identical `--rf-*` token block (confirmed: `0094FF` accent, identical success/danger/warning values), each file's own comment stating this identity "is what makes the three plugins look like one product." **Shift Management is explicitly partial**: its own `rf_shift_management_variables.css`-equivalent header comment reads "New/touched components in this plugin consume these tokens; existing untouched CSS keeps its hardcoded values until migrated on next touch (rsm-088)" — i.e. a declared, open, not-yet-finished migration. **Timesheet and Workload have NOT adopted the shared token file at all**: no `*_variables.css` exists in either plugin; a direct count of every `.css` file referencing `--rf-accent`/`--rf-success`/`--rf-danger` found only **1 of 30** Timesheet stylesheets and **4 of 16** Workload stylesheets using the tokens (the rest still hardcode colours independently, exactly the pre-unification state). The plugins' own `PLUGIN_UI_DESIGN_SYSTEM.md` (Shift Management's copy, v1.1, 2026-08-13) is explicit that this is **a draft target state, not yet applied**: "§29 gives a migration checklist for bringing a plugin... into line, applied deliberately rather than as a mass rewrite" and "neither plugin has one coherent token file today" (written about Timesheet/Workload specifically). |
| TC-PLT-424 | Icon rail / sidebar is visually consistent across plugins regardless of token adoption | PASS (visual consistency exists independently of the token gap above) | The same design-system doc's own comparison table records Timesheet's and Workload's sidebars as "Identical: 65px rail, `#D1EBFA` bg, `#0094FF` stroke, same hover rgba" — this visual property was already shared before the token-file convention existed (hardcoded identically in both, by historical coincidence/copy, not by a shared token import). So the *icon rail* half of Section 5's unified-UI requirement passes; the *colour-token consolidation* half (Part of the same requirement, "colour tokens" is listed explicitly in the ticket's Section 5 bullet) does not. |

## Summary

- **Known-defects list (7/7): all confirmed FIXED** at the source level.
- **Section 4 (shared rules/settings/helpers): confirmed consolidated** for every claim checked.
- **Section 5 (Unified UI): a genuine, confirmed, quantifiable gap remains** — the shared `--rf-*` design-token
  file is fully adopted in CRM/Helpdesk/Invoice, partially adopted in Shift Management (explicitly tracked as
  unfinished, `rsm-088`), and essentially not started in Timesheet (1/30 files) and Workload (4/16 files). This
  is a real, unresolved piece of ticket #130153's own acceptance criteria ("All screens follow the Platform UI
  pattern"/"colour tokens"), not a QA-testing gap — it needs further *development* work (the migration
  checklist already exists in the plugins' own design-system doc), not further QA investigation.
- **0 new bugs filed** — every known-defect claim in the ticket was independently confirmed already fixed, and
  the one real gap found (Section 5 token adoption) is already self-documented by the dev team (`rsm-088`,
  the design-system doc's own "draft, not yet applied" status) rather than a previously-unknown defect.
