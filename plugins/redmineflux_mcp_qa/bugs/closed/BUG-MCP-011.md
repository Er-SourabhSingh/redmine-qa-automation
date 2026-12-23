# Bug Report Template

- Bug ID: BUG-MCP-011
- Production Redmine Issue ID: #134239
- Title: Deleting a holiday schema — including the active one — is never refused, even while holidays still reference it; it silently orphans them and can wipe every effective holiday for the org
- Redmine version: 6.0 (local Docker, `C:\crux-redmine`, `localhost:3021`)
- Plugin name: Redmineflux Shift Management (`redmineflux_shift_management`), surfaced while testing #133496's `redmineflux_shift_management_delete_holiday_schema` MCP tool, but the defect is in the plugin's own model/controller, not the MCP layer.
- Plugin version: branch `feature/rsm-179-mcp-api` (rsm-179), from master `cc8074b`
- Environment: `C:\crux-redmine` Docker stack, `localhost:3021`
- Browser: N/A — REST API / MCP tool testing, no UI involved
- User role: Administrator (`admin`) — the same caller the MCP tool itself uses

## Steps to reproduce

1. Create a holiday schema and make it active (`create_holiday_schema`, then `update_holiday_schema(active=true)`,
   or create the very first schema, which is active by default).
2. Add a holiday to it (`create_holiday(..., schema_id=<that schema>)`).
3. Confirm it shows up for the current/a future year: `list_effective_holidays(year=...)`.
4. Delete the schema: `delete_holiday_schema(schema_id=<that schema>)`.
5. Call `list_effective_holidays(year=...)` again, and `get_holiday`/`list_holidays` for the holiday created
   in step 2.

## Expected result

- Every other "delete while referenced" case in this same plugin refuses the delete with a clear validation
  message instead of silently breaking the reference — confirmed working correctly in this same session for
  shifts ("cannot be deleted while shift assignments still refer to it"), leave types ("cannot be deleted
  while leave balances still refer to it") and leave policy bands ("cannot be deleted while employee band
  assignments still refer to it"). A holiday schema that still has holidays attached — and especially one
  that is the current *active* schema — should be refused the same way, or at minimum the deletion should not
  be allowed to leave the organization with zero effective holidays with no warning.

## Actual result

- `delete_holiday_schema` succeeds unconditionally (`"Holiday schema deleted"`), with no check for existing
  holidays and no special handling for the active schema.
- The holiday that referenced it is not deleted, but silently orphaned: `get_holiday`/`list_holidays` show it
  with no schema line at all (previously `"schema QA Fixture Holiday Schema (#1)"`, now absent).
- Because `list_effective_holidays` only returns "the active holiday schema's [holidays], plus yearly
  recurring ones" (per the tool's own documented behavior), and this was the *only* schema (so there is now no
  active schema at all), the org's effective-holidays view silently goes from 2 holidays to **0** — including
  a holiday that still physically exists in the database and is non-recurring, so it can never surface again
  on its own:
  ```
  list_effective_holidays(year=2027) → "Holidays 2027 (active schema: none) — 0: none"
  ```
  This affects every downstream consumer of "is this date a holiday" (attendance calendars, dashboards,
  leave-day calculations), with no error, no confirmation prompt, and no trace other than the holiday's own
  record quietly losing its `schema_id`.
- Root cause, confirmed by reading the source: `RfHolidaySchema` declares
  `has_many :rf_holiday_managements, foreign_key: :schema_id, dependent: :nullify`, and
  `HolidaySchemasController#destroy` calls `@schema.destroy` with no existence/in-use guard at all — unlike
  the sibling controllers for shifts, leave types and leave policy bands, which all raise a `RecordInvalid`
  the base controller translates into a clear refusal message.

## Evidence

### Console / log

- Live reproduction (this session):
  - `create_holiday_schema(name="QA Fixture Holiday Schema")` → created, active by default (first schema).
  - `create_holiday(name="QA Fixture Holiday", holiday_date="2027-01-01", schema_id=1)` → created.
  - `list_effective_holidays(year=2027)` → 1 holiday shown, correct.
  - Added a second holiday the same way, confirmed 2 holidays shown.
  - `delete_holiday_schema(schema_id=1)` → `"Holiday schema deleted"` — no refusal, no warning.
  - `get_holiday(holiday_id=1)` afterward → `"#1 2027-01-01 QA Fixture Holiday (national)"` — the
    `schema ... (#1)` suffix every other holiday's output shows is gone.
  - `list_effective_holidays(year=2027)` afterward → `"Holidays 2027 (active schema: none) — 0: none"`.
- Source read: `app/models/rf_holiday_schema.rb` (`dependent: :nullify`, no in-use guard), contrasted with
  `app/models/rf_shift.rb` / the leave-type and leave-policy-band models, which all correctly block deletion
  while referenced (their own refusal messages were independently confirmed working in this same session).

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): N/A

## Retest — 2026-12-23

- **Result: FIXED.** Pulled `redmineflux-shift-management` master (commit `39a73d8`, "rsm-197: the REST API says why
  it refuses, refuses unknown users, keeps holiday schemas in use (Flux #134237, #134238, #134239)"), restarted the
  `redmine` and `mcp` containers on `C:\crux-redmine`, built a fresh throwaway active schema (#3) with one holiday
  (#3), and re-ran the exact repro:
  - `delete_holiday_schema(schema_id=3)` while still active →
    `"Validation error: This holiday schema cannot be deleted while it is the active schema. Make another schema active first."`
  - Deactivated it, retried while its holiday still referenced it →
    `"Validation error: This holiday schema cannot be deleted while 1 holiday still refers to it. Delete or move its holidays first."`
  - **Regression check**: created a second, unused, inactive, holiday-free schema (#4) and deleted it — succeeded
    normally (`"Holiday schema deleted"`), confirming the new guard only blocks genuine in-use cases, not every
    schema.
  Both refusal paths from the acceptance criterion now work. Retest fixtures (schemas #3/#4, holiday #3) cleaned
  up afterward.
