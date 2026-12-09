# Bug Report

- Bug ID: BUG-HLP-078
- Production Redmine Issue ID: #130149
- Title: BUG-HLP-078: Saving a ticket reply triggers a spurious native "Leave site?" browser warning, because the reply form does a real full-page submit instead of AJAX
- Severity: Medium (confusing/alarming UX, not confirmed data loss — see retraction note below)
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
- Confirmed (see "Data-loss concern raised and retracted" below): the reply **does genuinely save** despite the warning — this is a confusing/alarming UX defect, not a data-loss defect.

## Actual result

- **Root cause, source-confirmed**: `rfSubmitInlineNote` (`lib/redmineflux_helpdesk/hooks/view_hooks.rb:614-639`) builds a real `<form>` from scratch and calls `form.submit()` — a genuine full-page POST/navigation, not an AJAX call (the code comment explains this choice: a shared `#inline-notes` box is reused on pages that don't all have a pre-existing issue form to hook into). Because the `#inline-notes` `<textarea>` has real typed content, Redmine **core**'s own generic protection (`app/assets/javascripts/application.js:925-936`, `$(document).on('change', 'textarea', ...)` + `window.onbeforeunload`) correctly — but unintentionally, in this case — sees a "changed, unsaved" textarea at the exact moment the plugin's own `form.submit()` fires its navigation, and shows the native "Leave site?" warning. The plugin never clears the textarea's "changed" flag (or detaches the handler) before submitting, so its own deliberate save looks indistinguishable from an accidental navigate-away to core's generic protection.
- Reproduced exactly as reported — ticket #41's full Support Level Mismatch → Continue Anyway path: the native dialog appears immediately after clicking Continue Anyway, before the reply is actually saved.
- **Data-loss concern raised and retracted**: in this session's Playwright-automated test, the reply appeared not to save after accepting the dialog (ticket history still showed only 2 notes). **Retested by the user directly in a real browser: after a manual page refresh, the reply note genuinely was saved.** This confirms the apparent "data loss" was an artifact of Playwright's own automated `beforeunload`-dialog handling in this session, not a real production data-loss risk — the POST does complete normally for a real user clicking "Leave". The bug is narrower and purely UX-level: the spurious native "Leave site?" warning itself, appearing on every reply save that has typed text, which is confusing/alarming to an agent even though the save does genuinely succeed.

## Evidence

### Screenshot

![User-reported native Leave site dialog during Reply, with attachments and Reply Note text visible](../../screenshots/BUG-HLP-078/user-reported-leave-site-dialog.png)

### Retest screenshot

![Retest result - no Leave site warning, reply saved cleanly](../../screenshots/BUG-HLP-078/retest-2026-12-09-pass.png)

## Retest — 2026-12-09 (dev commit 192b215 pulled)

**CONFIRMED FIXED.** Pulled commit `192b215` ("Stop the 'Leave site?' warning when saving a ticket reply"). Fix adds `$('textarea').blur().removeData('changed');` right before `form.submit()` in `rfSubmitInlineNote`, clearing the exact flag core's generic protection checks.

Retested live on ticket #41: typed a Reply Note, clicked Save, got the (unrelated, expected) Support Level Mismatch confirmation, clicked Continue Anyway — **no native "Leave site?" dialog appeared this time**, only the normal flow completed. Confirmed the reply genuinely saved: ticket history gained a new note #3 ("Redmine Admin, less than a minute ago") that wasn't there before.

### Console / log

- Source: `lib/redmineflux_helpdesk/hooks/view_hooks.rb:614-639` (`rfSubmitInlineNote`, genuine `form.submit()`); core generic warning at `app/assets/javascripts/application.js:925-936`.
- Live repro: ticket #41 (Helpdesk QA Alpha), Reply Note typed, Support Level Mismatch → Continue Anyway → native "Leave site?" dialog fires. Server access log showed no POST to the issue's update endpoint after the dialog was accepted; ticket history remained at 2 notes (no 3rd note from this reply).

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): —
