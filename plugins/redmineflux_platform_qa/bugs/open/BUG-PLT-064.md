# Bug Report Template

- Bug ID: BUG-PLT-064
- Production Redmine Issue ID: <!-- filled after MCP report_defect/create_issue is approved and executed -->
- Title: Audit log has two coverage gaps in the Leave Policy Band area — `UserBandAssignment` (Leave Band Assignment) is never audited at all, and `LeavePolicyBand`'s own Update action is never audited (only its Create is)
- Redmine version: 6
- Plugin name: redmineflux_platform
- Plugin version: disposable fresh-install stack (`redmine-platform-fresh-test`)
- Environment: `redmine-platform-fresh-test` Docker stack (`redmine-platform-fresh-test-redmine-1` / `-db-1` / `-redis-1`), `http://localhost:3018` — disposable, non-production, safe for CRUD testing
- Browser: Chromium (Playwright MCP)
- User role: admin
- Date: 2026-12-14

## Steps to reproduce

**Symptom 1 — Leave Band Assignment never audited:**
1. Create a Leave Band Assignment (e.g. assign a user to a Leave Policy Band for a given year) via `/redmineflux_platform/list/user_band_assignments/new`.
2. Edit it (e.g. change the year), then Delete it.
3. Open the Audit log (`/redmineflux_platform/list/audit_events`) and check its "Record type" filter dropdown: it lists Contact, Department, Holiday, Holiday scheme, Leave, Leave policy band, Leave type, Organization, Organization contact link, Product, Team — 11 categories, but **no "Leave band assignment" category exists at all**.
4. Query the database directly: `SELECT DISTINCT auditable_type FROM rf_audit_events;` — confirms `RedminefluxPlatform::UserBandAssignment` never appears, even though the table (`rf_user_band_assignments`) genuinely has rows created, edited and deleted during this session.

**Symptom 2 — Leave Policy Band's own Update action never audited:**
1. Create a Leave Policy Band (e.g. "QA Test Band") — confirmed this correctly produces a `created` audit entry (audit event id 33 in this run).
2. Edit the same band twice, on two separate occasions: once adding a day-value to a previously-empty leave-type row in its "Leave types and days" matrix, once changing only its plain top-level "Description" field.
3. Check the audit log / `rf_audit_events` table after each edit — the total audit-event count does not increase either time, and `SELECT * FROM rf_audit_events WHERE auditable_type ILIKE '%LeavePolicyBand%'` still shows only the original single `created` row, no `updated` row for either edit, despite both edits genuinely persisting to the database (confirmed via direct `rf_leave_policy_bands`/`rf_leave_policy_band_details` queries).

## Expected result

- Every create, edit and delete of every Platform-owned shared record should produce an audit log entry — this is the Audit log screen's own stated purpose ("Every create, edit and delete of a shared record, with who did it and when... that is what makes it worth reading").
- `UserBandAssignment` (Leave Band Assignment) should appear in the Audit log, including as a filterable Record type, the same as the other 11 shared entities.
- `LeavePolicyBand` Update actions should be audited, consistent with its own Create action already being audited, and consistent with every other shared entity's Update action being audited (Holiday, Team, Organization, Contact, etc. all log Updated correctly).

## Actual result

- `UserBandAssignment` create/edit/delete produce zero audit log entries and the entity isn't even listed as a filterable Record type — a complete audit blind spot for this one shared entity.
- `LeavePolicyBand` logs Create but silently drops Update — verified twice, including a plain top-level field edit (Description), ruling out this being specific to the detail-row ("Leave types and days") matrix alone.

## Evidence

### Screenshot

![Bug evidence](../../screenshots/BUG-PLT-064/audit-log-overview.png)

### Retest screenshot (fill after fix is verified)

![Retest result](../../screenshots/BUG-PLT-064/retest-yyyy-mm-dd-pass.png)

### Console / log

- DB verification: `SELECT DISTINCT auditable_type FROM rf_audit_events ORDER BY 1;` returns exactly 11 types (Contact, Department, Holiday, HolidayScheme, Leave, LeavePolicyBand, LeaveType, Organization, OrganizationContactLink, Product, Team) — `UserBandAssignment` is absent.
- DB verification: `SELECT * FROM rf_audit_events WHERE auditable_type ILIKE '%LeavePolicyBand%';` returns exactly one row, `action='created'`, `auditable_id=1` — no `updated` row exists despite two separate, confirmed-persisted edits to that same record (id 1) later in the same session.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): N/A
