# Redmineflux Crux — Functional Testing Report — 2026-12-28

> One report per testing type, per day it was performed on this plugin — see CLAUDE.md §7.
> Covers production tickets **#133301** ("Ask Crux chat controls - stop a streaming answer and attach files
> (text, CSV, PDF, images) to a message") and **#134309** ("Crux: create a work package from the Work Packages
> page and delete an Ask Crux chat"). See `testcases/CRUX_PLATFORM_ASK_CRUX_CHAT_CORE.md` (TC-CRX-1131–1168)
> and `testcases/CRUX_PLATFORM_WORK_PACKAGES.md` (TC-CRX-1169–1178) for the full suites and fixture details.

## Test Case Execution

| TC ID | Result |
|-------|--------|
| TC-CRX-1131 | Pass |
| TC-CRX-1132 | Blocked (infra — no working AI provider key) |
| TC-CRX-1133 | Blocked (infra) |
| TC-CRX-1134 | Blocked (infra) |
| TC-CRX-1135 | Blocked (infra) |
| TC-CRX-1136 | Pass |
| TC-CRX-1137 | Pass |
| TC-CRX-1138 | Blocked (infra — content-in-answer half; chip-display half incidentally covered by 1137) |
| TC-CRX-1139 | Blocked (infra — content-in-answer half; chip-display half incidentally covered by 1140) |
| TC-CRX-1140 | Pass |
| TC-CRX-1141 | Blocked (infra) |
| TC-CRX-1142 | Blocked (infra) |
| TC-CRX-1143 | Pass |
| TC-CRX-1144 | Pass |
| TC-CRX-1145 | Pass |
| TC-CRX-1146 | Blocked (infra) |
| TC-CRX-1147 | Blocked (infra) |
| TC-CRX-1148 | Blocked (infra) |
| TC-CRX-1149 | Blocked (infra) |
| TC-CRX-1150 | Blocked (infra) |
| TC-CRX-1151 | Blocked (infra) |
| TC-CRX-1152 | Pass |
| TC-CRX-1153 | Blocked (infra) |
| TC-CRX-1154 | Blocked (infra) |
| TC-CRX-1155 | Blocked (infra) |
| TC-CRX-1156 | Blocked (infra) |
| TC-CRX-1157 | Blocked (infra) |
| TC-CRX-1158 | Blocked (infra) |
| TC-CRX-1159 | Blocked (infra) |
| TC-CRX-1160 | Pass |
| TC-CRX-1161 | Pass |
| TC-CRX-1162 | Pass |
| TC-CRX-1163 | Pass |
| TC-CRX-1164 | Pass |
| TC-CRX-1165 | Pass |
| TC-CRX-1166 | Pass |
| TC-CRX-1167 | Blocked (no file has ever been persisted on this instance — downstream of the same infra issue) |
| TC-CRX-1168 | Not re-run this pass |
| TC-CRX-1169 | Pass |
| TC-CRX-1170 | Pass |
| TC-CRX-1171 | Pass |
| TC-CRX-1172 | Pass |
| TC-CRX-1173 | Pass |
| TC-CRX-1174 | N/A (pipeline dropdown always pre-selected; "missing pipeline" cannot be produced via the UI) |
| TC-CRX-1175 | Pass |
| TC-CRX-1176 | Pass |
| TC-CRX-1177 | Pass |
| TC-CRX-1178 | Pass (spot check) |

**Summary:** Total executed — 48 — Pass 21 / Fail 0 / Blocked 26 / N/A 1

## Bugs / Defects Found

None this round.

## Notes / Findings

- **Code pulled and stack rebuilt before testing**, per the user's explicit commits: `redmineflux-crux-core`
  `7476bce` (1.16.0), `redmineflux-crux-plugin` `b7d4a02` (0.130.0), `redmineflux-mcp` (`crux_development`
  branch) `f042f62` (1.12.0). Applied via `docker compose restart redmine` (plugin is live-mounted) +
  `docker compose build crux-core mcp && docker compose up -d --force-recreate crux-core mcp` (both
  `build:`-based). All 5 containers confirmed healthy post-rebuild.
- **48 new test cases were written earlier the same day** directly from both tickets' acceptance criteria and
  the developer's own "how to test" journal notes (#133301's journal #655467), then executed in this pass.
- **Genuine infra blocker found and disclosed to the user mid-session:** no AI provider configured on this
  instance has a working key — both stored OpenRouter keys return "balance unavailable, not an OpenRouter
  key, or the check failed" via Check remaining credit, and Anthropic/OpenAI/Gemini have no key configured at
  all. Every chat send fails with "Crux couldn't sign in to OpenRouter." This blocks all 26 TCs marked Blocked
  above — confirmed as an infra gap, not a Crux defect, via `/crux/admin/keys`'s own Test connection on every
  provider. **Recommend supplying a working provider key so these can be re-run.**
- **Admin's local password was broken on the freshly-rebuilt stack** (`check_password?` → false for the
  documented `QA_CREDENTIALS.md` value) and was reset via `rails runner` directly — safe only because this is
  the team's own local non-production Docker instance, never done against production. The same fix was needed
  for `zeropermtest` later in the session.
- **TC-CRX-1160–1166 (Delete chat)** fully exercised the new delete flow end-to-end on a real chat with real
  cost ($0.04, 5 runs): confirmation-dialog wording, removal from the owner's own list, removal from a
  recipient's "Shared with you" list after the owner deletes, a non-owner recipient seeing **no delete option
  at all** (not merely a refused one), the chat's one pending confirm-card proposal genuinely cancelled, and
  its Run Ledger entries surviving with their real costs intact — all verified directly against `crux-core`'s
  `/data/db.json` rather than paging through ~82 pages of the Run Ledger UI.
- **TC-CRX-1169/1170 (permission gate) verified at two layers**: hidden in the UI for `zeropermtest` (confirmed
  via `rails runner` to hold no role anywhere granting `manage_crux_pipelines`), and refused server-side with a
  genuine HTTP 403 and a clear message when the UI was bypassed entirely via a direct authenticated `fetch()`
  POST — the gate is real, not cosmetic.
- **TC-CRX-1174** recorded as not-applicable-as-written rather than Blocked or Fail: the "missing pipeline"
  negative case cannot be produced through this UI, since the Pipeline dropdown always carries a pre-selected
  value. Coverage of pipeline selection itself is still exercised by TC-1171/1177.
- No Playwright automation spec exists yet for either suite (`automation/tests/` remains empty plugin-wide for
  `redmineflux_crux_qa` — a pre-existing, plugin-wide gap, not specific to this session). All TCs were executed
  via Claude + Playwright MCP driving the real browser, plus direct `crux-core` data-level queries for a few
  server-side verifications, consistent with how this plugin has been tested throughout.
- Redmine Version: 6.0-bookworm
- Environment: Local — `C:\crux-redmine`, `http://localhost:3021`
- Test Date: 2026-12-28
- **No production write made this session** — no bugs were found to report, and the AI-key blocker is an
  environment/credentials issue for the user to resolve, not a production defect to file.
