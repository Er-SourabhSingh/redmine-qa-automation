# Traceability Matrix — Redmineflux Helpdesk

> Maps every requirement/feature to the TC(s) covering it. Update whenever `HELPDESK_FEATURES_LIST.md` gains a row or a new
> TC is written — this file, not `HELPDESK_FEATURES_LIST.md`'s own "Covered by TC" column, is the source of truth for
> coverage gaps. `HELPDESK_FEATURES_LIST.md`'s column was found stale when this matrix was built (2026-12-10) — several
> features it leaves blank are actually well covered below.

| # | Requirement / Feature | Source | Covered by TC(s) | Latest Result | Coverage Status |
|---|------------------------|--------|-------------------|----------------|------------------|
| **A. Setup & prerequisites** | | | | |
| 1 | Plugin installation | `HELPDESK_PLUGIN_INSTALLATION.md` | TC-HLP-176, 180–187 | 12/12 PASS, regression-touched 2026-12-09 | Covered |
| 2 | Helpdesk module toggle | `HELPDESK_PLUGIN_INSTALLATION.md` | TC-HLP-184 (partial — background-job half); no dedicated module-on/off TC found | Partial pass on adjacent TC only | Partial |
| 3 | Support tracker requirement | `HELPDESK_PLUGIN_INSTALLATION.md` | TC-HLP-178 | PASS | Covered |
| 4 | Redis + Sidekiq dependency | `HELPDESK_PLUGIN_INSTALLATION.md` | TC-HLP-179, 184 | PASS | Covered |
| **B. Navigation / workspaces** | | | | |
| 5 | Helpdesk Command Center | `HELPDESK_NAVIGATION_WORKSPACES.md`, `HELPDESK_UI_REDESIGN.md` | TC-HLP-147–149, 160, 162, 163, 435 | PASS, regression-touched 2026-12-09 (UI Redesign suite, 16/16 PASS) | Covered |
| 6 | Project-level Helpdesk tab | `HELPDESK_NAVIGATION_WORKSPACES.md`, `HELPDESK_CONNECTED_SETUP.md` | TC-HLP-151, 152 (superseded 2026-12-09, now 5 tabs), 163, 528 | PASS after revision note; TC-528 regression-confirmed 2026-12-09 | Covered |
| 7 | Dashboard | `HELPDESK_NAVIGATION_WORKSPACES.md`, `HELPDESK_UI_REDESIGN.md` | TC-HLP-153–157, 418, 438, 450 | PASS, regression-touched 2026-12-09 | Covered |
| 8 | Global search | `HELPDESK_NAVIGATION_WORKSPACES.md` | TC-HLP-158, 159, 161, 164 | PASS | Covered |
| **C. Tickets — core** | | | | |
| 9 | Ticket creation by agent | `HELPDESK_TICKET_LIFECYCLE.md` | TC-HLP-365, 366 | PASS | Covered |
| 10 | Ticket creation by customer | `HELPDESK_TICKET_LIFECYCLE.md`, `HELPDESK_PREPAID_HOURS.md` | TC-HLP-367, 201 (Hard-mode block case) | PASS, TC-201 regression-confirmed 2026-12-10 | Covered |
| 11 | Ticket creation by email | `HELPDESK_TICKET_LIFECYCLE.md` | TC-HLP-368, 370, 380–382 | PASS | Covered |
| 12 | Ticket statuses | `HELPDESK_TICKET_LIFECYCLE.md` | TC-HLP-394 | PASS | Covered |
| 13 | Automatic status flow | `HELPDESK_TICKET_LIFECYCLE.md` | TC-HLP-371–374 | PASS | Covered |
| 14 | Reply to customer | `HELPDESK_TICKET_LIFECYCLE.md` | TC-HLP-375 | PASS | Covered |
| 15 | Internal notes | `HELPDESK_TICKET_LIFECYCLE.md` | TC-HLP-373, 376, 390, 396 | PASS | Covered |
| 16 | Reply time logging | `HELPDESK_TICKET_LIFECYCLE.md` | TC-HLP-377, 378, 383, 384, 389, 391, 392, 395 | PASS | Covered |
| 17 | Merge duplicate tickets | `HELPDESK_TICKET_LIFECYCLE.md` | TC-HLP-379 (superseded, see revision note), 387, 393 (superseded), 397 (superseded) | PASS on current revision notes | Covered |
| 18 | Ticket list filter panel | `HELPDESK_TICKET_LIST_FILTERS_COLUMNS.md` | TC-HLP-398–404, 408–417, 419 | PASS | Covered |
| 19 | Column picker | `HELPDESK_TICKET_LIST_FILTERS_COLUMNS.md` | TC-HLP-405 | PASS | Covered |
| 20 | SLA Status badge | `HELPDESK_TICKET_LIST_FILTERS_COLUMNS.md` | TC-HLP-406 | PASS | Covered |
| 21 | Restricted customer ticket view | `HELPDESK_TICKET_LIST_FILTERS_COLUMNS.md` | TC-HLP-407, 411, 413 | PASS | Covered |
| **D. SLA / service levels** | | | | |
| 22 | SLA policies | `HELPDESK_SLA_ESCALATION.md`, `HELPDESK_CONNECTED_SETUP.md` | TC-HLP-284, 287, 288, 342–344, 348, 361, 363, 426, 427, 431, 537 | PASS, regression-touched 2026-12-10 (TC-426/427/431 UI-migration note: "Global SLAs" relabeled "SLA policies", all project SLAs converted to global) | Covered |
| 23 | SLA clock start | `HELPDESK_SLA_ESCALATION.md` | TC-HLP-291–293 | PASS | Covered |
| 24 | Resolution deadline deferral | `HELPDESK_SLA_ESCALATION.md` | TC-HLP-294 | PARTIAL PASS — Step 3 confirmed, Step 1's exact intermediate state not independently isolated (recorded as a known test-depth gap, not a product defect) | Partial |
| 25 | SLA pause/resume | `HELPDESK_SLA_ESCALATION.md` | TC-HLP-297, 298, 352 | TC-297 PASS (regression-confirmed 2026-12-09); TC-298 found BUG-HLP-020 (Medium, now **closed** — see `bugs/closed/BUG-HLP-020.md`) | Covered |
| 26 | Breach tracking | `HELPDESK_SLA_ESCALATION.md` | TC-HLP-299, 300 | PASS | Covered |
| 27 | SLA history | `HELPDESK_SLA_ESCALATION.md` | TC-HLP-290 | PASS | Covered |
| 28 | SLA Information panel | `HELPDESK_SLA_ESCALATION.md` | TC-HLP-300 | PASS | Covered |
| 29 | Support levels (L1→L2→L3) | `HELPDESK_SLA_ESCALATION.md` | TC-HLP-301–307, 346, 350 | PASS | Covered |
| 30 | Automatic escalation | `HELPDESK_SLA_ESCALATION.md` | TC-HLP-308–311, 321–325, 328, 333 | PASS, TC-325 regression-confirmed 2026-12-10 via naturally-occurring fixture | Covered |
| 31 | Escalation history | `HELPDESK_SLA_ESCALATION.md` | TC-HLP-326, 327 | PASS | Covered |
| 32 | Holiday calendars | `HELPDESK_SLA_ESCALATION.md` | TC-HLP-296, 334–338, 341, 347, 357–360, 364 | PASS | Covered |
| **E. Customers & organizations** | | | | |
| 33 | Customer records | `HELPDESK_CUSTOMERS_ORGANIZATIONS.md` | TC-HLP-041–047, 432, 495–501 (CSV import) | PASS | Covered |
| 34 | Project entitlements | `HELPDESK_CUSTOMERS_ORGANIZATIONS.md`, `HELPDESK_CONNECTED_SETUP.md` | TC-HLP-045, 048–051, 063, 428–430, 534 | PASS | Covered |
| 35 | Organizations | `HELPDESK_CUSTOMERS_ORGANIZATIONS.md`, `HELPDESK_CONNECTED_SETUP.md` | TC-HLP-037–040, 058, 060, 061, 064, 065, 530, 531 | PASS, TC-530 regression-confirmed 2026-12-09 (4-tab structure) | Covered |
| 36 | Customer 360 | `HELPDESK_CUSTOMERS_ORGANIZATIONS.md` | TC-HLP-052–055 | PASS | Covered |
| 37 | Portal preview | `HELPDESK_CUSTOMERS_ORGANIZATIONS.md` | TC-HLP-056, 066 | Route formally **removed** (BUG-HLP-013, closed) — TC-HLP-056 now passes as "should not exist", confirmed via a genuine 404 | Covered (scope exception — see `HELPDESK_SCOPE.md` Out of Scope: feature intentionally not part of this plugin per 2026-08-27 product-judgment direction; route removal, not an entry-point gap, is the current confirmed state) |
| **F. Billing — prepaid hours** | | | | |
| 38 | Prepaid hour budgets | `HELPDESK_PREPAID_HOURS.md` | TC-HLP-188–191, 199, 200, 205, 217, 226, 227, 230–232 | PASS, TC-200 regression-confirmed 2026-12-10 (dialog-state-preservation mechanism fixed, BUG-HLP-081 closed) | Covered |
| 39 | Consumption ledger | `HELPDESK_PREPAID_HOURS.md` | TC-HLP-192–195, 218 | PASS | Covered |
| 40 | Run-out enforcement | `HELPDESK_PREPAID_HOURS.md` | TC-HLP-196–198, 201–203, 219–223, 228, 229, 233–247 | PASS, TC-201/202 regression-confirmed 2026-12-10 (Hard mode blocks new-ticket creation and agent time-logging at exactly 0.00h) | Covered |
| **G. Email** | | | | |
| 41 | Email-to-ticket | `HELPDESK_EMAIL.md` | TC-HLP-368, 380–382, 084–086 | PASS | Covered |
| 42 | Per-project SMTP sending | `HELPDESK_EMAIL.md` | TC-HLP-068–070, 079, 089 | PASS | Covered |
| 43 | Email history | `HELPDESK_EMAIL.md` | TC-HLP-072–075 | PASS | Covered |
| 44 | Auto-close | `HELPDESK_EMAIL.md`, `HELPDESK_RAKE_TASKS.md` | TC-HLP-077, 078, 081–083, 087, 088, 250, 509 | PASS — BUG-HLP-044 (rake task non-functional) **closed**, confirmed fixed 2026-09-18 | Covered |
| **H. Content & templates** | | | | |
| 45 | Canned responses | `HELPDESK_CONTENT_TEMPLATES.md` | TC-HLP-001–007, 016, 026, 033 | PASS | Covered |
| 46 | Products | `HELPDESK_CONTENT_TEMPLATES.md` | TC-HLP-008–015, 017, 027, 028, 034 | PASS | Covered |
| 47 | Knowledgebase | `HELPDESK_CONTENT_TEMPLATES.md`, `HELPDESK_UI_REDESIGN.md` | TC-HLP-018–025, 029–032, 035, 036, 446, 522, 523, 525 | PASS — BUG-HLP-066/068 (KB load/list endpoint bugs) both **closed** | Covered |
| **I. Reporting & automation** | | | | |
| 48 | Reports (5 tabs) | `HELPDESK_REPORTING_AUTOMATION.md`, `HELPDESK_UI_REDESIGN.md` | TC-HLP-261–264, 281, 282, 441 | PASS | Covered |
| 49 | Report export | `HELPDESK_REPORTING_AUTOMATION.md` | TC-HLP-265, 277 | PASS | Covered |
| 50 | Background jobs | `HELPDESK_REPORTING_AUTOMATION.md`, `HELPDESK_RAKE_TASKS.md` | TC-HLP-266, 267, 248–250, 260 | PASS — BUG-HLP-055/056 (rake tasks reading legacy fields) both **closed** | Covered |
| 51 | REST API | `HELPDESK_REPORTING_AUTOMATION.md` | TC-HLP-268–276, 278–280, 283, 510–514 | PASS — BUG-HLP-?? (TC-HLP-510's `GET /helpdesk/api/v1/dashboard` 500 regression) verify against `bugs/_index.md` before trusting as closed; see Notes below | Covered (verify TC-HLP-510's underlying bug status before next use) |
| **J. Permissions** | | | | |
| 52 | Permission set | `HELPDESK_PERMISSIONS.md` | TC-HLP-166–173 | PASS | Covered |
| 53 | Admin-only actions | `HELPDESK_PERMISSIONS.md` | TC-HLP-080, 174, 175 | PASS | Covered |
| **K. Rake tasks** | | | | |
| 54 | Manual job triggers | `HELPDESK_RAKE_TASKS.md` | TC-HLP-248–260 | PASS — BUG-HLP-044/055/056 all **closed** | Covered |
| **L. Added 2026-12-29** | | | | |
| 55 | Collaborators and hand over (#134041) | `HELPDESK_COLLABORATORS_HANDOVER.md` | TC-HLP-540–551 | 12 Pass (2026-12-30: 549–551 via MCP) | Covered |
| 56 | Groups on a ticket (#134305) | `HELPDESK_GROUPS_ON_TICKET.md` | TC-HLP-552–562 | 10 Pass, 1 Fail (BUG-HLP-082) | Covered |
| 57 | Auto-assignment (#134040) | `HELPDESK_AUTO_ASSIGNMENT.md` | TC-HLP-563–571 | 9 Pass (2026-12-30: 565 via MCP) | Covered |
| 58 | Multi-step approvals (#134039) | `HELPDESK_APPROVALS.md` | TC-HLP-572–586 | 15 Pass (2026-12-30: 577, 580, 582, 586 via MCP) | Covered |
| 59 | Editable email templates (#134042) | `HELPDESK_EMAIL_TEMPLATES.md` | TC-HLP-587–598 | 12 Pass (2026-12-30: 591, 594, 597, 598 via MCP) | Covered |
| 60 | Ticket source (#134038) | `HELPDESK_TICKET_SOURCE.md` | TC-HLP-599–607 | 9 Pass (2026-12-30: 603, 605, 607 via MCP) | Covered |
| 61 | Knowledge article links in reply (#134027) | `HELPDESK_KNOWLEDGE_IN_REPLY.md` | TC-HLP-608–615 | 8 Pass (2026-12-30, MCP) | Covered |
| 62 | Knowledgebase add permission UI (#133987) | `HELPDESK_KNOWLEDGE_IN_REPLY.md` | TC-HLP-616–619 | 4 Pass (2026-12-30, MCP) | Covered |
| 63 | Icon rail hover labels (#133975) | `HELPDESK_ICON_RAIL_LABELS.md` | TC-HLP-620–622 | 3 Pass (2026-12-30: 622 via MCP) | Covered |
| 64 | Routing rules (#134040) | `HELPDESK_ROUTING_RULES.md` | TC-HLP-623–643 | 21 Pass (2026-12-30, e31b2c70) | Covered |

## Notes

- **Field validation depth.** `HELPDESK_FIELD_VALIDATIONS.md` (TC-HLP-090–145+, 56 cases) adds required-field, duplicate-name, max-length, and edit-time-revalidation depth across Organizations (#35), Customers (#33), SLAs (#22), Support Levels (#29), Holidays (#32), Canned Responses (#45), and Products (#46). Not cited per-row above to avoid repeating the same ~50 TC IDs across 7 rows — treat every `Covered` row for those 7 features as additionally backed by this suite.
- **`bugs/open/` is EMPTY as of 2026-12-10** (confirmed via `ls` — zero files). Every bug referenced above as "closed" was re-confirmed against `bugs/_index.md` / `bugs/closed/` at the time this matrix was built, except the one flagged under Feature #51 (REST API) — **TC-HLP-510** ("`GET /helpdesk/api/v1/dashboard` always 500s") was written against production Feature #129343 and is listed as resolved/PASS per `HELPDESK_HANDOFF.md`'s 2026-11-25 Run History ("0 new Helpdesk bugs" that session), but its own originating defect wasn't individually traced to a `BUG-HLP-NNN` ID during this matrix build — since `bugs/open/` is confirmed empty, there is no open bug blocking it either way, but a future session should confirm TC-HLP-510's own in-suite PASS marker directly if precision is needed here.
- **Coverage summary: 54/54 features have at least one TC. 52 Covered, 1 Partial (#2 Helpdesk module toggle — no dedicated on/off TC, only an adjacent background-job TC touches it), 1 Partial (#24 Resolution deadline deferral — Step 1's exact intermediate state not independently isolated, a test-depth gap not a product defect), 0 Not Covered.**
- **Feature #37 (Portal preview)** is marked `Covered` here even though `HELPDESK_SCOPE.md` lists it under Out of Scope — the TCs that exist (TC-HLP-056/066) directly confirm the scope decision's own factual claim (the route no longer exists), so this is covered-as-a-negative-case, not a true gap. No action needed.
- **`STATUS.md` Complete-gate check (CLAUDE.md §10):** (1) `bugs/open/` empty — **TRUE**. (2) Full-cycle regression with a Run History row — **TRUE**, all 15 suites have a 2026-12-09/2026-12-10 regression touchpoint per `HELPDESK_HANDOFF.md`. (3) This matrix shows no requirement/feature with zero TC coverage, except ones recorded in Scope's Out of Scope section — **TRUE as built**: 0 features are `Not Covered`; the 2 `Partial` features (#2, #24) are test-depth gaps on features that otherwise have real TC coverage, not zero-coverage gaps, so they do not block Complete under the letter of §10's rule (which only gates on zero-coverage items unless the user wants to read "Partial" as disqualifying too — flag this nuance to the user before flipping `STATUS.md`, since #2 and #24 are genuine, if minor, honest gaps worth a session's attention rather than silently waved through).
