# Bug Report

- Bug ID: BUG-HLP-078
- Production Redmine Issue ID: <!-- filled after report_defect is approved and executed -->
- Title: BUG-HLP-078: Saving a ticket reply triggers a spurious native "Leave site?" browser warning, because the reply form does a real full-page submit instead of AJAX
- Redmine version: 6.0-bookworm
- Plugin name: redmineflux_helpdesk
- Plugin version: development branch, commit b7c71e6
- Environment: Local Docker `helpdesk-redmine6` (localhost:3019)
- Browser: Chromium (Playwright MCP)
- User role: Admin
- Date: 2026-11-30

## Steps to reproduce

1. Open any ticket (full page or the list's side panel), click **Reply**.
2. Type any text into the Reply Note box.
3. Click **Save**. If the replying agent doesn't hold the ticket's required Support Level, a "Support Level Mismatch" confirmation appears first — click **Continue Anyway**.
4. Observe the browser's own native "Leave site? Changes you made may not be saved." dialog appearing at this point — during what is otherwise a normal, intentional Save action, not an accidental navigation away from the page.

## Expected result

- Clicking Save (and, where shown, Continue Anyway) should submit the reply directly with no extra native browser prompt. A "did you want to leave?" warning should only ever appear if the agent tries to navigate away *without* saving a typed note — never as a side effect of the Save action itself.

## Actual result

- **Root cause, source-confirmed**: `rfSubmitInlineNote` (`lib/redmineflux_helpdesk/hooks/view_hooks.rb:614-639`) builds a real `<form>` from scratch and calls `form.submit()` — a genuine full-page POST/navigation, not an AJAX call (the code comment explains this choice: a shared `#inline-notes` box is reused on pages that don't all have a pre-existing issue form to hook into). Because the `#inline-notes` `<textarea>` has real typed content, Redmine **core**'s own generic protection (`app/assets/javascripts/application.js:925-936`, `$(document).on('change', 'textarea', ...)` + `window.onbeforeunload`) correctly — but unintentionally, in this case — sees a "changed, unsaved" textarea at the exact moment the plugin's own `form.submit()` fires its navigation, and shows the native "Leave site?" warning. The plugin never clears the textarea's "changed" flag (or detaches the handler) before submitting, so its own deliberate save looks indistinguishable from an accidental navigate-away to core's generic protection.
- Reproduced exactly as reported — ticket #41's full Support Level Mismatch → Continue Anyway path: the native dialog appears immediately after clicking Continue Anyway, before the reply is actually saved.
- **Observed in this session's Playwright-automated test (flagging for developer verification in a real browser, not asserted as fully confirmed)**: after accepting ("Leave") the native dialog, the reply was never actually saved — the ticket's journal/history still showed only the 2 original notes, not a 3rd one, and the Redmine server log showed no incoming request for the submission at all. Whether a real human clicking "Leave" in an actual browser (rather than Playwright's automated dialog handling) experiences the same silent data loss, or whether the POST completes normally as ordinary browser `beforeunload`-then-proceed semantics would suggest, needs separate confirmation — but the spurious warning itself, on every reply with typed text, is confirmed and is the core, definite part of this bug regardless of that open question.

## Evidence

### Screenshot

![User-reported native Leave site dialog during Reply, with attachments and Reply Note text visible](../../screenshots/BUG-HLP-078/user-reported-leave-site-dialog.png)

### Retest screenshot (fill after fix is verified)

![Retest result](../../screenshots/BUG-HLP-078/retest-yyyy-mm-dd-pass.png)

### Console / log

- Source: `lib/redmineflux_helpdesk/hooks/view_hooks.rb:614-639` (`rfSubmitInlineNote`, genuine `form.submit()`); core generic warning at `app/assets/javascripts/application.js:925-936`.
- Live repro: ticket #41 (Helpdesk QA Alpha), Reply Note typed, Support Level Mismatch → Continue Anyway → native "Leave site?" dialog fires. Server access log showed no POST to the issue's update endpoint after the dialog was accepted; ticket history remained at 2 notes (no 3rd note from this reply).

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): —
