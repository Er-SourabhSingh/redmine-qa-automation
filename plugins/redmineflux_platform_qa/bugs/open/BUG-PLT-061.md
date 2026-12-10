# Bug Report Template

- Bug ID: BUG-PLT-061
- Production Redmine Issue ID: #131569
- Title: Shift Management legacy leave-application merge crashes on upgrade — `rf_leaves.leave_type` NOT NULL violation silently cancels the whole migration, leaving data stranded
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
  - This is 100% reproducible on any real Shift Management install that has ever had a leave request filed — not an edge case or test-data artifact. I independently confirmed the 6 rows are genuine legacy data (`created_at` dated 2026-09-10, three months before this test), not anything created during this QA session.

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
