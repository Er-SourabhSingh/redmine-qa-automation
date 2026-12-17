# Bug Report Template

- Bug ID: BUG-PLT-067
- Production Redmine Issue ID: #131703 (filed on production directly 2026-12-10 by Sourabh Singh — no prior local bug file existed; backfilled 2026-12-14 at retest time)
- Title: After upgrade, Workload users with no leave band can no longer request leave
- Redmine version: 6
- Plugin name: redmineflux_platform
- Plugin version: commit `465a9c5` (fix) — bug present before this commit
- Environment: `redmine-platform-fresh-test` (disposable Docker stack, `http://localhost:3018`)
- Browser: Chromium (Playwright)
- User role: Workload user with no Shift Management leave band assignment
- Date: 2026-12-10 (filed to production) / 2026-12-14 (retested, closed)

## Steps to reproduce

1. Start from an old install that had both Workload (fixed leave types, no bands) and Shift Management
   (its own leave bands, assigned to only a couple of users).
2. Upgrade to current Platform + Workload.
3. Log in as (or file on behalf of) a user who used Workload leave before the upgrade but was never assigned a
   Shift Management leave band, and open New Leave Request.

## Expected result

- People who could file Workload leave before the upgrade can still file it afterwards with their old leave
  types, or the upgrade clearly assigns/flags this for an admin.

## Actual result (before fix)

- Leave Type was an empty list and the form said "No leave band is assigned to <user>..." for every user
  without a Shift Management band (effectively everyone except the few who already had one).
- Even banded users only saw the 1–2 types their band covered — the old Workload-native types became unusable
  for anybody.
- Root cause (`UserBandAssignment.bands_in_use?` / `Leave#leave_type_is_one_the_band_permits`): once ANY band
  existed anywhere in the shared table, the band rule switched on for every Workload user too, even ones never
  assigned one.

## Fix

`redmineflux_platform`, `main`, commit `465a9c5` (2026-12-09), in `leave.rb` (band check) and
`lib/redmineflux_platform/shared_entities.rb` (leave type options, `BUG-PW-401`): a person with no band
assigned is no longer refused — only a band narrows the available types. Both the model-level validation and
the server-rendered leave-type-options list now offer every active type to an unbanded person; the "no band"
note is suppressed for them.

## Retest (2026-12-14, `redmine-platform-fresh-test`, localhost:3018)

Created a new Leave Policy Band (`QA Retest Band 131703`, Sick Leave only, 5 days) and assigned it to `bob.qa`
for 2026 — this makes `bands_in_use?` true system-wide, the exact condition this bug requires to manifest.
Confirmed live:

1. **`alice.qa` (no band assignment at all)** opens New Leave Request — Leave Type dropdown shows all 6 active
   types (Comp-Off, Emergency Leave, Planned Leave, QA Test Leave, Sick Leave, Unpaid Leave), no "no band"
   message. A request (Sick Leave, half day, 2027-01-05) saved successfully (`status=pending`, `days=0.50`).
   PASS.
2. **`bob.qa` (band-assigned)** opens New Leave Request — Leave Type dropdown shows only "Sick Leave (5 of 5
   days left)", correctly narrowed to the band's one permitted type. PASS.

**Verdict: CONFIRMED FIXED.** Both items from the production journal's own retest checklist PASS.

## Evidence

### Retest screenshot

![Retest result](../../screenshots/BUG-PLT-067/retest-2026-12-14-pass-unbanded-full-type-list.png)

## Duplicate check

- Duplicate found: No (related in spirit to the already-closed `BUG-PLT-053`/`BUG-PLT-056`, which covered the
  opposite direction of this same band-gate area, but this is a distinct regression introduced later)

## Follow-up verification (2026-12-17)

User asked directly whether a user with no Leave Band assignment can apply for leave (e.g. Emergency Leave) at
all. Re-confirmed this fix's intended behavior still holds, live on `redmine-docker-6-platform` (`localhost:3013`,
a different environment from the original 2026-12-14 retest): `builder-2` (confirmed zero band via
`UserBandAssignment.band_for` returning `nil`, with `bands_in_use?` true because `aurora.wren` has a band from
this same session's other testing) opened New Leave Request, saw all 7 active Leave Types unfiltered with no "no
band" message, and successfully created two leave requests of different types (Comp-Off, then Unpaid Leave) with
zero gate enforced — exactly the intended "no band, no narrowing" behavior this bug's fix introduced. Still
CONFIRMED correct, not a reopening — logged here as additional positive confirmation only.
