# Bug Report Template

- Bug ID: BUG-MCP-008
- Production Redmine Issue ID: <!-- not yet reported to production -->
- Title: Creating any leave request fails with a 500 Internal Server Error — `rf_leaves.leave_type` NOT NULL column never populated
- Redmine version: 6.x (real production-dump upgrade path, see `PLATFORM_DATA_MIGRATION_INTEGRITY.md`)
- Plugin name: Redmineflux Platform (`redmineflux_platform`) — surfaced while testing the MCP tool alignment ticket #130154's `redmineflux_platform_create_leave` tool, but reproduced independently through the plugin's own web UI, so this is a Platform plugin bug, not an MCP-layer bug
- Plugin version: real-dump upgrade-path build, same as `BUG-PLT-061`'s environment
- Environment: dedicated stack `C:\redmine v6 - platform` (`localhost:3013`, real production-dump data)
- Browser: Chromium (Playwright MCP)
- User role: Administrator (`admin`); also reproduced when filing on behalf of a non-admin fixture user via the API/MCP tool
- Date: 2026-12-10

## Steps to reproduce

1. Open `http://localhost:3013/redmineflux_platform/list/leaves/new`.
2. Pick any user, any Leave Type (reproduced with both an existing type, "Casual Leave" #6, and a newly
   created disposable type, "MCP-Test-Leave-Type" #8), any valid Start Date / End Date.
3. Click **Create**.

Also reproduced directly via the Platform API/MCP tool (`redmineflux_platform_create_leave`), with and
without an explicit `user_id`, and with a freshly created leave type as well as a pre-existing one — same
failure every time, not tied to one specific leave type, user, or caller.

## Expected result

- The leave request is created (status `pending`), as the "New Leave Request" form's own UI and the
  `redmineflux_platform_create_leave` tool's documentation both describe.

## Actual result

- The web UI redirects to a bare **Redmine 500 error** page ("Internal Server Error"). The MCP tool call
  returns `Server error (500): Internal Server Error`.
- The Redmine application log (`docker compose logs redmine`) shows the real cause on every attempt:

  ```
  ActiveRecord::NotNullViolation (PG::NotNullViolation: ERROR:  null value in column "leave_type" of relation "rf_leaves" violates not-null constraint
  DETAIL:  Failing row contains (35, 475, 2026-07-06, 2026-07-10, 5.00, ..., pending, null, null, null, null, null, 2026-12-10 11:24:04.638781, 2026-12-10 11:24:04.638781, 8, f, 1, null, null, f).
  ```

  The row shows `leave_type_id` is correctly populated (the trailing `8`/`6` in the row), but a separate
  `leave_type` column — legacy, string-typed, `NOT NULL` with no default — is never set by whichever
  code path handles `Leave#create` (web controller and API controller both hit it), so every insert fails
  the database constraint and the whole feature is completely blocked: no leave request of any type, for
  any user, can be filed at all right now on this environment.

## Evidence

### Screenshot

![Bug evidence](../../screenshots/BUG-MCP-008/leave-request-create-500-error.png)

### Retest screenshot (fill after fix is verified)

![Retest result](../../screenshots/BUG-MCP-008/retest-yyyy-mm-dd-pass.png)

### Console / log

```
F, [2026-12-10T11:24:04.648431 #1] FATAL -- :
ActiveRecord::NotNullViolation (PG::NotNullViolation: ERROR:  null value in column "leave_type" of relation "rf_leaves" violates not-null constraint
DETAIL:  Failing row contains (35, 475, 2026-07-06, 2026-07-10, 5.00, TC-MCP-096 fixture leave request, pending, null, null, null, null, null, 2026-12-10 11:24:04.638781, 2026-12-10 11:24:04.638781, 8, f, 1, null, null, f).
):
```

Reproduced 4 times total: twice via the MCP tool for a non-admin fixture user (#475), once via the MCP tool
filing for self (admin, #1) with the same new leave type, once via the MCP tool filing for self with a
pre-existing leave type (#6) — then twice more via the web UI directly (first attempt not screenshotted,
second attempt screenshotted above). All 6 attempts produced the identical `NotNullViolation` on
`rf_leaves.leave_type`.

## Duplicate check

- Duplicate found: No (but see "Related bug" below — same root schema defect, different code path)
- Existing bug reference (if duplicate): — (checked this plugin's own `bugs/_duplicates.md` and
  `bugs/_index.md`; no prior MCP bug touches `rf_leaves`/leave-request creation)

## Related bug (cross-plugin, same root cause, different code path)

**`BUG-PLT-061`** (`plugins/redmineflux_platform_qa/bugs/open/BUG-PLT-061.md`, production `#131569`, found
the same day on the same stack) is the *exact same* `rf_leaves.leave_type` NOT NULL schema defect, but hit via
a different code path: its migration `027_data_merge_shift_leave_applications.rb`'s `INSERT ... SELECT` never
populates `leave_type`, breaking the one-time legacy-data migration. This bug (`BUG-MCP-008`) is the **live
application code path** — `RedminefluxPlatform::Api::V1::RecordsController#create` (hit by both the web UI's
"New Leave Request" form and the `redmineflux_platform_create_leave` MCP tool) — which has the identical gap:
whatever builds a new `Leave` record never sets `leave_type` either. **Fixing BUG-PLT-061's migration alone
will not fix this bug**: the migration only runs once, while every future leave request submitted through the
live app (forever, until this is fixed) will keep hitting this same NOT NULL constraint. Both bugs trace back
to the same underlying design gap — a legacy `leave_type` varchar column that's NOT NULL with no default,
which the current codebase has no live code path that still populates (both the migration's INSERT and the
live controller's `Leave.create` appear to have been written assuming the column was removed or made
nullable, but it wasn't). Recommend the developer fix both in the same pass: either populate `leave_type`
everywhere a `Leave` row is created (migration AND controller), using the same `leave_type_name(id)`-style
resolution BUG-PLT-061's suggested fix proposes, or — more robustly — make the column nullable/remove it if it
is genuinely dead, so no future code path can reintroduce this same class of bug.

## Impact on ticket #130154 testing

This blocks the remainder of **TC-MCP-096** (leave request full lifecycle: approve/reject/cancel, visibility,
band-gating) — none of that can be exercised while filing itself is broken. TC-MCP-096 is recorded as
**BLOCKED** pending this fix, not FAIL, since the Platform tool itself (`create_leave`) is calling through
correctly and surfacing the real underlying error faithfully (no MCP-layer misbehavior) — see
`MCP_PLATFORM_TOOL_ALIGNMENT.md`.
