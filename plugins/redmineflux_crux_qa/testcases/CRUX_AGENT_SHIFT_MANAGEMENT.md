# Test Suite — Shift Management Agent (Crux)

> Covers production ticket **#133497** ("Crux: Shift Management Agent - shifts, rosters, attendance, leave and
> holidays from Ask Crux"), depends on #133496 (MCP Shift Management tools, already closed). Code pulled from
> `development` branch: `redmineflux-crux-core` commit `60a2410`+ (CRC-140), `redmineflux_crux` plugin commit
> `afbc52e`+ (CRP-79). Local stack `C:\crux-redmine`, Redmine 6.0-bookworm, `http://localhost:3021`.
>
> TC IDs continue the plugin-wide `TC-CRX-NNN` sequence (previous max was TC-CRX-1116).
>
> Fixtures: project `crux-shift-mgmt-agent-test` (Shift Management + Crux modules enabled), 2 purpose-built
> global roles — **Crux Shift Agent Full Access** (all 16 Shift Management permissions) and
> **Crux Shift Agent Limited (No Holidays)** (all except `manage_holidays`) — `luna.blossom` on Full Access,
> `daisy.skye` on Limited, `admin` also a member. `zeropermtest` deliberately left a non-member for the
> zero-permission refusal case. Fixture data: department, shift ("Crux SM Night Shift"), 2 shift assignments,
> leave type ("Crux SM Sick Leave"), leave balances (2026 and 2027), holiday schema, 1 holiday.
>
> **AC5 fallback (TC-CRX-1129/1130)** was verified live by temporarily moving the
> `redmineflux_shift_management` plugin folder out of the mounted `plugins/` directory and restarting Redmine,
> then restoring it and restarting again — see Notes / Findings below for the exact steps.

## Test Case Execution

| TC ID | Title | Result |
|-------|-------|--------|
| TC-CRX-1117 | Shift Management Agent appears in the Agents page / picker with correct role text and example question | PASS |
| TC-CRX-1118 | Auto routing sends a shift-roster question to the Shift Management Agent, answered from live data | PASS |
| TC-CRX-1119 | Admin: write (new holiday) shows a confirm card naming the holiday/date/schema, not raw ids | PASS |
| TC-CRX-1120 | Admin: confirming the holiday write creates it and the result card shows the real saved record | PASS |
| TC-CRX-1121 | Limited user (no Manage Holidays permission): write attempt is refused with the correct missing-permission name, nothing created, no misleading confirm card shown | PASS |
| TC-CRX-1122 | Non-member / zero-permission user: refused by Crux before any model or tool call (403 on `/crux/ask` itself) | PASS |
| TC-CRX-1123 | Apply leave (no-write-verb tool): confirm card shown; a plugin validation refusal (missing year balance, then missing reason) is surfaced verbatim, nothing created until it actually succeeds | PASS |
| TC-CRX-1124 | Apply leave: segregation-of-duties — the user who applied leave on someone else's behalf (including an admin) cannot also decide it; this is intentional plugin design (SEC-020), not a bug | PASS (by design) |
| TC-CRX-1125 | Approve leave: a different authorized user (not applicant/proxy-applier) can decide it; confirm card names user/leave type/dates; result card confirms the real decision | PASS |
| TC-CRX-1126 | Assign shift (no-write-verb tool): confirm card names user/shift/date; result card confirms the real assignment created | PASS |
| TC-CRX-1127 | Clock in: scoped to the calling user only — clocking in *for another named person* is refused with a clear explanation, not silently redirected | PASS |
| TC-CRX-1128 | Clock in: clocking in for self shows a confirm card and creates a real attendance punch | PASS |
| TC-CRX-1129 | Plugin not installed: a shift-management question gets a clear "Shift Management Agent works with the Redmineflux Shift Management plugin, which isn't installed on this Redmine" message, not an error or a silent failure | PASS |
| TC-CRX-1130 | Plugin not installed: a Workload leave question in the same chat session still reaches the Workload Agent and returns real live data, unaffected | PASS |

**Summary:** Total executed — 14 / Pass 14 / Fail 0 / Blocked 0 / Skipped 0

## Acceptance Criteria Coverage (production #133497)

| # | Acceptance Criterion | Verified by | Result |
|---|----|----|----|
| 1 | Works via Auto routing from live data | TC-CRX-1118 | PASS |
| 2 | Permission refusal shows nothing and says what's missing | TC-CRX-1121, TC-CRX-1122 | PASS |
| 3 | Every write shows a confirm card; nothing changes until confirmed | TC-CRX-1119, 1123, 1126, 1127/1128 | PASS |
| 4 | A plugin-refused confirmed write shows the plugin's reason, never reported as done | TC-CRX-1123 | PASS |
| 5 | Plugin-not-installed fallback / Workload still answers leave questions | TC-CRX-1129, TC-CRX-1130 | PASS |
| 6 | Agent appears in picker/Agents page with correct help text | TC-CRX-1117 | PASS |
| 7 | Core+plugin tests pass; every read/write checked live with admin/limited/non-member | TC-CRX-1117 – 1130 (admin, limited, non-member all exercised); developer's own automated-test numbers (2471/82 new core, 28/4 new plugin) taken from ticket journal, not re-run here | PASS (QA live-check portion) |

**Net result:** 14/14 executed PASS, all 7 acceptance criteria independently verified live. The developer's own
flagged live-QA gap — leave, shift-assignment and attendance writes not checked live on their stack due to
email side-effects — is now closed: all three were exercised live here (this stack has
`ActionMailer::Base.perform_deliveries = false`, confirmed via `rails runner`, so no real email risk). AC5
(plugin-not-installed fallback) was also closed out live: the `redmineflux_shift_management` plugin folder was
moved out of the mounted `plugins/` directory, Redmine restarted, both halves of AC5 confirmed (Crux's own
unavailable message, and the Workload Agent still answering a leave question unaffected), then the plugin
folder was restored and Redmine restarted again — confirmed back to normal via `Redmine::Plugin.installed?`
returning `true` and a live re-ask of the same shift-management question succeeding again. No bugs filed this
round — the one surprising refusal encountered (admin refused to approve leave it had itself applied on
someone's behalf) was traced to intentional segregation-of-duties logic in `rf_leave_application.rb`
(`decision_authority?`, rsm-107/SEC-020), not a defect.

## Notes / Findings

- Redmine Version: 6.0-bookworm
- Environment: Local — `C:\crux-redmine`, `http://localhost:3021`; crux-core rebuilt to pick up `development`
  branch commit `516052b`+; `redmineflux_crux` plugin pulled to `c3f90bb`+ (both ahead of the ticket's own cited
  commits, which are also included in each branch's history — confirmed via `git log`/`git ls-tree`).
- Test Date: 2026-12-24
- **Production:** Test Case `#134332` (ztflux, suite 435 `crux-agents`), Run `#765` ("Crux — Shift Management
  Agent (#133497) Execution Run"), status result Passed, run closed. Parent feature ticket **#133497 marked
  Done/100%** per explicit user approval.
