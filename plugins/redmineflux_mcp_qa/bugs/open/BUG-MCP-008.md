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

- Duplicate found: No
- Existing bug reference (if duplicate): — (checked `bugs/_duplicates.md` and `bugs/_index.md`; no prior
  MCP or Platform bug touches `rf_leaves`/leave-request creation)

## Impact on ticket #130154 testing

This blocks the remainder of **TC-MCP-096** (leave request full lifecycle: approve/reject/cancel, visibility,
band-gating) — none of that can be exercised while filing itself is broken. TC-MCP-096 is recorded as
**BLOCKED** pending this fix, not FAIL, since the Platform tool itself (`create_leave`) is calling through
correctly and surfacing the real underlying error faithfully (no MCP-layer misbehavior) — see
`MCP_PLATFORM_TOOL_ALIGNMENT.md`.
