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
| TC-CRX-1132 | Pass |
| TC-CRX-1133 | Pass |
| TC-CRX-1134 | Pass |
| TC-CRX-1135 | Pass |
| TC-CRX-1136 | Pass |
| TC-CRX-1137 | Pass |
| TC-CRX-1138 | Pass |
| TC-CRX-1139 | Pass |
| TC-CRX-1140 | Pass |
| TC-CRX-1141 | Pass |
| TC-CRX-1142 | Pass |
| TC-CRX-1143 | Pass |
| TC-CRX-1144 | Pass |
| TC-CRX-1145 | Pass |
| TC-CRX-1146 | Pass |
| TC-CRX-1147 | Pass |
| TC-CRX-1148 | Pass |
| TC-CRX-1149 | Pass |
| TC-CRX-1150 | Pass |
| TC-CRX-1151 | Pass |
| TC-CRX-1152 | Pass |
| TC-CRX-1153 | Pass |
| TC-CRX-1154 | Pass |
| TC-CRX-1155 | Pass |
| TC-CRX-1156 | Pass (incidental new finding — see BUG-CRX-228 below) |
| TC-CRX-1157 | Pass |
| TC-CRX-1158 | Pass |
| TC-CRX-1159 | Pass |
| TC-CRX-1160 | Pass |
| TC-CRX-1161 | Pass |
| TC-CRX-1162 | Pass |
| TC-CRX-1163 | Pass |
| TC-CRX-1164 | Pass |
| TC-CRX-1165 | Pass |
| TC-CRX-1166 | Pass |
| TC-CRX-1167 | Pass |
| TC-CRX-1168 | Pass |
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

**Summary:** Total executed — 48 — Pass 47 / Fail 0 / Blocked 0 / N/A 1

## Bugs / Defects Found

| Bug ID | Title | Severity | Status | Production Redmine Issue ID |
|--------|-------|----------|--------|------------------------------|
| BUG-CRX-228 | Attached images 404 ("This image could not be shown.") when viewed by a user the chat was shared with | Medium | Open | — |

## Notes / Findings

- **Code pulled and stack rebuilt before testing**, per the user's explicit commits: `redmineflux-crux-core`
  `7476bce` (1.16.0), `redmineflux-crux-plugin` `b7d4a02` (0.130.0), `redmineflux-mcp` (`crux_development`
  branch) `f042f62` (1.12.0). Applied via `docker compose restart redmine` (plugin is live-mounted) +
  `docker compose build crux-core mcp && docker compose up -d --force-recreate crux-core mcp` (both
  `build:`-based). All 5 containers confirmed healthy post-rebuild.
- **48 new test cases were written earlier the same day** directly from both tickets' acceptance criteria and
  the developer's own "how to test" journal notes (#133301's journal #655467), then executed in this pass.
- **Genuine infra blocker found and disclosed to the user mid-session, then resolved the same day:** the first
  pass found no AI provider configured on this instance had a working key — both stored OpenRouter keys
  returned "balance unavailable" and Anthropic/OpenAI/Gemini had none configured at all, blocking every TC
  needing a real LLM round-trip. The user supplied a fresh OpenRouter key later the same day; it was verified
  genuinely live (direct `/api/v1/key` provider check — `$5 limit, $0 spent, expires 2027-01-27` — plus Crux's
  own "Test connection" → `ok · 1372ms`) before use, added as the new default key, and all 25 previously-blocked
  TCs were then executed live and passed. "Supports images" was also turned on for the OpenRouter provider
  (previously off) to unblock the image-content TCs (1153–1156).
- **Admin's local password was broken on the freshly-rebuilt stack** (`check_password?` → false for the
  documented `QA_CREDENTIALS.md` value) and was reset via `rails runner` directly — safe only because this is
  the team's own local non-production Docker instance, never done against production. The same fix was needed
  for `zeropermtest` later in the session.
- **TC-CRX-1132–1135 (Stop button)** verified both via the UI (message resolves to "Stopped." promptly,
  composer re-enables immediately) and directly against `crux-core`'s `/data/db.json`: the stopped run's record
  shows `"outcome": "stopped"` with real partial `tokens_in`/`tokens_out`/`cost_usd`, and exactly one tool call
  (the one already in flight) completed with no further step started.
- **TC-CRX-1139/1150 (PDF content actually used)** — attached a fixture PDF containing a planted "secret code"
  string and asked for it back; got the exact correct answer, confirming the file's text is genuinely extracted
  and fed to the model, not just displayed as a chip.
