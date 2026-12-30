# Redmineflux Helpdesk — Functional Testing Report — 2026-12-30

Executed with Playwright MCP (live browser, plus mail and API checks) at the user's request, not with `npx playwright test`. These cases still need specs before they count as automated results.

## Test Case Execution

| TC ID | Result | Note |
|-------|--------|------|
| TC-HLP-549 | Pass | Collaborator without manage permission: no Add / Hand over; direct requests 403 |
| TC-HLP-550 | Pass | Locked user dropped, "Account locked" on the Ownership tab (lock only; removal from project not tried) |
| TC-HLP-551 | Pass | Only the new text reached the customer; ticket not reopened, SLA not restarted |
| TC-HLP-565 | Pass | Email and API tickets auto-assigned; one mail to the assignee |
| TC-HLP-577 | Pass | Customer reply and API close checked today (422 with reason); edit, bulk edit and reassign on 2026-12-29 / today |
| TC-HLP-580, 582, 586 | Pass (3) | |
| TC-HLP-591 | Pass | Customer's mail answer is in the Helpdesk Conversation tab; yesterday's spec looked too early or in the wrong place |
| TC-HLP-594 | Pass | A hidden custom field cannot even be saved in a customer template; no internal note or hidden value in mail or portal |
| TC-HLP-597 | Pass | Auto-close and SLA mails carry the ticket number; the reply reopened the same ticket |
| TC-HLP-598 | Pass | Reset to default and Reject stay readable on hover |
| TC-HLP-603, 605 | Pass (2) | |
| TC-HLP-607 | Pass | Backfill function run inside a rolled-back transaction, not a real upgrade; API-created tickets become agent/portal |
| TC-HLP-608–614 | Pass (7) | |
| TC-HLP-615 | Pass | Scarlet theme |
| TC-HLP-616–619 | Pass (4) | |

**Summary (27 cases run today):** Pass 27.

**Cumulative for TC-HLP-540–619 and the UI suite:** see the traceability matrix. Only failure: TC-HLP-562 (BUG-HLP-082).

## Bugs / Defects Found

| Bug ID | Title | Severity | Status | Production Redmine Issue ID |
|--------|-------|----------|--------|------------------------------|
| BUG-HLP-083 | Customer's ticket description is silently dropped by the Helpdesk API | Medium | Open | not reported |

## Notes / Findings

- Redmine Version: 7.0 (local Docker, http://localhost:3019)
- Environment: `helpdesk-qa-r7`; redmineflux_helpdesk `development` @ d2835847; default theme, Scarlet for TC-HLP-615
- Test Date: 2026-12-30
- Incidents on the test side: a `.json` request from the browser without an API key opened a sign-in dialog and stalled the run for 30 minutes; later the Redmine container hung with a stuck `rails runner` and had to be restarted.

## Routing rules (#134040) — added later the same day

Executed with `npx playwright test` (`HELPDESK_ROUTING_RULES.spec.ts`) on `development` @ e31b2c70 after running the plugin migration.

| TC ID | Result |
|-------|--------|
| TC-HLP-623–642 | Pass (20) |
| TC-HLP-643 | Pass (managers got one email after 30 minutes, no second one) |

**Summary:** 21 executed — 21 Pass, 0 Fail. No new bug.

- First run: several failures were test errors (30 s default timeout; API requests carrying a browser session cookie; wrong expectation for a manager of another project and for the customer's redirect). Fixed in the spec.
- TC-HLP-626, first full run: one of the two team members got no email. The mail server logged `lost connection after CONNECT` from the Redmine container at that moment. It passed on the rerun; watch for it on a real mail server.

**Regression:** `HELPDESK_AUTO_ASSIGNMENT.spec.ts` on e31b2c70 — 8/8 Pass (TC-HLP-563, 564, 566–571; TC-HLP-565 has no spec).
