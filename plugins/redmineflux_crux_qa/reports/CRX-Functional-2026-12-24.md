# Redmineflux Crux — Functional Testing Report — 2026-12-24

> One report per testing type, per day it was performed on this plugin — see CLAUDE.md §7.
> Covers production ticket **#133497** ("Crux: Shift Management Agent - shifts, rosters, attendance, leave and
> holidays from Ask Crux"), depends on #133496 (MCP Shift Management tools, already closed). See
> `testcases/CRUX_AGENT_SHIFT_MANAGEMENT.md` for the full suite and fixture details.

## Test Case Execution

| TC ID | Result |
|-------|--------|
| TC-CRX-1117 | Pass |
| TC-CRX-1118 | Pass |
| TC-CRX-1119 | Pass |
| TC-CRX-1120 | Pass |
| TC-CRX-1121 | Pass |
| TC-CRX-1122 | Pass |
| TC-CRX-1123 | Pass |
| TC-CRX-1124 | Pass (by design — see Notes) |
| TC-CRX-1125 | Pass |
| TC-CRX-1126 | Pass |
| TC-CRX-1127 | Pass |
| TC-CRX-1128 | Pass |
| TC-CRX-1129 | Pass |
| TC-CRX-1130 | Pass |

**Summary:** Total executed — 14 — Pass 14 / Fail 0 / Blocked 0 / Skipped 0

## Bugs / Defects Found

None this round.

## Notes / Findings

- The feature's code was initially absent from `master` and every known `feature/*` branch of
  `redmineflux-crux-core` and `redmineflux_crux` — re-reading production #133497's own journal
  (`include=journals`) surfaced the real branch, `development` (commits `60a2410`/CRC-140 and `afbc52e`/CRP-79).
  Both repos were pulled to `development` (now at `516052b`+ and `c3f90bb`+ respectively), `crux-core` rebuilt,
  `redmine` restarted, and the new agent's registration/definition confirmed live in the running image.
- Built dedicated fixtures: project `crux-shift-mgmt-agent-test`, 2 purpose-built global roles (Full Access / 15
  Shift Management permissions minus `manage_holidays` for Limited), 3 users across permission tiers, plus
  department/shift/assignments/leave-type/balances/holiday-schema/holiday data.
- All 7 acceptance criteria of #133497 were independently verified live via the real Ask Crux chat widget
  (Playwright), using **Auto routing** throughout (never a manually-picked agent) — admin/limited-role/non-member
  tiers all exercised. This closes the developer's own explicitly flagged live-QA gap: apply leave, approve
  leave, assign shift, and clock-in were all exercised live here (safe on this stack, since
  `ActionMailer::Base.perform_deliveries` is `false`, confirmed via `rails runner`).
- AC5 (plugin-not-installed fallback) was verified same day as a follow-up: temporarily moved the
  `redmineflux_shift_management` plugin folder out of the mounted volume, restarted Redmine, confirmed Crux's own
  clear "plugin isn't installed" message and the Workload Agent still correctly answering a leave question in
  the same chat session, then restored the plugin and restarted again, confirming it was back to normal.
- TC-CRX-1124 (admin refused to approve leave it had itself applied on someone's behalf) was investigated via the
  plugin's own source (`rf_leave_application.rb#decision_authority?`) and confirmed to be intentional
  segregation-of-duties design (rsm-107/SEC-020: "never the applicant, never whoever applied on the applicant's
  behalf"), not a defect — recorded as Pass (by design), not filed as a bug.
- No Playwright automation spec exists yet for this suite (`automation/tests/` is empty plugin-wide for
  `redmineflux_crux_qa` — a pre-existing, plugin-wide gap, not specific to this suite or session). All 14 TCs
  were executed via Claude + Playwright MCP driving the real browser, consistent with how every other Crux agent
  suite on this plugin has been tested to date, since these TCs exercise an LLM-routed natural-language chat
  interface rather than deterministic UI flows.
- Redmine Version: 6.0-bookworm
- Environment: Local — `C:\crux-redmine`, `http://localhost:3021`
- Test Date: 2026-12-24
- **Production sync:** created Test Case `#134332` ("CRUX_AGENT_SHIFT_MANAGEMENT...") in `ztflux`, added to
  suite 435 (`crux-agents`, matching the established one-testcase-per-agent convention already used by the other
  24 agent suites there), run `#765` ("Crux — Shift Management Agent (#133497) Execution Run", environment
  "Docker + Redmine 6 + Chrome + Default theme", assignee Sourabh Singh), status result recorded Passed, run
  closed.
