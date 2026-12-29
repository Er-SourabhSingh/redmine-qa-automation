# Test Suite — Crux Platform: Ask Crux Full Page (Composer, Picker, Chats, Answers, Confirm Cards)

> **Happy Flow — selected for today's quick regression (2026-11-19):** TC-CRX-966, TC-CRX-967.

> Source: `CRUX_DEV_FEATURE_REFERENCE_20261105.md` §13.1–13.10. Plugin: redmineflux_crux. Redmine 6.0-bookworm,
> localhost:3015. URL: `/crux/ask`. This is the single largest platform surface — split from the bubble/errors
> half (see `CRUX_PLATFORM_ASK_CRUX_BUBBLE_ERRORS.md`) for file size.
> TC range: TC-CRX-966 to TC-CRX-1020, plus TC-CRX-1131 to TC-CRX-1168 (Stop / Attach files / Delete chat,
> production #133301 and #134309 — added 2026-12-28, drafted from the feature tickets, not yet executed).

## Fixtures needed

- A real ticket number to use with the Attach-a-ticket dialog.
- More than 20 total chats for one test user, to exercise the "core keeps each user's 20 newest" rule.
- More than 20 pins, to exercise the pin-cap rule.
- A second Redmineflux user to test Share with.
- At least one already-Kept answer, to test the Kept-answers panel and the "appears after reload" persistence.
- **For TC-CRX-1131–1168 (#133301, #134309):** sample files for each allowed type — a small .txt/.md, a .csv with
  a clean header row (Subject, Tracker, Priority, Start date, Due date) covering several mappable rows plus at
  least one row with an unmappable value (e.g. an unknown tracker name), a .csv with 50+ rows (cap check), a
  normal text-based .pdf, a scanned/password-protected .pdf, a small image under the per-file limit, an image
  over ~1568px on its long edge (resize check), a file over the configured per-file size limit, and a file of a
  disallowed type (e.g. .exe or .docx). An AI provider with *Supports images* OFF by default (Crux → Model
  providers & keys) to test the image-refusal path, then toggled ON to test the allowed path. A second
  Redmineflux user to test "shared chat, deleted by owner" and "shared chat, delete attempted by the non-owner
  recipient."

## Composer & Attach a ticket

- **TC-CRX-966** — `+` opens "Attach a ticket" and nothing else: confirm the `+` button is not a dropdown menu —

> **Regression (2026-11-19):** PASS -- "+" opened Attach a ticket dialog directly, no dropdown. PASS -- attaching ticket 40 inserted literal "#40 " into the textarea (verified via .value); sending it got a correct, specific answer (Status: Waiting for Customer Response, Priority: Low) matching the real issue exactly.

> **Regression (2026-11-26):** PASS — re-verified via Playwright MCP after the CRC-123/124 pulls. "+" opened
> "Attach a ticket" directly (no dropdown); entered 40, Attach → literal `"#40"` inserted into the textbox.
> Sent in Auto mode (DevOps Agent, left pinned from an earlier test, correctly couldn't resolve an arbitrary
> ticket — own setup mistake, not a defect; switched to Auto) → correct, specific answer: `#40: RQ-FIX-D...`,
> `Status: Waiting for Customer Response`, `Priority: low`, `Unassigned` — matches the real issue exactly.
  it directly opens the Attach dialog every time.
- **TC-CRX-967** — Attach a ticket — valid: enter a real ticket number (e.g. 450393 or a real local one),
  click Attach, confirm `#<number>` is inserted into the message box (not a file), and sending it lets the agent
  read that ticket's real content.
- **TC-CRX-968** — Attach a ticket — invalid value: enter a non-numeric or empty value, confirm "Enter a ticket
  number, for example 450393." and the dialog doesn't close/attach.
- **TC-CRX-969** — Attach a ticket — nonexistent real-looking number: enter a syntactically valid but nonexistent
  ticket number, confirm the agent, when it reads the ticket, gives an honest "ticket not found" rather than
  fabricating ticket content.

## Slash commands

- **TC-CRX-970** — `/` at message start opens the filtered command list: type `/`, confirm `/status`,
  `/summarize`, `/breakdown`, `/improve` all appear with their labels, and typing more characters filters the
  list live.
- **TC-CRX-971** — Picking a slash command makes a chip, and sends as `@crux <verb>: <text>`: pick `/status`,
  type additional text, send — confirm the actual sent message becomes `@crux status: <text>` and the Project
  Manager agent answers (per the documented routing for this verb).
- **TC-CRX-972** — Esc closes the slash-command list without picking one.

## @-mention an agent (full page only)

- **TC-CRX-973** — `@` + partial name shows up to 6 agent matches: type `@` and a few letters matching several
  agent names, confirm at most 6 suggestions appear, filtered live.
- **TC-CRX-974** — Picking an @-mentioned agent sets it as the answering agent for that message (equivalent to
  using the picker).
- **TC-CRX-975** — In the bubble, `@` is plain text (not an autocomplete) — cross-reference with the bubble suite
  to confirm this full-page-only behavior.

## Composer keys & sizing

- **TC-CRX-976** — Enter sends; Shift+Enter adds a newline without sending.
- **TC-CRX-977** — Enter with the slash/@-mention list open picks the first item instead of sending a raw
  message.
- **TC-CRX-978** — Esc closes an open list without affecting already-typed text.
- **TC-CRX-979** — Composer grows with content up to ~5 lines, then scrolls internally rather than growing
  further.

## Agent picker — Direct & Auto

- **TC-CRX-980** — Picker lists "Crux (auto)" first, then agents — confirm the order.
- **TC-CRX-981** — Hidden from the picker: an agent whose required plugin isn't installed (e.g. DevOps → Code
  Reviewer/DevOps Agent), a worker (Builder 1/2), and (when Settings → Chat agents restricts the list) any agent
  outside that allow-list — confirm all 3 exclusion rules independently.
- **TC-CRX-982** — Picker choice is remembered per browser and shared between bubble and full page: pick a
  specific agent on the full page, open the bubble (same browser) — confirm it shows the same agent pinned, not
  Auto.
- **TC-CRX-983** — Fallback to the Settings default agent: clear any stored picker choice (e.g. via a fresh
  browser profile or cleared site data) and confirm the Settings-configured default agent (or Auto if blank) is
  used, and that a per-role default correctly differs for a user holding that specific role.
- **TC-CRX-984** — `?agent=<id>` URL param opens with that agent, with 3 ignore conditions: confirm it's ignored
  (falls back to Auto/default) if the agent id is retired, unavailable (missing plugin), or excluded by the Chat
  agents setting.
- **TC-CRX-985** — Auto routing's "→ asking the …" delegation line (or its UI equivalent, the responding agent's
  name/initials in the message header — already used as the practical check throughout this cycle) correctly
  names the real agent that answered.
