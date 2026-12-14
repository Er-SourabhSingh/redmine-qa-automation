# Bug Report Template

- Bug ID: BUG-PLT-065
- Production Redmine Issue ID: #131700 (filed on production directly 2026-12-10 by Sourabh Singh — no prior local bug file existed; backfilled 2026-12-14 at retest time)
- Title: Half-day leave on a weekend or holiday is accepted and counted as 0.5 day
- Redmine version: 6
- Plugin name: redmineflux_platform
- Plugin version: commit `465a9c5` (fix) — bug present before this commit
- Environment: `redmine-platform-fresh-test` (disposable Docker stack, `http://localhost:3018`)
- Browser: Chromium (Playwright)
- User role: Employee with a leave band
- Date: 2026-12-10 (filed to production) / 2026-12-14 (retested, closed)

## Steps to reproduce

1. As an employee with a leave band, open Platform/Workload > Leave > New Leave Request.
2. Leave type Sick Leave, Start = End = a Saturday (or a configured holiday), tick Half Day, First half. Create.

## Expected result

- A half day on a non-working day (weekend or holiday) counts 0 and is refused with the same "no working days" message a full day would get.

## Actual result (before fix)

- Request saved with Days 0.5. Band balance dropped accordingly. A full-day request for the same date was correctly refused — only the half-day path was wrong.
- Root cause (`Leave#calculate_days`): the half-day branch never checked whether the date was a working day, so `working_days_present` incorrectly passed.

## Fix

`redmineflux_platform`, `main`, commit `465a9c5` (2026-12-09), in `Leave#calculate_days`
(`app/models/redmineflux_platform/leave.rb`): a half day now counts 0.5 only when the date is a working day
(checked through `working_days_between`, so Shift Management's shift-pattern override still applies);
otherwise 0, and `working_days_present` refuses it.

## Retest (2026-12-14, `redmine-platform-fresh-test`, localhost:3018)

Confirmed via live UI + DB verification as `alice.qa` (an employee with no band, bands made active in this
environment via a new `QA Retest Band 131703` assigned to `bob.qa`):

1. **Half day on a Saturday (2026-12-19) is refused** — form shows "The selected dates contain no working
   days — they are all weekends or holidays." PASS.
2. **Half day on a configured holiday (2026-12-25, "Christmas Break")** — identical refusal. PASS.
3. **Half day on a normal working day (2027-01-05, Tuesday)** — saved cleanly as `days=0.50`, `status=pending`
   (leave id 5 in `rf_leaves`). PASS.
4. MCP `calculate_leave_days` cross-check not performed on this environment (the `redmineflux-platform-local`
   MCP connector points at a different stack, `localhost:3013`) — source-level confirmation of the identical
   `calculate_days` method is sufficient corroboration alongside the 3 live checks above.

**Verdict: CONFIRMED FIXED.** All 3 live-testable items from the production journal's own retest checklist PASS.

## Evidence

### Retest screenshot

![Retest result](../../screenshots/BUG-PLT-065/retest-2026-12-14-pass-half-day-holiday-refused.png)

## Duplicate check

- Duplicate found: No
