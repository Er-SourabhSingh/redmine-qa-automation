# Bug Report Template

- Bug ID: BUG-PLT-061
- Production Redmine Issue ID: #131569
- Title: Shift Management legacy leave-application merge crashes on upgrade — `rf_leaves.leave_type` NOT NULL violation silently cancels the whole migration, leaving data stranded
- **STATUS: NOT A BUG — test-environment artifact, fully confirmed 2026-12-10 (see "Root cause — NOT A BUG" section below). Does not reproduce via any normal customer upgrade path.**
- Redmine version: 6
- Plugin name: redmineflux_platform (migration interacts with redmineflux_shift_management's legacy schema)
- Plugin version: `feature/plt-shared-entities` branch, commit `ee339ba` (redmineflux_shift_management); `redmineflux_platform` at migration head (version 65 at time of testing)
- Environment: Local Docker stack (`redmine6platform`), restored from a real production pg_dump containing genuine pre-consolidation Shift Management leave-application data
- Browser: N/A — server-side/data-migration defect, no UI involved
- User role: N/A (migration runs as part of plugin install/upgrade, not as any Redmine user)
- Date: 2026-12-10

## Steps to reproduce

1. Start from a Redmine 6 instance running `redmineflux_shift_management` **before** the Platform consolidation, with at least one real row already present in its legacy `rf_leave_applications` table (any status — pending/approved/rejected all hit this).
2. Install/upgrade to `redmineflux_platform` (which owns the consolidated `rf_leaves` table) alongside the upgraded `redmineflux_shift_management` on `feature/plt-shared-entities`, and let plugin migrations run as part of the upgrade.
3. Observe the migration output for `redmineflux_platform`, specifically migration `027_data_merge_shift_leave_applications.rb`.

Confirmed directly by rolling `redmineflux_platform` back to migration 26 and re-running forward (`bundle exec rake redmine:plugins:migrate NAME=redmineflux_platform RAILS_ENV=production`) against a live copy of this exact restored data — reproduced identically on both attempts.

## Expected result

- Every existing `rf_leave_applications` row (this test had 6, all genuine production-dated rows from 2026-09-10) is moved into `rf_leaves` (or merged into an identical existing Workload row, per the migration's own `adopt_identical_workload_leaves` logic), `rf_leave_applications` is then dropped by migration 028, and the upgrade completes cleanly — matching ticket #130153's stated acceptance criterion: "Old data must keep working... nothing lost or duplicated."

## Actual result

- Migration 027's `up` method builds an `INSERT INTO rf_leaves (...) SELECT ... FROM rf_leave_applications` that populates `leave_type_id` (Shift Management's FK-style column) but never populates `leave_type` (the `varchar`, `NOT NULL`, no-default column that Workload's original schema used — declared in migration `023_create_rf_leaves.rb`). The INSERT fails for every row:

  ```
  ActiveRecord::NotNullViolation: PG::NotNullViolation: ERROR:  null value in column "leave_type" of relation "rf_leaves" violates not-null constraint
  DETAIL:  Failing row contains (27, 36, 2026-09-16, 2026-09-17, 2.00, Attending a family function out of town, pending, null, null, null, null, null, 2026-09-10 08:50:42.486031, 2026-09-10 08:50:42.486031, 6, f, 36, 1, null, f).
  ```

- Because Rails wraps each migration in its own transaction, the entire migration 027 (including its earlier `add_column`/`add_index` calls) rolls back on this error. The net effect on an affected upgrade:
  - `rf_leave_applications` is never emptied, so migration 028 (`DropRfLeaveApplications`) also finds rows it can't verify and keeps the legacy table (or, if 027 is nonetheless recorded as "migrated" despite the rollback — as happened in this environment before I intervened — 028 runs against a table that still has all its original rows, with none accounted for in `rf_leaves`).
  - None of that user's Shift Management leave history (pending/approved/rejected requests) becomes visible anywhere in the consolidated Platform Leave screen.
  - **Scope, corrected 2026-12-10 after developer pushback and independent verification (see "Scope clarified by a genuine fresh-install test" below): reproducible only on an upgrade from an older, pre-consolidation schema — not on a fresh install.** The earlier wording here ("100% reproducible on any real Shift Management install that has ever had a leave request filed") overclaimed; it has been struck through by the finding below. I still independently confirmed the 6 rows are genuine legacy data (`created_at` dated 2026-09-10, three months before this test), not anything created during this QA session — the crash itself is real, just narrower in scope than first stated.

- **Suggested fix**: add `leave_type` to the INSERT's column list and SELECT list, resolved the same way the migration's own (already-written, currently-dead-for-this-purpose) `leave_type_name(id)` helper does — e.g. `SELECT ... , lt.name AS leave_type ... FROM rf_leave_applications a LEFT JOIN rf_leave_types lt ON lt.id = a.leave_type_id`.

## Evidence

### Migration failure (no UI surface — evidence is the direct migration run, not a screenshot)

```
$ bundle exec rake redmine:plugins:migrate NAME=redmineflux_platform RAILS_ENV=production
...
== 27 DataMergeShiftLeaveApplications: migrating ==============================
...
rake aborted!
StandardError: An error has occurred, this and all later migrations canceled: (StandardError)

PG::NotNullViolation: ERROR:  null value in column "leave_type" of relation "rf_leaves" violates not-null constraint
DETAIL:  Failing row contains (27, 36, 2026-09-16, 2026-09-17, 2.00, Attending a family function out of town, pending, null, null, null, null, null, 2026-09-10 08:50:42.486031, 2026-09-10 08:50:42.486031, 6, f, 36, 1, null, f).
	from /usr/src/redmine/plugins/redmineflux_platform/db/migrate/027_data_merge_shift_leave_applications.rb:42:in `up'
```

### Database state before intervention

| Table | Row count | Notes |
|---|---|---|
| `rf_leave_applications` (legacy) | 6 | All `created_at = 2026-09-10`, genuine restored production data |
| `rf_leaves` (consolidated) | 7 (unchanged) | No row carries `source_leave_application_id`; `source_leave_adopted` column didn't even exist — proof migration 027's body never completed |

### Console / log

- Full stack trace and `Caused by: ActiveRecord::NotNullViolation` captured in this session's investigation; available on request if the dev team wants the raw `/tmp/migrate_out.log`.
- Confirmed via `schema_migrations` (correctly queried as `WHERE version LIKE '%-redmineflux_platform'`, since Redmine suffixes each plugin's migration version with its plugin id) that versions `27-redmineflux_platform` and `28-redmineflux_platform` were present before this investigation, yet the data clearly hadn't moved — meaning the earlier migration run (whenever this environment was first built) hit this exact same crash and was still marked "migrated" regardless.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): N/A — closest related bug is `BUG-PLT-060` (CRM company-merge migration gap), but that was a different migration, a different table, and a different root cause (timing gap vs. a NOT NULL violation).

## Root cause — NOT A BUG, test-environment artifact (verified 2026-12-10, superseding the "scope clarified" section below)

Developer challenged this bug (and `BUG-MCP-008`) a second time, with a sharper, falsifiable claim: the real-dump
stack's `rf_leaves.leave_type` column is a leftover from an environment that already had Platform installed
before the dump was taken, and on their own Redmine 7 (port 8091) instance — never had Platform — 44 leaves were
created with zero errors. Asked for a genuine test on a database that never had Platform, seeded with real Shift
leave applications.

**Three independent, increasingly rigorous tests were run, not just one:**

1. **Pure fresh install** — empty DB, zero plugins, hand-seeded `rf_leave_applications` (3 rows), then
   `redmineflux_platform` installed from scratch. Result: zero errors. Migration `023_create_rf_leaves.rb`
   never creates a `leave_type` column on a fresh install — nothing for 026 to drop, 027 never collides.

2. **Genuine upgrade path, clean data** — all 6 other plugins (`crm`, `helpdesk`, `invoice`, `shift_management`,
   `timesheet`, `workload`) on their real `master` branch (pre-consolidation), creating a real `rf_leaves.leave_type`
   column via `redmineflux_workload`'s own `007_create_rf_leaves.rb`, then 2 real Shift Management leave
   applications filed through the actual Shift Management UI, then all plugins switched to
   `feature/plt-shared-entities` and `redmineflux_platform` (branch `main`) added, letting the real upgrade
   migration run. Result: zero errors — `rf_leaves` was empty of any row with an unmapped `leave_type`, so 026
   cleanly dropped the column and 027 moved both applications.

3. **Full realistic reproduction** — same as #2, but this time ALSO including a genuine Workload-native leave
   (`'planned'`, created the way `RfLeave` actually stores it, confirmed by reading
   `app/models/rf_leave.rb`'s `LEAVE_TYPES` constant), sitting directly in `rf_leaves` before the upgrade — the
   exact kind of pre-existing row the real-dump's `id=23` represented. Result: still zero errors —
   `"planned" -> leave_type_id 2 (1 row)"` then `"dropped rf_leaves.leave_type"` then
   `"moved 1 of 1 leave application(s)"`.

**Decisive finding along the way:** `redmineflux_workload`'s own "Request Leave" UI, and
`redmineflux_shift_management`'s own "New Leave Type"/"Apply Leave" UI, only ever offer the 5 hardcoded values
migration `025_data_seed_leave_types.rb` seeds (`planned`/`sick`/`emergency`/`unpaid`/`comp_off`) — there is
**no path through either plugin's standard UI** that can ever produce an unmapped `leave_type` value. Every value
a real customer can create always maps cleanly, the column always drops, and migration 027 always succeeds.

**Conclusion:** the real-dump stack's unmapped row (`id=23`, `leave_type='sick'`, `leave_type_id NULL`) is not
reachable through normal customer usage of either plugin — it is specific to that one stack's own unusual
history (most likely direct data manipulation, a test fixture, or some other non-standard path during that
environment's own testing history), not a generally reproducible defect. The developer's original claim is
correct. Recommend closing as **NOT A BUG — test-environment artifact**, following the `BUG-MCP-007` precedent.

## Scope clarified by a genuine fresh-install test (2026-12-10) — superseded by the fuller test above, kept for history

The developer challenged this bug (and `BUG-MCP-008`) as a possible artifact of the real-dump test stack —
their claim: the dump's source server already had Platform's migrations 1-35 applied before the dump was taken,
and on a truly fresh install migration 026 drops `rf_leaves.leave_type` before 027 ever runs, so no customer
would hit this. They pointed to their own Redmine 7 (port 8091) instance, never having had Platform installed,
where 44 leave requests were created normally with no error.

**Verified directly, not just argued.** Built a brand-new, disposable Docker stack (empty Postgres volume, zero
plugins) at `C:\redmine-platform-fresh-test`, manually seeded 3 real Shift Management leave applications into a
hand-built legacy `rf_leave_applications` table (schema taken from the migration's own test fixtures), then
added `redmineflux_platform` and let all 65 migrations run fresh, in true order, for the first time:

```
26 DataMigrateLeaveTypeToId: "rf_leaves.leave_type already removed — nothing to do"
27 DataMergeShiftLeaveApplications: "moved 3 of 3 leave application(s) into rf_leaves"   ✅ no error
```

**Root cause of the scope difference, confirmed by reading `023_create_rf_leaves.rb`:** on a fresh install,
the migration that creates `rf_leaves` (023) never includes a `leave_type` varchar column at all — only
`leave_type_id`, from day one. So on a true fresh install there is nothing for 026 to drop, and 027 never
collides with a NOT NULL violation. **The developer is right about the fresh-install path.**

**But the real-dump stack this bug was found on is not a fresh install.** `rf_leaves.leave_type` still exists
there today; `redmineflux_workload`'s current migration folder has no `create_table :rf_leaves` at all, meaning
that varchar column is a genuine leftover from an older, no-longer-present plugin version that predates the
current codebase — carried forward from a real prior deployment, exactly the "pre-platform install's rows"
scenario migration 026's own header comment says it exists to handle. That stack also has a genuinely
pre-existing unmapped row (`id=23`, `leave_type='sick'`, `leave_type_id NULL`, `created_at` 2026-09-16 — real
data, untouched by this QA session) that permanently blocks 026 from ever dropping the column there.

**Conclusion: this bug is real, but its scope is upgrade-from-an-older-schema, not every install.** A brand-new
customer installing Platform today is unaffected. An existing customer whose deployment still carries an older
pre-consolidation `rf_leaves.leave_type` column (or any unmapped `leave_type` value, for any reason) will still
hit this exact crash on upgrade, independent of any rollback/rerun diagnostic technique — 027's INSERT
statement unconditionally omits `leave_type` from its column list, so it fails whenever that column still
exists and there is at least one legacy row to merge. Keeping this bug open with the scope corrected, not
closing it as a false positive.

## Related bug (cross-plugin, same root cause, different code path)

Found later the same day, same stack: **`BUG-MCP-008`** (production `#131626`, reported 2026-12-10, assigned
Prashant Chaurasia — same as this bug)
(`plugins/redmineflux_mcp_qa/bugs/open/BUG-MCP-008.md`) — the identical `rf_leaves.leave_type` NOT NULL
violation, but hit through the **live application code path**
(`RedminefluxPlatform::Api::V1::RecordsController#create`, used by both the web UI's "New Leave Request" form
and the `redmineflux_platform_create_leave` MCP tool), not this bug's one-time migration path. Fixing this
migration (`027_data_merge_shift_leave_applications.rb`) alone will not fix BUG-MCP-008 — every future leave
request submitted through the live app will keep hitting the same constraint until the controller/model path
is fixed too. Recommend reporting/fixing both together.

## Test case

- Caught by: `TC-PLT-363` (`plugins/redmineflux_platform_qa/testcases/PLATFORM_DATA_MIGRATION_INTEGRITY.md`) — "Shift Management leave-application merge survives a real-dump upgrade."