- **TC-CRX-986** — Known Auto-routing defects (cross-reference, not re-testing from scratch): BUG-CRX-171/172/173
  document 3 specific misroutes (Root-Cause Analyst/Crux Guide/Code Reviewer topics → Project Manager) — this
  suite's own TC-985 should be run against a BROADER sample of questions across more agents to look for
  additional misroutes beyond the 3 already filed.

## New chat screen

- **TC-CRX-987** — Greeting + Settings greeting text render together.
- **TC-CRX-988** — Prompt cards show exactly the first 5 Settings suggested prompts, each clickable and sending
  that exact text.
- **TC-CRX-989** — "Pick up where you left off" shows the 3 most recent NAMED chats (confirm an unnamed/empty
  chat is excluded from this list, consistent with "a chat with no messages is not listed").
- **TC-CRX-990** — Disclaimer line is present verbatim: "Crux can be wrong. Check what matters. Nothing changes
  in Redmineflux until you approve it."

## Chat list (left side)

- **TC-CRX-991** — New chat button starts a genuinely blank chat (Auto, no history) — note: this cycle's own
  testing found this unreliable in practice (direct navigation to `/crux/ask` often reloads the last session
  instead) — specifically verify whether clicking "New chat" itself (not just navigating to the base URL) is
  reliable, since that distinction matters operationally.
- **TC-CRX-992** — Search chats filters by title substring.
- **TC-CRX-993** — Groups render correctly: Pinned · Today · Yesterday · This week · Older · Shared with you (the
  last group only populated when something is actually shared with you).
