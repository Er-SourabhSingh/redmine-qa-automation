# Bug Report Template

- Bug ID: BUG-PLT-062
- Production Redmine Issue ID: <!-- not yet reported to production — leave blank, see CLAUDE.md §5 -->
- Title: Timesheet settings' `allowed_past_days_timelog` has no upper-bound validation — admin can configure the "restrict backdated time logging" feature to a value that defeats its own purpose
- Redmine version: 6
- Plugin name: redmineflux_timesheet
- Plugin version: at retest3 migration head (restored from `redmine-db-2026-12-10.dump`)
- Environment: `redmine v6 - platform - retest3` (disposable Docker stack, port 3016) — restored from the same real-data dump used for the completed `platform_crm`/`platform_invoice`/`platform_shift` retest folders. Not the shared `localhost:3014` stack, not the live `localhost:3013` stack.
- Browser: N/A — confirmed via direct API call and via `rails runner` model-level test, no UI involved
- User role: Settings update performed as admin (expected — only admins can change plugin settings); the resulting defect was then independently confirmed as exploitable/visible to an ordinary **non-admin** user logging time (`james.harrison`, id 34, `admin=false`, `status=1` active, ordinary project member — re-tested twice, including once after an initial run had used a locked non-admin account, to rule out any admin-bypass or account-status artifact)
- Date: 2026-12-14

## Steps to reproduce

1. As admin, `PATCH /api/timesheet_settings.json` with body `{"settings": {"allowed_past_days_timelog": 5000}}` (params must be wrapped under `settings:{...}` per `api/settings_controller.rb` — this is itself a prerequisite confirmed working correctly, see "Related" below).
2. Observe the response: `200 {"success":true, ...}` with `allowed_past_days_timelog: 5000` saved — no validation error, despite the tool's own documented valid range being 0-365.
3. Enable the feature this setting controls: `allow_past_date_timesheet = true` (also saved with no issue).
4. As an ordinary, active, non-admin user (`User.current` set to a real project member), attempt to create `TimeEntry` records at increasing distances into the past: 7, 100, 400, 4000, 4999, 5001, 6000 days back.
5. Observe which are accepted vs. rejected by the model-level validation `spent_on_within_allowed_past_window` / `past_days_exceeded?` (in `lib/redmineflux_timesheet/patches/time_entry_patch.rb`).

## Expected result

- The settings API should refuse to save `allowed_past_days_timelog` outside a sane bound (the tool's own documentation says 0-365), the same way it already correctly refuses a non-boolean value for `notify_on_approval` and a negative `auto_approve_threshold`.
- Even if an out-of-range value were somehow saved, the "restrict backdated time logging" feature should not be configurable to a value so large that it no longer meaningfully restricts anything.

## Actual result

- `api/settings_controller.rb`'s `validate_settings` method (~lines 208-209) only checks `allowed_past_days_timelog >= 0` — no upper bound at all.
- `time_entry_patch.rb`'s own `past_date_timelog_settings` class method independently reads the same raw value with `days = [days_raw.to_i, 0].max` — also floor-only, no ceiling — so even a defensive clamp at the enforcement layer doesn't exist either.
- **Confirmed real functional consequence, not just an unvalidated setting:** with `allow_past_date_timesheet` enabled and `allowed_past_days_timelog` saved as `5000`, a genuine non-admin user's `TimeEntry` creation was:
  - **ACCEPTED** for `spent_on` up to 4999 days in the past (≈13.7 years)
  - **REJECTED** only starting at 5001 days back (error: `"You can only log time for the last 5000 days (from 6 Apr 2013)."`)
  - i.e., the enforcement engine faithfully honors whatever value was saved — the missing upper-bound check means an admin (deliberately or by typo/mistake) can configure this feature to a setting that lets anyone backdate time entries by over a decade, which defeats the entire purpose of a "restrict backdated time logging" control.
- Re-tested twice with two different non-admin users (first `builder-1`, found afterward to be a locked `status=3` account; then `james.harrison`, confirmed `admin=false`/`status=1` active) to rule out the result being an artifact of account status or any admin bypass in `current_user_admin?` (which only short-circuits for `User.current.admin?` — both test users were confirmed non-admin). Both runs produced identical results.

## Evidence

### Console / log

```
config now: {:allow=>true, :days=>5000, :time=>"23:59", :block_edit_delete=>false}
user=james.harrison id=34 admin=false status=1
issue=26 project=FileCabinet
days=7 spent_on=2026-12-07 => ACCEPTED
days=100 spent_on=2026-09-05 => ACCEPTED
days=400 spent_on=2025-11-09 => ACCEPTED
days=4000 spent_on=2016-01-01 => ACCEPTED
days=4999 spent_on=2013-04-07 => ACCEPTED
days=5001 spent_on=2013-04-05 => REJECTED: You can only log time for the last 5000 days (from 6 Apr 2013).
days=6000 spent_on=2010-07-11 => REJECTED: You can only log time for the last 5000 days (from 6 Apr 2013).
restored: {"allow_past_date_timesheet"=>"0", "allowed_past_days_timelog"=>30}
```

Settings were restored to a sane value (`allow_past_date_timesheet=0`, `allowed_past_days_timelog=30`) on `retest3` immediately after each test — this stack is disposable but was left in a clean state regardless.

### Source references

- `app/controllers/api/settings_controller.rb` — `validate_settings`, ~lines 208-209: only `allowed_past_days_timelog >= 0` checked, no upper bound.
- `lib/redmineflux_timesheet/patches/time_entry_patch.rb` — `self.past_date_timelog_settings` (~line 79-94): `days = [days_raw.to_i, 0].max`, floor-only; `spent_on_within_allowed_past_window`/`past_days_exceeded?` (~lines 243-250, 569-588): enforcement correctly uses whatever value was saved, with no independent sanity cap.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): N/A — this is the still-open third sub-scenario of the developer's own `RESOLVED-BUG-PT-802` (`platform_timesheet` handoff), whose other two sub-scenarios (non-boolean `notify_on_approval`, negative `auto_approve_threshold`) were independently confirmed FIXED during this same retest pass.

## Related

Found while retesting `RESOLVED-BUG-PT-802.md` from the 233-bug developer handoff package
(`QA_BUGS_HANDOFF_RETEST_LOG.md`, `platform_timesheet` section) — logged there as a PARTIAL result pending this
bug's filing. See that log for the full `platform_timesheet` folder context (50/51 PASS, this the 1 open finding).

## Test case

- Not yet mapped to a `TC-PLT-*` test case ID — this was found via direct retest of a developer-reported bug, not
  via a scripted test case from this repo's own `testcases/` suite.
