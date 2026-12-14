# Bug Report Template

- Bug ID: BUG-PLT-066
- Production Redmine Issue ID: #131701 (filed on production directly 2026-12-10 by Sourabh Singh — no prior local bug file existed; backfilled 2026-12-14 at retest time)
- Title: A team leave approver's own request is approved instantly by themself
- Redmine version: 6
- Plugin name: redmineflux_platform
- Plugin version: commit `465a9c5` (fix) — bug present before this commit
- Environment: `redmine-platform-fresh-test` (disposable Docker stack, `http://localhost:3018`)
- Browser: Chromium (Playwright)
- User role: Team member with "Can approve leave" for their own team
- Date: 2026-12-10 (filed to production) / 2026-12-14 (retested, closed)

## Steps to reproduce

1. A team member holds "Can approve leave" for their own team.
2. Log in as that approver. New Leave Request, for himself: any leave type, any date. Create.

## Expected result

- Self-approval is blocked: an approver's own request stays Pending and goes to another approver of the team
  (or an admin / global approver).

## Actual result (before fix)

- The request was saved straight as Approved, with `approved_by_id` equal to the filer's own id — nobody else
  ever saw or decided it, and the filer's Workload capacity dropped immediately.
- Contradicted the Approve button's own refusal of self-approval (`can_be_approved_by?` correctly blocks
  actor == user even via a forced POST) — two code paths disagreed.
- Root cause (`Leave#settle_or_announce`): `can_approve_leave_for?(filer, user_id)` evaluated true simply
  because the approver is a member of the team he approves for.

## Fix

`redmineflux_platform`, `main`, commit `465a9c5` (2026-12-09), in `Leave#settle_or_announce`
(`app/models/redmineflux_platform/leave.rb`): only an administrator's own request is now approved on filing.
A team lead's own request waits, using the same self-approval refusal rule as the Approve button.
`TeamService.leave_approvers_for` already correctly routes an approver's own request to the administrators.

## Retest (2026-12-14, `redmine-platform-fresh-test`, localhost:3018)

Set `alice.qa`'s team membership to "Can approve leave" (previously false) via the Team edit dialog, then
confirmed live:

1. **Alice (approver, filing for herself) on a normal working day (2027-01-05)** — leave id 5 saved with
   `status=pending`, `approved_by_id` empty. Did NOT auto-approve. PASS.
2. **Another approver (admin) can approve it** — approved via the UI's Approve button + confirm dialog;
   DB confirms `status=approved`, `approved_by_id=1` (admin). PASS.
3. **Admin filing their own leave is still approved on the spot** — created a leave for Redmine Admin
   (2027-01-06, Planned Leave); DB confirms `status=approved`, `approved_by_id=1` immediately on creation,
   with no separate approval action. PASS.

**Verdict: CONFIRMED FIXED.** All 3 items from the production journal's own retest checklist PASS.

## Evidence

### Retest screenshot

![Retest result](../../screenshots/BUG-PLT-066/retest-2026-12-14-pass-pending-then-approved.png)

## Duplicate check

- Duplicate found: No