- **TC-CRX-1141/1142 (drag-and-drop / clipboard paste)** — Playwright MCP has no dedicated tool for either
  native interaction, so both were faithfully simulated via `browser_evaluate` (a synthetic `DataTransfer`/
  `File` dispatched through real `drop` events; a synthetic `ClipboardEvent('paste', ...)`) — confirmed to
  genuinely trigger the app's real attach-handling code, not a UI-only mock, via the real resulting chip UI.
- **TC-CRX-1147–1149 (CSV → tickets)** — a single confirm card correctly proposed one ticket per mappable row,
  listed unmappable rows with specific reasons (verified correct against this instance's real `IssuePriority`
  enumeration — only low/medium/high/immediate exist here, confirmed via Rails console), capped a 55-row file
  at 50 with a clear message, and Cancel left zero issues actually created (confirmed via Rails console query).
- **TC-CRX-1153–1156 (image content)** — with Supports-images on, a test-pattern image's content was correctly
  described by the model; a 2400×1800 source image was confirmed resized client-side to exactly 1,568 × 1,176
  px before upload; a 2-image message's preview dialog correctly showed "1 of 2"/"2 of 2" navigation; no
  download action exists in the preview for either the owner or a shared viewer.
- **TC-CRX-1156 incidental finding — BUG-CRX-228**: sharing a chat containing images with a second user, then
  opening the same image preview as her, 404s on `/crux/ask/attachment_image` ("This image could not be
  shown."), while the owner loads the same image with zero console errors. Every other shared-chat content type
  (text, PDF/CSV chip content, answer text) already works correctly for a shared viewer — this is isolated to
  image preview specifically. Filed; not yet reported to production.
- **TC-CRX-1159 (agent persona on switch)** — explicitly picked two different agents in the same chat and asked
  each an identical "who are you" question; got two distinctly different, correctly-scoped persona answers, no
  bleed-through.
- **TC-CRX-1160–1167 (Delete chat)** fully exercised the new delete flow end-to-end, including file cleanup:
  confirmation-dialog wording, removal from the owner's own list, removal from a recipient's "Shared with you"
  list after the owner deletes, a non-owner recipient seeing no delete option at all, the chat's pending
  confirm-card proposal genuinely cancelled, its Run Ledger entries surviving with their real costs intact, and
  — newly verified this pass — the chat's own attachment files genuinely purged from `crux-core`'s
  `/data/chat_files/` server-side storage (31→8 files after deletion; every one of the 8 remaining files'
  `meta.json` confirmed to have never belonged to the deleted session).
- **TC-CRX-1168 (regression)** — sending, streaming, confirm cards, and sharing were all re-exercised throughout
  this session's other tests; pinning was explicitly re-verified on a fresh chat ("More actions" → "Pin to
  top" moved it into a "Pinned" section at the top of the chat list).
- **TC-CRX-1169/1170 (permission gate) verified at two layers**: hidden in the UI for `zeropermtest` (confirmed
  via `rails runner` to hold no role anywhere granting `manage_crux_pipelines`), and refused server-side with a
  genuine HTTP 403 and a clear message when the UI was bypassed entirely via a direct authenticated `fetch()`
  POST — the gate is real, not cosmetic.
- **TC-CRX-1174** recorded as not-applicable-as-written rather than Blocked or Fail: the "missing pipeline"
  negative case cannot be produced through this UI, since the Pipeline dropdown always carries a pre-selected
  value. Coverage of pipeline selection itself is still exercised by TC-1171/1177.
- **Non-reproducible observation, not filed as a bug:** during the TC-1148 CSV-rejection exchange, the agent
  once told the user "the available priorities are: Low, Medium, High, Urgent, Immediate" — but this instance's
  real enumeration (verified via Rails console) has only 4 values, no "Urgent". Re-asking the identical question
  in a fresh chat got the correct 4-value answer. The original chat was deleted (as part of the TC-1167 test)
  before this was noticed, so it could not be re-screenshotted; logged as an observation in `CRUX_MEMORY.md`.
- No Playwright automation spec exists yet for either suite (`automation/tests/` remains empty plugin-wide for
  `redmineflux_crux_qa` — a pre-existing, plugin-wide gap, not specific to this session). All TCs were executed
  via Claude + Playwright MCP driving the real browser, plus direct `crux-core`/Rails data-level queries for
  server-side verifications, consistent with how this plugin has been tested throughout.
- Redmine Version: 6.0-bookworm
- Environment: Local — `C:\crux-redmine`, `http://localhost:3021`
- Test Date: 2026-12-28
- **No production write made this session** — BUG-CRX-228 has not yet been reported to production (field left
  blank per CLAUDE.md §5 until it actually is), and the earlier-session AI-key gap was resolved locally by the
  user supplying a working key, not a production change.
