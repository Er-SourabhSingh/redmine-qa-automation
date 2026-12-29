# Redmineflux Helpdesk — Functional Testing Report — 2026-12-29

## Test Case Execution

| TC ID | Result |
|-------|--------|
| TC-HLP-540–548 | Pass (9) |
| TC-HLP-549 | Blocked — needs a role that can collaborate but not manage |
| TC-HLP-550, 551 | Not run |
| TC-HLP-552–561 | Pass (10) |
| TC-HLP-562 | **Fail** — BUG-HLP-082 (customer-side checks passed) |
| TC-HLP-563, 564, 566–571 | Pass (8) |
| TC-HLP-565 | Not run |
| TC-HLP-572–576, 578, 579, 581, 583–585 | Pass (11) |
| TC-HLP-577 | Partial — reassign, edit and bulk edit checked; customer reply and API not checked |
| TC-HLP-580, 582, 586 | Not run |
| TC-HLP-587–590, 592, 593, 595, 596 | Pass (8) |
| TC-HLP-591 | Under triage — customised email arrived; the customer's e-mail answer did not appear on the ticket within 6 minutes |
| TC-HLP-594 | Under triage — spec failed while creating the custom field, before the check |
| TC-HLP-597 | Not run |
| TC-HLP-599–602, 604, 606 | Pass (6) |
| TC-HLP-603, 605, 607 | Not run |
| TC-HLP-608–619 | Not run |

**Summary (76 functional cases):** Pass 52, Fail 1, Blocked 1, Partial 1, Under triage 2, Not run 19.

Results come from `npx playwright test --project=chromium-r7`. Some cases passed only on a rerun after a fix in the spec or in the QA fixture.

## Bugs / Defects Found

| Bug ID | Title | Severity | Status | Production Redmine Issue ID |
|--------|-------|----------|--------|------------------------------|
| BUG-HLP-082 | Hand over offers and accepts users who have no Helpdesk permission | Medium | Open | not reported |

## Notes / Findings

- Redmine Version: 7.0 (local Docker, http://localhost:3019)
- Environment: compose project `helpdesk-qa-r7` with local mail server; redmineflux_helpdesk `development` @ d2835847, default theme
- Test Date: 2026-12-29
- Test-side causes fixed (not app bugs): Agent role had "Edit issues" enabled for no tracker and no Support workflow; search URLs; Redmine 7 typed confirmation when removing a group member; refusals answered by redirect instead of 403.
- Observations, no bug filed: the Source column is not shown by default in the Helpdesk ticket list; the collaborator's reply box opens on Internal Note.
- #134039 QA observation "Awaiting approval is not offered" was not reproduced after a fresh schema link (TC-HLP-579).