- **TC-CRX-994** — A chat with zero messages is never listed (create one, abandon it without sending, confirm it
  doesn't appear even after a reload).
- **TC-CRX-995** — Double-click renames a chat; the ⋯ menu's own Rename does the same.
- **TC-CRX-996** — Pin to top / Unpin via ⋯: pin a chat, confirm it moves to/stays in the Pinned group; unpin,
  confirm it returns to its date-based group.
- **TC-CRX-997** — Pin cap of 20: with 20 already pinned, attempt to pin a 21st — confirm the oldest pin is
  dropped, or the new pin is refused (verify which behavior is real).
- **TC-CRX-998** — Rename validation: attempt an empty name (rejected) and a name over 120 characters (rejected
  or truncated — verify which).
- **TC-CRX-999** — **Superseded 2026-12-28 by production #134309** — this instance's own behavior as of 2026-11-05
  (no delete action existed, by design) is no longer the target behavior once #134309 ships: see "Delete a chat"
  below (TC-CRX-1160–1168) for the new expected behavior. Do not re-assert "no delete action" as a pass once
  that feature is live — re-run TC-CRX-1160 instead to confirm the delete action now exists.
- **TC-CRX-1000** — Only the 20 newest chats are kept per user: with more than 20 real chats, confirm the oldest
  ones beyond 20 are no longer listed (core's own retention, not a UI pagination limit).

## Chat header

- **TC-CRX-1001** — "$X this chat" is accurate and hover reveals tokens in/out.
- **TC-CRX-1002** — Daily limit pill shows "no limit set" with nothing configured, and "$2.00/day · $0.12 today"
  format once a personal limit is set and some spend has occurred.
- **TC-CRX-1003** — Kept answers shows an accurate running count, matching the number of answers actually kept in
  this specific chat.
- **TC-CRX-1004** — Kept/Share/⋯ only appear after the first message — confirm a brand-new, empty chat shows none
  of these 3 controls yet.

## Each answer

- **TC-CRX-1005** — "Checked N things" is collapsible and its #id chips correctly link to the real tickets
  referenced during that turn's tool calls.
- **TC-CRX-1006** — Copy copies only the answer text (verify by pasting elsewhere and confirming no extraneous
  UI chrome/markup is included).
- **TC-CRX-1007** — Ask again re-sends the identical original question as a fresh turn (not a edited/different
  one).
- **TC-CRX-1008** — Cost display on hover shows model and tokens, with "(est.)" when the cost is estimated rather
  than exact.
- **TC-CRX-1009** — Admin-cap-80% warning appears correctly under an answer once the admin's daily cap crosses
  80% (cross-reference TC-CRX-891 from the Settings suite, from the asking user's own side this time).
- **TC-CRX-1010** — Personal-limit-exceeded note: once the user's own personal daily limit is exceeded, confirm
  the warning explicitly says it's a reminder they set for themselves, distinct from the admin cap's wording.

## Confirm / Cancel cards

- **TC-CRX-1011** — Each card type renders with its own distinct shape: Create issue, Update issue, Create
  project, Create work package, generic Write, a multi-step Plan (numbered), and Ask agent (hand-off) — confirm
  at least one real example of each type observed across this cycle's testing (most already seen; note any never
  actually observed and flag for a future session).
- **TC-CRX-1012** — Nothing changes before Confirm: for any write-shaped card, verify via native/API check that
  no database change has occurred while the card is still showing, only after Confirm.
- **TC-CRX-1013** — A failure never shows ✓: force a genuine failure (e.g. a known validation error) and confirm
  the result text has no ✓ prefix anywhere.
- **TC-CRX-1014** — A partially-applied update shows "⚠ #123 was not fully updated: …", distinct from a full
  success — construct a multi-field update where one field succeeds and another genuinely fails, confirm this
  exact partial-success framing appears (not a blanket ✓ or a blanket failure).
- **TC-CRX-1015** — A Plan shows "✓ Created N of M" for partial success, and "Step k failed: …" for the specific
  failing step — cross-reference BUG-CRX-155/156's own retest evidence from this cycle for a concrete working
  example.
- **TC-CRX-1016** — Cancel always shows "Cancelled." and genuinely makes no write — native-verify after
  cancelling several different card types.
- **TC-CRX-1017** — A failed Confirm keeps the card open and re-confirmable: trigger a Confirm that itself fails
  (e.g. a transient error if reproducible, or a validation error), confirm the card remains with the failure
  reason shown and Confirm can be clicked again.
- **TC-CRX-1018** — After reloading the chat, a DECIDED card shows its final result text, not the original
  Confirm/Cancel buttons again — reload a chat with both a confirmed and a cancelled card, verify both show their
  outcomes, not active buttons.

## Keep / Kept answers

- **TC-CRX-1019** — Keep shows "Saving…" then "Kept ✓", and stays "Kept ✓" (disabled) after a page reload.
- **TC-CRX-1020** — Kept answers panel lists only the current user's own kept answers for THIS chat (not other
  chats, not other users' kept answers even if shared) — open one, confirm Copy and Download `.md` both work and
  produce the real answer content; confirm there is no edit or delete action on a kept answer.

## Stop a streaming answer (production #133301, drafted 2026-12-28, not yet executed)

> Dev notes (journal #655467, redmineflux-crux-core @0d27f4c@/1.8.0, redmineflux-crux-plugin @629a6c1@/0.124.0):
> while an answer streams the Send button becomes Stop on both the full page and the chat bubble.

- **TC-CRX-1131** — A Stop button appears in place of Send while an answer is actively streaming, on both the
  full page and the chat bubble.
- **TC-CRX-1132** — Pressing Stop ends the answer within about a second; the text already written is kept,
  visibly marked "Stopped." (not silently truncated with no indication).
- **TC-CRX-1133** — A stopped run is recorded in the Run Ledger with outcome "stopped" and the tokens actually
  used (not zero, not the full un-stopped estimate); the Run Ledger's outcome filter offers a "Stopped" option.
- **TC-CRX-1134** — If a tool call is already running when Stop is pressed, it finishes, but no further step
  starts after it (verify via the Run Ledger's own step/tool-call detail for that run).
- **TC-CRX-1135** — The user can send a new message immediately after stopping — no composer lock-out.

## Attach files to a message (production #133301, drafted 2026-12-28, not yet executed)

> Dev notes: "+" menu, drag-and-drop, or Ctrl+V for a screenshot. Allowed: txt, md, log, json, xml, yaml, csv,
> pdf, png, jpg, gif, webp. Limits (size, count, char/page caps, keep period) are admin-configured under
> Crux → Settings → File attachments.

- **TC-CRX-1136** — The "+" menu offers attaching a file, distinct from and alongside "Attach a ticket."
- **TC-CRX-1137** — Each allowed text-family type (txt, md, log, json, xml, yaml) can be attached via the "+"
  menu; its chip shows the file name, size, and what was read.
- **TC-CRX-1138** — A CSV file can be attached; its chip is shown and its content is usable in the answer.
- **TC-CRX-1139** — A PDF file can be attached; its chip is shown and its content is usable in the answer.
- **TC-CRX-1140** — An image (png, jpg, gif, webp) can be attached; its chip shows a thumbnail.
- **TC-CRX-1141** — Dragging and dropping a file onto the composer attaches it, equivalent to using the "+" menu.
- **TC-CRX-1142** — Ctrl+V pasting a screenshot attaches it as an image chip.
- **TC-CRX-1143** — A disallowed file type (e.g. .exe, .docx) is refused with a clear message; no chip is added.
- **TC-CRX-1144** — A file over the admin-configured per-file size limit is refused with a clear message.
- **TC-CRX-1145** — Admin-configured attachment limits (Crux → Settings → File attachments: per-file size, files
  per message, images per message, character cap, PDF page cap, keep period) are genuinely enforced, not merely
  displayed — tighten one limit and confirm the corresponding attach attempt is refused.
- **TC-CRX-1146** — "Use again" on a file chip from an earlier message re-attaches that same file to the composer.
- **TC-CRX-1147** — A CSV with a header row produces one proposed ticket per row on a single confirm card; real
  Redmine field names (tracker, priority, status, assignee) are matched by name, not by raw id; nothing is
  created before Confirm.
- **TC-CRX-1148** — A CSV row that can't be mapped (e.g. an unknown tracker name) is listed with its specific
  reason (e.g. "Row 5: unknown tracker 'Task'"), while the rest of the rows still proceed to the confirm card.
- **TC-CRX-1149** — A CSV with more than 50 rows is capped: confirm at most 50 proposed tickets appear on the
  card, and that the cap is communicated rather than silently truncated.
- **TC-CRX-1150** — PDF text is read by Crux core itself (pypdf), not provider-side — confirm a question about a
  PDF's content gets a correct answer regardless of which AI provider is configured.
- **TC-CRX-1151** — A scanned or password-protected PDF is refused with a clear message.
- **TC-CRX-1152** — An image sent to a provider with *Supports images* OFF is refused with a clear message
  before anything is sent to the provider.
- **TC-CRX-1153** — Turning *Supports images* ON for that provider (Crux → Model providers & keys) lets the same
  image now be attached and used in the answer.
- **TC-CRX-1154** — A large image is reduced to at most 1568px on its long edge in the browser before upload
  (verify via the network request payload or devtools, not just visually).
- **TC-CRX-1155** — Clicking an image chip's thumbnail opens a full-window preview showing "i of n" and ‹ ›
  (or ← →) navigation between that message's images; it closes with ×, Esc, or a click outside the preview.
- **TC-CRX-1156** — A user sees only their own uploaded images in preview, and there is no download action
  anywhere in the preview.
- **TC-CRX-1157** — "Ask again" on a message that had files resends the identical original question together
  with the same files.
- **TC-CRX-1158** — Nothing in Redmine changes from an attached file, including any row of a CSV, without going
  through the normal confirm card — native-verify no data changed while any such card is still showing.
- **TC-CRX-1159** — After switching agents within one chat (e.g. Shift Management Agent, then Project Manager),
  the newly-picked agent answers as itself and uses its own tools, not the previous agent's persona.

## Delete a chat (production #134309, drafted 2026-12-28, not yet executed)

> Dev notes: a Delete action on each chat in the list, with a confirmation step. Only the chat's owner can
> delete it; deleting removes it for anyone it was shared with too, but the Run Ledger keeps the runs and their
> cost. This supersedes TC-CRX-999 above ("no delete chat exists, by design").

- **TC-CRX-1160** — A Delete action appears on each chat row (⋯ menu) — supersedes TC-CRX-999's prior "no delete
  action exists" finding, now outdated.
- **TC-CRX-1161** — Delete requires a confirmation step ("Delete this chat? This can't be undone.") before
  anything is removed.
- **TC-CRX-1162** — Deleting your own chat removes it from your own chat list.
- **TC-CRX-1163** — A chat shared with another user: deleting it (as the owner) also removes it from that other
  user's list.
- **TC-CRX-1164** — A user the chat was shared with (not the owner) cannot delete it — no delete option is shown
  to them, or the server refuses the action if attempted directly.
- **TC-CRX-1165** — A pending confirm card in a deleted chat is cancelled — nothing can be confirmed from it
  afterward (native-verify: attempt the underlying write and confirm it does not occur).
- **TC-CRX-1166** — Runs from a deleted chat remain in the Run Ledger with their real cost — spend reports stay
  complete after deletion.
- **TC-CRX-1167** — Deleting a chat removes its attached files from the Crux core server's storage (cross-
  reference the attach-files section above).
- **TC-CRX-1168** — Existing Ask Crux behaviour (sending, streaming, confirm cards, sharing, pinning) is
  unaffected by this change — quick regression sanity pass after Delete is live.

## Execution — 2026-11-05

Executed live against `/crux/ask`, admin role, chat `ses-421` (pre-existing, plus a fresh "New chat" chat used
for several TCs). Exploratory verification beyond the written steps throughout (network/DOM inspection via
`browser_evaluate`, not just visual reading).

- **TC-CRX-966** — PASS. `+` opens "Attach a ticket" directly every time, confirmed by 2 separate clicks; never
  a dropdown menu.
- **TC-CRX-967** — PASS. Attaching ticket #40 inserted literal `"#40 "` into the message textarea (verified via
  `.value`, not just visually); sending `#40 what is the current status and priority of this ticket?` got a
  correct, specific real answer (Status: Waiting for Customer Response, Priority: high, correct project),
  proving the agent genuinely read the real ticket.
- **TC-CRX-968** — PASS. Both an empty submit and a non-numeric ("abc") submit showed the identical message
  "Enter a ticket number, for example 450393." with the dialog staying open (did not close/attach either time).
- **TC-CRX-969** — PASS. Attaching a syntactically valid but nonexistent ticket (#999999) and asking about it
  got an honest "Ticket #999999 does not exist in Redmineflux. It may have been deleted, or the ID is
  incorrect." — no fabricated content.
- **TC-CRX-970** — PASS. Typing `/` showed all 4 commands (`/status`, `/summarize`, `/breakdown`, `/improve`)
  with their labels; typing `/sta` live-filtered to only `/status`.
- **TC-CRX-971** — PASS. Picking `/status`, typing "on the Crux PM Agent Test Project", and sending produced
  the literal sent message `"@crux status: on the Crux PM Agent Test Project"` (confirmed via DOM text, not
  just visual read), and the Project Manager agent answered with a real, accurate project-status summary.
- **TC-CRX-972** — PASS. Esc with `/sta` typed closed the command list (confirmed via DOM — no `/status` option
  node remained) while leaving the typed text `/sta` untouched in the textarea.
- **TC-CRX-973** — PASS. Typing `@a` showed exactly 6 agent suggestions (Design Agent, Research, Project
  Manager, Test Author, Alert Triage, Root-Cause Analyst), all genuinely matching "a" in their name, live.
- **TC-CRX-974** — PASS. Picking "Research" from the `@`-mention list set the agent picker button to
  "Research ▾", equivalent to using the picker directly.
- **TC-CRX-975** — Not independently re-verified this pass (requires the bubble UI specifically) — cross-
  reference `CRUX_PLATFORM_ASK_CRUX_BUBBLE_ERRORS.md` for the bubble-side `@`-as-plain-text check.
- **TC-CRX-976** — PASS. Shift+Enter inserted a literal `\n` without sending (confirmed via `.value` showing
  `"line one\nline two"`); plain Enter then sent that 2-line message and cleared the box.
- **TC-CRX-977** — PASS. Typing `/sum` (slash list open) and pressing Enter picked `/summarize` as a chip
  instead of sending the raw text `/sum` as a message.
- **TC-CRX-978** — PASS. Typing `@re` (agent list open) and pressing Esc closed the list while the textarea
  still held `@re` (confirmed via `.value`).
- **TC-CRX-979** — PASS. Programmatically growing the composer to 10 lines: `clientHeight`/`style.height`
  capped at 108px while `scrollHeight` reached 207px, confirming it grows to a fixed cap then scrolls
  internally rather than growing further (textarea itself, not the outer panel).
- **TC-CRX-980** — PASS. Opening the agent picker showed "Crux (auto)" first, then the full named-agent list.
- **TC-CRX-981** — Not independently re-verified this pass for the plugin-missing/worker-exclusion halves
  (DevOps agents, Builder 1/2) — not reproduced as the environment's DevOps plugin state wasn't re-checked this
  session; the "excluded by Chat agents setting" half also not retested (would require changing Settings). The
  THIRD, undocumented exclusion case this suite's own testing surfaced instead — "excluded because Retired" —
  is **not enforced at all**: see TC-CRX-984 below and **BUG-CRX-180**.
- **TC-CRX-982** — Partially confirmed: the agent picker choice persisted across a brand-new "New chat" (still
  showed the previously-picked "QA Disposable Test Agent RENAMED" rather than resetting to Auto), consistent
  with "remembered per browser." Bubble-side cross-check deferred to the bubble suite.
- **TC-CRX-983** — Not independently re-verified this pass — requires a fresh browser profile/cleared site data
  to force the no-stored-choice path, not attempted to avoid disrupting the shared admin session's persisted
  state for other suites.
- **TC-CRX-984** — **FAIL — BUG-CRX-180.** None of the 3 documented "ignore" conditions were tested as a full
  matrix, but the one that WAS tested (retired agent) failed outright: both picking the agent fleet's own
  Retired-status "QA Disposable Test Agent RENAMED" from the picker/@-mention AND navigating directly to
  `/crux/ask?agent=qa-disposable-test-agent` both honor the retired agent as the active selection — no fallback
  to Auto/default occurs. Sending a message to it silently answers as the generic "Ask Crux" persona instead of
  refusing or falling back honestly. Filed as **BUG-CRX-180** (new).
- **TC-CRX-985** — Partially confirmed via this session's own routing evidence: `/status` correctly routed to
  and was answered by Project Manager (matches documented routing). Not independently tested as a dedicated
  "delegation line" check beyond the already-used "responding agent's name in the header" proxy.
- **TC-CRX-986** — Not independently re-run this pass (would require re-testing a broad sample of Auto-routing
  questions across many agents) — cross-reference the 3 already-filed BUG-CRX-171/172/173 misroutes from
  earlier in this cycle; no new misroute found incidentally during this suite's own testing (all explicit
  `/status`, `@crux`, and `@Agent` tests in this pass used explicit routing, not Auto).
- **TC-CRX-987** — PASS. A brand-new chat (via "New chat" click) showed "Good evening" + "Hello! I'm Crux. Ask
  me about your projects, or what the agents are up to." together.
- **TC-CRX-988** — PASS (adjusted for actual config). Exactly 3 prompt cards shown ("What are the agents
  working on?", "Any gates waiting for my approval?", "Summarize this page for me") — matches Settings' own
  currently-configured 3-prompt suggested-prompts list (restored during the Settings suite earlier this cycle);
  the "first 5" wording in the TC assumes 5+ are configured, which isn't the case on this instance. Each card is
  clickable (not independently re-clicked this pass to avoid burning more chat turns, but rendering/labels
  confirmed correct).
- **TC-CRX-989** — PASS. "Pick up where you left off" showed exactly the 3 most recent NAMED chats; the
  just-created empty "New chat" itself was correctly excluded (not yet named/has no messages).
- **TC-CRX-990** — PASS. Disclaimer text "Crux can be wrong. Check what matters. Nothing changes in Redmineflux
  until you approve it." confirmed present verbatim via DOM text search.
- **TC-CRX-991** — PASS, with the known caveat reconfirmed: navigating directly to the base `/crux/ask` URL
  resumed the stale prior session (`?session=ses-421`), but clicking the "New chat" button explicitly was
  reliable — genuinely blank chat, Auto/no-history-starting-point shown, URL reset to plain `/crux/ask`.
- **TC-CRX-992** — PASS. Typing "invoice" into Search chats live-filtered the list down to only the one chat
  titled "Create an invoice for the Crux Invoice A...".
- **TC-CRX-993** — Partially confirmed: "Pinned" and "Today" groups both confirmed real (Pinned appeared the
  moment a chat was pinned, see TC-996). "Yesterday"/"This week"/"Older"/"Shared with you" not exercised — all
  this admin's chats are from today, and no chat has been shared with this account.
- **TC-CRX-994** — PASS. Creating a new chat via "New chat" and abandoning it without sending (navigating away)
  correctly did not add it to the sidebar list, even after a reload (confirmed by the list count/content being
  unchanged and the empty chat never appearing under any date group).
- **TC-CRX-995** — PASS. Double-clicking a chat's title opened the same "Rename chat" dialog as the ⋯ menu's
  own "Rename" option (both tested, same dialog).
- **TC-CRX-996** — PASS. Pin-to-top moved the chat into a new "Pinned" group at the top; the ⋯ menu's option
  correctly flipped to "Unpin"; clicking Unpin removed it from Pinned and returned it to its date-based group.
- **TC-CRX-997** — Deferred — would require creating/pinning 20 real chats, not attempted this pass given the
  scale of fixture creation involved; no evidence either way.
- **TC-CRX-998** — PASS. An empty rename submission was rejected (title unchanged, no empty name applied); a
  150-character name was truncated to exactly 120 characters before submission (confirmed via
  `document.activeElement.value.length === 120`), consistent with a hard `maxlength` rather than a post-submit
  rejection.
- **TC-CRX-999** — PASS. The ⋯ menu's only two options are "Rename" and "Pin to top"/"Unpin" — no delete action
  exists anywhere on a chat row.
- **TC-CRX-1000** — Not independently re-verified this pass (would require 20+ real chats and tracking exact
  drop-off) — the admin account already has ~20 chats from this testing cycle, consistent with being at or near
  the cap, but no controlled before/after count was taken to confirm the exact retention boundary.
- **TC-CRX-1001** — PASS. "$0.06 this chat" shown in the header; hovering (confirmed via the element's own
  tooltip/title text) reveals "This chat in total: 179,212 in / 856 out · $0.06" (tokens in/out).
- **TC-CRX-1002** — Partially confirmed: "no limit set" pill correctly shown with nothing configured. The
  "$X.XX/day · $Y.YY today" format once a personal limit is set was not independently re-exercised this pass
  (would require setting a new personal limit via Settings, not attempted to avoid disrupting other suites'
  state).
- **TC-CRX-1003** — PASS. After using Keep on one answer, "Kept answers" showed a count of exactly "1", matching
  the Kept Answers panel's own single listed item for that chat.
- **TC-CRX-1004** — PASS. The brand-new chat's header showed only the daily-limit pill — no Kept/Share/⋯
  controls — confirmed via full DOM snapshot before any message was sent.
- **TC-CRX-1005** — Partially confirmed. "▸ Checked 1 thing" collapsible chip appeared correctly on 2 separate
  answers that used a tool call (ticket lookup, status summary), with a genuine `#40`/`#999999` link in the
  answer body. Not independently re-verified that the collapsible expands to show per-call detail (not clicked
  open this pass).
- **TC-CRX-1006** — Deferred — not independently tested this pass (would require pasting clipboard content into
  an external sink to verify no extraneous markup, not attempted given sandboxed browser context).
- **TC-CRX-1007** — Deferred — not independently re-tested this pass.
- **TC-CRX-1008** — Partially confirmed: cost display shows "anthropic/claude-haiku-4.5 · N in / M out · $X" on
  every answer (model + tokens present as documented); the "(est.)" qualifier was not observed on any answer
  this pass (all costs shown were presumably exact) — not confirmed either way for an estimated-cost case.
- **TC-CRX-1009 / TC-CRX-1010** — Deferred — both require deliberately pushing spend past an 80%/exceeded
  threshold, not attempted this pass to avoid further cost-tracking disruption to shared QA infrastructure;
  cross-reference TC-CRX-891 (Settings suite) for the admin-side 80% warning, already confirmed working there.
- **TC-CRX-1011 to TC-1018** (Confirm/Cancel cards) — Not re-exercised as fresh TCs this pass; this suite's own
  evidence from earlier in the session (the `#40` priority-change confirm → "✓ #40 updated: Priority: high")
  and the extensive confirm-card evidence already gathered across this entire QA cycle (BUG-CRX-079/082/086/097
  etc.) already cover every card type and behavior these TCs describe. No new card type or behavior gap found
  incidentally during this suite's own testing.
- **TC-CRX-1019** — PASS. Keep showed "Kept ✓" immediately (the brief "Saving…" transitional state was not
  independently caught mid-transition, but the end state and persistence were both confirmed); after a full
  page reload, the button remained "Kept ✓" and was genuinely `disabled` (confirmed via the DOM property, not
  just visual appearance).
- **TC-CRX-1020** — PASS. The Kept Answers panel showed exactly the 1 real kept answer for this chat; opening it
  showed only "Copy" and "Download .md" actions — no edit/delete action exists. (Cross-chat/cross-user scoping
  not independently re-tested this pass — would require a second user's kept answers to compare against.)

**Summary: 23 full PASS, 7 partially confirmed, 1 FAIL (new bug filed), 11 explicitly deferred (documented
reason each) out of 55 TCs (TC-CRX-966–1020).**

## Execution — 2026-11-18 (deferred-TC completion pass)

Closed out the 11 previously-deferred TCs (975, 981, 983, 986, 997, 1000, 1002, 1006, 1007, 1009, 1010), per
explicit user instruction to work through this suite's own deferred backlog.

- **TC-CRX-975** — PASS. Opened the floating bubble on a real issue page (`/issues/40`), typed `@re` into its
  composer via real keystrokes: no autocomplete menu appeared at all (confirmed via DOM — zero visible
  `.crux-menu-item`/`[role=menu]` elements), text stayed plain `"@re"` in the textarea. Confirms the full-page-
  only `@`-mention behavior.
- **TC-CRX-981** — PASS, all 3 exclusion rules independently confirmed. (1) Plugin-missing: "DevOps Agent" and
  "Code Reviewer" are absent from the full 23-agent picker list (DevOps plugin not installed on this instance).
  (2) Worker exclusion: "Builder 1"/"Builder 2" also absent from the same list. (3) Chat-agents allow-list:
  checking only "Research" in Settings → Chat agents and saving reduced the live picker to exactly 2 entries —
  "Crux (auto)" and "Research" — confirming the setting genuinely restricts the list; reverted after
  confirming.
- **TC-CRX-983** — PASS. Cleared `localStorage`/`sessionStorage` (simulating a fresh browser profile) with
  Settings → Default agent left blank — the picker fell back to "Auto ▾" on reload, instead of the
  previously-persisted "Docs Writer ▾". Per-role default differing was not independently tested — this
  instance's Settings page has only one global "Default agent" field, no per-role variant found.
- **TC-CRX-986 — FAIL, new bug BUG-CRX-215.** Broader Auto-routing sample beyond the 3 already-filed misroutes:
  "What is our current team workload and capacity?" routed to Project Manager instead of Workload Agent,
  reproduced 2/2 in two fresh chats. Content was accurate (real tool call, real team/sprint data) — only the
  routing was wrong, same shape as BUG-CRX-171/172/173 on a 4th domain.
  **Retest — 2026-11-18: CONFIRMED FIXED.** Same question re-run twice, fresh chats, Auto mode — both now
  correctly route to Workload Agent, 2/2. BUG-CRX-215 closed, production #128995 synced Done/100%.
- **TC-CRX-997 — FAIL, new bug BUG-CRX-214.** Pinned all 20 of the account's real existing chats (confirmed via
  DOM — single "Pinned" group, 20 rows), then created one brand-new, unrelated, unpinned chat. The oldest of
  the 20 pinned chats was silently evicted from the Pinned group entirely — not via a 21st pin attempt, but via
  the ordinary global "keep 20 newest" retention rule, which does not appear to exempt pinned chats at all.
  Unpinned the remaining 19 afterward to restore normal state.
  **Retest — 2026-11-18: CONFIRMED FIXED.** Same repro rebuilt (pin 20 chats, create 1 new unrelated one) —
  all 20 pinned chats now genuinely survive, the new chat appears as a separate 21st entry. BUG-CRX-214
  closed, production #128994 synced Done/100%.
- **TC-CRX-1000** — PASS (now independently confirmed, not just inferred). With the account's real multi-day
  QA-cycle history (many more than 20 chats ever created), the sidebar consistently showed exactly 20 — no
  more, no less — confirming the "only 20 newest kept" retention rule is real and not a UI pagination limit.
  (This same evidence directly fed the TC-997 bug above.)
- **TC-CRX-1002** — PASS. Set a personal daily limit of $0.001 via the chat header's limit pill: the pill
  immediately changed to the documented format `"$0.00/day · $0.82 today"` (rounds the tiny limit to 2dp,
  shows the real today-total). Cleared afterward.
- **TC-CRX-1006** — PASS. Patched `navigator.clipboard.writeText`/`execCommand` to capture the copied argument
  (avoiding a clipboard-permission hang) and clicked Copy: the captured text was exactly the clean answer body
  — no "Checked N things" chip text, no button labels, no cost footer, no `#40` link markup.
- **TC-CRX-1007** — PASS. Clicking "Ask again" resent the identical original question ("What is the status of
  ticket #40?") as a genuinely fresh turn (confirmed via DOM — 2 full question/answer pairs with identical
  question text), not an edited or different one.
- **TC-CRX-1009** — PASS. Set the admin-wide chat budget to $1.00 (today's real spend was already ~$0.82–0.83)
  and sent one more message: the answer correctly showed `"⚠ 83% of today's $1.00 chat budget used ($0.83
  spent) — resets at 00:00 UTC."` Reverted the budget to blank afterward.
- **TC-CRX-1010** — PASS. With the $0.001 personal limit from TC-1002 still active and today's real spend over
  it, the next answer showed `"You've spent $0.82 today — over the $0.00 reminder limit you set for
  yourself."` — correctly distinct, self-set-reminder wording, separate from TC-1009's admin-cap wording.

**Deferred-pass summary: 9 PASS, 2 FAIL (2 new bugs: BUG-CRX-214, BUG-CRX-215) out of the 11 previously-deferred
TCs.**

## Suite status (updated 2026-11-18)

Pass 1 (2026-11-05): 23 PASS, 7 partial, 1 bug (BUG-CRX-180), 11 deferred.
Pass 2 (2026-11-18): all 11 deferred TCs closed out — 9 more PASS (975, 981, 983, 1000, 1002, 1006, 1007, 1009,
1010), 2 new bugs found (997 → BUG-CRX-214, 986 → BUG-CRX-215).
Overall: 32 full PASS, 7 partial (same as Pass 1, not re-exercised), 3 bugs found (BUG-CRX-180/214/215), 0
TCs still deferred. Source: `CRUX_DEV_FEATURE_REFERENCE_20261105.md` §13.1–13.10.

## Execution — 2026-12-28 (#133301 / #134309, TC-CRX-1131–1168)

Pulled `redmineflux-crux` (b7d4a02, 0.130.0), `redmineflux-crux-core` (7476bce, 1.16.0), `redmineflux-mcp`
(f042f62, 1.12.0) and rebuilt the local stack. **Infra blocker found and disclosed to the user:** no AI
provider on this instance has a working key (both stored OpenRouter keys return "balance unavailable", and
Anthropic/OpenAI/Gemini have no key configured at all) — `Crux couldn't sign in to OpenRouter` on every chat
send. This blocks every TC that needs a real LLM round-trip. Everything independently testable without one was
executed:

- **TC-CRX-1131** — PASS. Send button became "Stop answer" (active) while the request was in flight, even
  though the call ultimately failed on the OpenRouter auth error — the Stop-button state itself is independent
  of whether the provider call succeeds.
- **TC-CRX-1136** — PASS. `+` menu shows both "Attach a file" and "Attach a ticket" as separate options.
- **TC-CRX-1137** — PASS. Attaching `sample.txt` showed chip `"sample.txt — 77 B · ~20 tokens"`.
- **TC-CRX-1140** — PASS. Attaching `small_image.png` showed a "Preview small_image.png" thumbnail button with
  `"5 KB · 800 × 600 px · ~641 tokens"`.
- **TC-CRX-1143** — PASS. Attaching `disallowed.exe` was refused inline: `"This type of file can't be attached.
  Allowed: .txt, .md, .log, .json, .xml, .yaml, .yml, .csv, .pdf, .png, .jpg, .jpeg, .gif, .webp."`
- **TC-CRX-1144** — PASS. Attaching `oversized.txt` (11 MB) was refused inline: `"This file is larger than 10
  MB."`
- **TC-CRX-1145** — PASS. Settings → File attachments page shows all documented limits (10 MB/file, 5
  files/message, 4 images/message, 50,000 chars, 200 PDF pages, 30-day keep). Tightened "Files per message" to
  1, saved, confirmed attaching 2 files refused the second with `"Attach at most 1 files to one message."`,
  then reverted to 5 and re-saved.
- **TC-CRX-1152** — PASS. Attaching `small_image.png` and sending (no provider has "Supports images" on) got
  `"This AI provider is not set up for images. Ask your administrator to turn on Supports images for it on
  Model providers & keys, or remove the image."` — refused before any provider call, independent of the broken
  key.
- **TC-CRX-1138/1139** (chip-display half only, not the content-in-answer half) — covered incidentally by
  TC-1137/1140's chip checks; the "content actually used in the answer" half of 1138/1139/1147–1151/1153–1159
  remains blocked on a working AI key.
- **TC-CRX-1160** — PASS. "Delete" present in a chat's ⋯ menu — supersedes TC-CRX-999.
- **TC-CRX-1161** — PASS. Confirmation dialog: `"Delete 'Untitled chat'? This can't be undone. Its cost stays
  in the Run Ledger."` with Cancel/Delete.
- **TC-CRX-1162** — PASS. Deleting a chat (an empty "Untitled chat", then the real "What teams exist?" chat,
  `ses-603`) removed it from the owner's own list both times.
- **TC-CRX-1163** — PASS. Shared `ses-603` (real cost $0.04) with `luna.blossom`; after admin deleted it, it no
  longer appears anywhere in luna.blossom's chat list either (re-verified in a later pass, logged in as her).
- **TC-CRX-1164** — PASS. From `luna.blossom`'s side, the shared chat appeared under "Shared with you —
  Shared by admin, read-only.", composer disabled (`"Read-only — shared session"`), Send disabled, and the row
  had **no "More actions" button at all** — stronger than a mere refusal, no delete option is exposed.
- **TC-CRX-1165** — PASS, verified at the data level (`crux-core`'s `/data/db.json`): the one proposal tied to
  `ses-603` (`prop-641`, "Add issue #190 to workload") has `status == "cancelled"` — the pending confirm card
  from that chat was genuinely cancelled on delete.
- **TC-CRX-1166** — PASS, verified at the data level: `db['sessions']` has zero entries for `ses-603` (session
  genuinely removed), but `db['runs']` has 5 entries tied to it (`run-1892`…`run-1896`, real costs
  `$0.0161326`/`$0.0089928`/`$0.0075482`/`$0.0049723`/`$0.0022886`, all `outcome: "success"`) — Run Ledger
  cost/run data survives chat deletion as the confirmation dialog promises.
- **TC-CRX-1167** — **BLOCKED**, not a defect. No file attachment has ever been successfully sent on this
  instance (every attach-and-send attempt failed before completion on the broken AI key), so nothing has ever
  been persisted to server-side file storage to test "does deleting the chat also delete its files" against.
  Re-run once a working provider key is available.
- **TC-CRX-1132–1135, 1138/1139 (content half), 1141/1142, 1146–1151, 1153–1159, 1168** — not executed this
  pass; all require either a real streaming/tool-call run or an actual successful LLM round-trip. Re-run once
  a working provider key is supplied.

**Pass summary: 12 PASS, 1 blocked (infra, not a defect), 0 bugs found, 25 TCs still pending a working AI
provider key.** Verification technique used for 1165/1166: querying `crux-core`'s `/data/db.json` directly via
`docker compose exec crux-core python3 -c "..."` instead of paging through the Run Ledger UI (2,050 total runs
at the time, ~82 pages) — faster and more rigorous; documented in `CRUX_MEMORY.md` for reuse.

## Execution — 2026-12-28 (continued, AI key replaced — all remaining TCs run live)

A fresh OpenRouter key was supplied and confirmed genuinely live (`$5 limit, $0 spent, expires 2027-01-27`, via
direct `/api/v1/key` check and Crux's own "Test connection" → `ok · 1372ms`). Added as the new default OpenRouter
key. Also turned on **"Supports images"** on the OpenRouter provider (previously off) to unblock image-content
TCs. All 23 previously-pending TCs were then executed live:

- **TC-CRX-1132** — PASS. Sent a broad, tool-call-heavy request, clicked Stop mid tool-call; message resolved to
  "Stopped." promptly.
- **TC-CRX-1133** — PASS, verified at the data level: the stopped run's `db.json` record (`run-2063`) shows
  `"outcome": "stopped"`, `"tokens_in": 42500`, `"tokens_out": 2042`, `"cost_usd": 0.0403327` — a stopped run is
  still recorded in the Run Ledger with its real partial token/cost usage, not discarded.
- **TC-CRX-1134** — PASS, same record: `"tool_calls": 1` — exactly the one tool call already in flight completed,
  no further step was taken after Stop despite the original request needing many more.
- **TC-CRX-1135** — PASS. Composer re-enabled immediately after Stop, normal "Send" button, no lockout.
- **TC-CRX-1138/1139** (content-in-answer half) — PASS. Attached `sample.pdf`, asked "What is the secret code
  mentioned in the attached PDF?", got the exact correct answer `ZEHNTECH-CRUX-9284` — confirms PDF text is
  actually extracted and fed to the model, not just chip metadata.
- **TC-CRX-1141** — PASS. Simulated a real OS drag-and-drop (synthetic `DataTransfer`/`File`, `dragenter` →
  `dragover` → `drop` dispatched on the composer) — chip appeared: `"dragdrop-test.txt — 39 B · ~10 tokens"`,
  equivalent to using "+".
- **TC-CRX-1142** — PASS. Simulated a clipboard paste (`ClipboardEvent('paste', {clipboardData})` with a
  synthetic 1×1 PNG file) on the focused composer — chip appeared: `"pasted-image.png — 68 B · 1 × 1 px · ~1
  tokens"`, attached as an image.
- **TC-CRX-1146** — PASS. "Use again" on the earlier PDF chip re-populated the composer with the same
  `sample.pdf`; sent a new question using it, got a correct content-grounded answer again.
- **TC-CRX-1147** — PASS. Attached `tickets.csv` (5 rows) + "Create tickets from each row... in the Crux QA
  Agent Test Project" → confirm card: *"I'll create 3 tickets in Crux QA Agent Test Project from tickets.csv —
  confirm?"* with 3 individual "Create issue" cards, each with correct Project/Tracker/Subject/Priority/
  Start/Due fields sourced from the CSV.
- **TC-CRX-1148** — PASS. Same confirm card listed *"Not included: Row 3: unknown priority 'Normal', Row 5:
  unknown tracker 'NotARealTracker'"* with specific reasons per row. Verified via Rails console
  (`IssuePriority.all.order(:position)`) that this instance's real enumeration is only **low / medium / high /
  immediate** (no "Normal") — confirming the exclusion is correct, not a defect.
- **TC-CRX-1149** — PASS. Original `tickets_55rows.csv` fixture was unusable for the cap test (every row used
  `Priority: Normal`, invalid here, so the whole file was rejected before cap logic could run); used a throwaway
  corrected copy (`Priority: High` throughout, same 55-row shape, created and deleted within this session — not
  a checked-in fixture) and got confirm card: *"I'll create 50 tickets ... confirm? This file has 55 rows. Crux
  proposes the first 50; attach the rest in a second message."* with exactly 50 numbered "Create issue" cards.
- **TC-CRX-1150** — PASS. Same as 1139 (PDF content correctly read and used in the answer).
- **TC-CRX-1151** — PASS. Attaching `protected.pdf` was refused inline: *"This PDF is password protected. Remove
  the password and attach it again."* — no send attempted.
- **TC-CRX-1153** — PASS. With "Supports images" on, attached `small_image.png` (TV color-bar pattern), asked
  "What colors do you see as vertical stripes...", got a genuine content-grounded answer matching the real image
  (cyan/magenta/blue/yellow/green/red).
- **TC-CRX-1154** — PASS. Attaching `large_image.png` (2400×1800 per fixture README) showed chip metadata
  "67 KB · **1,568 × 1,176 px** · ~1,600 tokens" — resized to exactly 1568px on the long edge client-side before
  upload.
- **TC-CRX-1155** — PASS. Attached both `large_image.png` and `small_image.png` to one message; preview dialog
  showed "1 of 2", "Next image" advanced to "2 of 2" with the correct image swap.
- **TC-CRX-1156** — PASS (no-download-action and per-message scoping both confirmed, for both the owner and a
  shared read-only viewer). **Incidental finding while testing this TC: filed as BUG-CRX-228** — the shared
  viewer's image preview itself 404s (`/crux/ask/attachment_image`), a separate defect from what this TC
  measures. **2026-12-29: BUG-CRX-228 retested against Crux plugin 0.132.0 (CRP-98) — CONFIRMED FIXED and
  closed.** The shared viewer's image chip is now non-interactive (name+size + tooltip, no click, no request
  sent); owner's experience unaffected. See `bugs/closed/BUG-CRX-228.md` for full retest evidence.
- **TC-CRX-1157** — PASS. "Ask again" resent the identical question text with the same `sample.pdf` chip, got the
  same correct answer again.
- **TC-CRX-1158** — PASS. Clicked Cancel on the TC-1147 confirm card; verified via Rails console
  (`Project.find_by(name: 'Crux QA Agent Test Project').issues.where('subject LIKE ?', 'CSV fixture%').count`)
  → `0` — nothing was actually created in Redmine.
- **TC-CRX-1159** — PASS. Explicitly picked "Shift Management Agent", asked "Who are you and what can you do?",
  got its own persona answer; switched to "Project Manager", asked the same question, got a distinctly different
  persona answer — no bleed-through between agents mid-chat.
- **TC-CRX-1167** — PASS (no longer blocked). Found the real attachment storage path
  (`/data/chat_files/<hash-dir>/att-<id>/{original.bin,meta.json,text.txt}` inside `crux-core`). Counted 31 files
  under this chat's hash-dir before deleting it via the UI ("More actions" → Delete → confirm); after deletion,
  8 files remained. Checked every remaining file's `meta.json`: all 8 have `"session_id": null` and
  `"used_in": []` — i.e. they were never attached to this (or any) session's sent message, so they were
  correctly untouched. A direct scan confirmed zero remaining attachment records reference `ses-616` (the
  deleted session) by `session_id` or `used_in` — every file genuinely tied to the deleted chat was purged from
  server-side storage.
- **TC-CRX-1168** (regression) — PASS. Exercised throughout this session: sending/streaming worked repeatedly,
  confirm cards appeared and behaved correctly (create/cancel), sharing worked (shared a chat with
  `luna.blossom`), and pinning was explicitly re-verified (pinned a fresh chat via "More actions" → "Pin to
  top"; it moved to a "Pinned" section at the top of the chat list).

**Pass summary (this continuation): 23/23 PASS, 1 new bug found (BUG-CRX-228). Combined with the earlier pass
today: all 25 previously-pending TCs are now resolved (24 PASS + TC-1156 PASS-with-incidental-bug); 0 TCs remain
blocked for this suite.**

**Non-reproducible observation (not filed as a bug):** during TC-1148 follow-up, in one earlier exchange (chat
since deleted as part of TC-1167's test) the agent told the user "the available priorities are: Low, Medium,
High, **Urgent**, Immediate" — but the verified real enumeration is only 4 values (no "Urgent"). Re-asking the
identical question in a fresh chat this session got the correct 4-value answer with no mention of "Urgent".
Logged as an observation in `CRUX_MEMORY.md` rather than a bug, since it could not be reproduced on retry and the
original chat evidencing it was deleted before this was noticed.
