# Bug Report Template

- Bug ID: BUG-PLT-064
- Production Redmine Issue ID: #132770 (reported 2026-12-14, assigned Prashant Chaurasia, status New)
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

### Retest screenshot

See the "Retest (2026-12-15) — CONFIRMED FIXED" section below for the full retest evidence and screenshots.

### Console / log

- DB verification: `SELECT DISTINCT auditable_type FROM rf_audit_events ORDER BY 1;` returns exactly 11 types (Contact, Department, Holiday, HolidayScheme, Leave, LeavePolicyBand, LeaveType, Organization, OrganizationContactLink, Product, Team) — `UserBandAssignment` is absent.
- DB verification: `SELECT * FROM rf_audit_events WHERE auditable_type ILIKE '%LeavePolicyBand%';` returns exactly one row, `action='created'`, `auditable_id=1` — no `updated` row exists despite two separate, confirmed-persisted edits to that same record (id 1) later in the same session.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): N/A

## Retest (2026-12-15) — CONFIRMED FIXED

**Fix:** `redmineflux_platform`, `main`, commit `3696018`. Dev journal on #132770: "Symptom 1, Leave band
assignment: Creating, editing and deleting an assignment is now audited. The row shows 'person · band · year',
even after the assignment is deleted. 'Leave band assignment' now appears in the Audit log's Record type filter.
Symptom 2, Leave policy band edits: Changing the Description is now logged as an 'Updated' row. Changes to the
days per leave type are logged too: a changed value, a newly added type and a removed type. Saving a band
without changing anything does not create an empty row."

**Environment:** `redmine-platform-fresh-test` Docker stack (`http://localhost:3018`) — same environment as the
original bug. The host-side plugin checkout at `C:\redmine-platform-fresh-test\plugins\redmineflux_platform` was
`git fetch`ed + `git pull origin main` (fast-forward `a230cc2..3696018`), confirmed present inside the container
(`git log --oneline -1` → `3696018`), and the container was restarted so the Rails process reloaded the plugin
code before any retest step ran.

**Symptom 1 retest — Leave band assignment, via UI:**

1. Created a Leave Band Assignment (Alice QA · "QA Retest Band 131703" · 2027) via
   `/redmineflux_platform/list/user_band_assignments/new`.
2. Edited it (year 2027 → 2028) via its Edit screen.
3. Deleted it via its Delete confirmation dialog.
4. The record's own detail page showed a "History" panel with both Created and Updated entries even before the
   delete step. DB confirmed all 3 actions logged:
   ```
   id=59 RedminefluxPlatform::UserBandAssignment created 2026-12-15 08:09:06
   id=60 RedminefluxPlatform::UserBandAssignment updated 2026-12-15 08:09:23
   id=61 RedminefluxPlatform::UserBandAssignment deleted 2026-12-15 08:09:39
   ```
5. On the Audit log screen (`/redmineflux_platform/list/audit_events`), the "Record type" filter dropdown now
   includes **"Leave band assignment"** as its own option, alongside the original 11 categories — the missing
   category from the original bug report is now present. All 3 rows (Created / Updated / Deleted, each showing
   "Alice QA · QA Retest Band 131703 · 2027/2028") appear in the log.

**Symptom 2 retest — Leave policy band Update, via UI:**

1. Edited "QA Retest Band 131703" (id 2): changed Description (blank → "Retest for BUG-PLT-064"), changed Sick
   Leave 5 → 8 days, and added a new leave type (Comp-Off → 2 days). Saved.
2. The band's own detail page's "History" panel now showed **both** Created and Updated entries (previously only
   Create was ever logged, per the original bug).
3. DB confirmed the exact change detail was captured, not just a bare "updated" marker:
   ```
   changes_json: {"description":{"from":"","to":"Retest for BUG-PLT-064"},
                  "Days: Sick Leave":{"from":5,"to":8},
                  "Days: Comp-Off":{"from":null,"to":2}}
   ```
   This matches the dev's claim exactly: a changed value (Sick Leave), a newly added type (Comp-Off), and the
   plain top-level field (Description) are all captured in one Updated row.
4. **No-op save check:** saved the same band's Edit form again with zero field changes — audit event count for
   this record stayed at 2 (the original `created` + the one `updated` row above), confirming "saving a band
   without changing anything does not create an empty row."

**Screenshots:**
![Record type filter](../../screenshots/BUG-PLT-064/retest-2026-12-15-pass-record-type-filter.png)
![Leave policy band Updated logged](../../screenshots/BUG-PLT-064/retest-2026-12-15-pass-leave-policy-band-updated-logged.png)

**Status: CONFIRMED FIXED.** Both audit coverage gaps — the missing `UserBandAssignment` entity entirely, and
`LeavePolicyBand`'s silently-dropped Update action — are closed, with change-level detail captured correctly and
no spurious empty rows on a no-op save. Moving to `bugs/closed/`.
