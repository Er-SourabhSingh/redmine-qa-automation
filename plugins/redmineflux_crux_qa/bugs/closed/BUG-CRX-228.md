# Bug Report Template

- Bug ID: BUG-CRX-228
- Production Redmine Issue ID: #134380 (ztflux, assigned to Prashant Chaurasia)
- Title: Attached images 404 ("This image could not be shown.") when viewed by a user the chat was shared with
- Redmine version: 6.0-bookworm
- Plugin name: redmineflux_crux
- Plugin version: redmineflux-crux b7d4a02 (0.130.0), redmineflux-crux-core 7476bce (1.16.0)
- Environment: Local Docker stack, localhost:3021
- Browser: Chromium (Playwright MCP)
- User role: Non-admin ("Manager" via project role) — read-only chat recipient
- Date: 2026-12-28

## Steps to reproduce

1. As `admin`, in Ask Crux (`/crux/ask`), start a chat and attach one or more images (e.g. `small_image.png`,
   `large_image.png`) to a message, then send it — the images render normally for `admin` (the owner), both
   inline as chips and in the full-window preview ("Preview `<filename>`" → dialog shows the actual image, no
   console errors).
2. Share the chat with another user (Share → enter username → Share) — confirmed "Shared read-only — they can
   view this conversation, but can never send, rename, or share it further."
3. Sign out of `admin`, sign in as the user the chat was shared with (`luna.blossom`).
4. Open the shared chat (same `?session=<id>` URL). The message text, file-attachment chips (PDF/CSV chips) and
   all answer text render correctly for her too.
5. Click any image chip's "Preview `<filename>`" button.

## Expected result

- The image preview dialog should show the actual image, the same as it does for the chat's owner — a shared,
  read-only viewer is explicitly supported for viewing the conversation (confirmed working for text, PDF/CSV
  chips, and all answer content in this same chat), and nothing in the "Share this chat" dialog's copy
  ("view this conversation") carves out images as an exception.

## Actual result

- The preview dialog opens but shows the placeholder text **"This image could not be shown."** instead of the
  image, for every image in the chat (reproduced for both `large_image.png` and `small_image.png`, in both the
  single-image message and the two-image message). The browser console shows:
  `Failed to load resource: the server responded with a status of 404 (Not Found) @
  http://localhost:3021/crux/ask/attachment_image`
- Re-verified as `admin` (the owner) immediately after: the same dialog, same images, loads the image correctly
  with zero console errors — isolating the failure to the shared/non-owner viewer specifically, not a general
  regression of the preview feature.

## Evidence

### Screenshot

![Bug evidence](../../screenshots/BUG-CRX-228/shared-image-404.png)

### Retest screenshot (2026-12-29 — PASS)

![Retest result](../../screenshots/BUG-CRX-228/retest-2026-12-29-pass.png)

### Console / log

- `Failed to load resource: the server responded with a status of 404 (Not Found) @
  http://localhost:3021/crux/ask/attachment_image` — logged twice, once per image, each time the shared viewer
  opened a preview. Zero console errors for the same action as the owner.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): —

## Notes

- Found live while executing TC-CRX-1156 ("A user sees only their own uploaded images in preview, and there is
  no download action") for production tickets #133301/#134309. The no-download-action half of TC-1156 passes
  (confirmed for both the owner and the shared viewer); this 404 is a separate, incidental finding surfaced by
  the same test setup (sharing the chat to check the preview dialog from a second account).
- Likely root cause shape: `/crux/ask/attachment_image` appears to authorize the request against the
  **requesting user's own session/ownership** of the attachment rather than against "does this user have read
  access to the chat session that references this attachment" — the same access check that already correctly
  lets a shared viewer read the chat's text, PDF content and CSV content.

## Retest (2026-12-29) — FIXED, confirmed PASS

- **Fix (Crux plugin 0.132.0, CRP-98)**, per developer Prashant Chaurasia's analysis: by design, an attached
  file (including an image) can only be opened by the person who attached it — the server was correctly
  declining the image for the shared viewer all along. The actual defect was that the page still offered the
  shared viewer UI actions they could never use (image preview, "Use again", "Ask again"/"Keep", a pending
  confirm card's Confirm/Cancel, the `+` attach button, and the agent picker). The fix disables/relabels all of
  these for a shared (read-only) viewer instead of letting them trigger a doomed request.
- **Pulled to the exact commits from the developer's journal** and rebuilt the stack:
  - `redmineflux-crux` (plugin): `b7d4a02` → `0ce3436` (0.130.0 → **0.132.0**, CRP-97/CRP-98)
  - `redmineflux-crux-core`: `7476bce` → `22d0656` (1.16.0 → **1.17.0**, CRC-152 — unrelated ticket released
    alongside, confirm-card changes)
  - `redmineflux-mcp` (`crux_development`): `f042f62` → `2351858` (1.12.0 → **1.12.1**, RMCP-072)
  - Applied via `docker compose restart redmine` (plugin live-mounted) + `docker compose build crux-core mcp &&
    docker compose up -d --force-recreate crux-core mcp`; verified post-rebuild versions (`crux-core` → 1.17.0,
    `mcp` → 1.12.1) and all 5 containers healthy.
- **Re-executed the exact original repro**: as `admin`, attached `small_image.png` to a new chat and asked about
  its content (confirmed the model still genuinely describes the image correctly — no regression to content
  use), previewed it successfully (dialog shows the real image, zero console errors), shared the chat with
  `luna.blossom`, then signed in as her and opened the same chat.
- **Result as the shared viewer (`luna.blossom`)**: the image chip now shows only `small_image.png — 5 KB` with
  tooltip "Only the person who attached this file can open it" — it is no longer a clickable "Preview" button,
  so no preview request is ever sent. **Zero console errors for the entire session** (confirmed via
  `browser_console_messages` across the whole navigation history, not just post-click) — the
  `/crux/ask/attachment_image` 404 is gone. The assistant's answer under "Keep"/"Ask again" shows only "Copy".
  The composer's `+` button, text box, agent picker and Send are all disabled with "Read-only — shared session".
- **Result as the owner (`admin`), re-verified immediately after**: the same chat's image chip is still a live
  "Preview small_image.png" button (dialog loads the real image, zero errors), and Copy/Keep/Ask again are all
  still present and enabled — confirming the change is correctly scoped to the shared viewer only, with no
  regression to the owner's own experience.
- **Verdict: PASS.** The originally reported defect (404 + broken preview for a shared viewer) is resolved, and
  the fix's broader scope (confirm-card/agent-picker/+-button disabling for a shared viewer) matches the
  developer's own described expected result.

## Closed (2026-12-29)

- Production issue #134380 synced: status In QA → Done, % done 90 → 100, with a closing note summarizing this
  retest. Local bug file moved from `bugs/open/` to `bugs/closed/` per CLAUDE.md §5/§12.
