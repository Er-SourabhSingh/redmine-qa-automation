# Bug Report

- Bug ID: BUG-HLP-079
- Production Redmine Issue ID: #131237
- Title: BUG-HLP-079: Opening a second ticket-list filter dropdown does not close an already-open one — both overlap on screen
- Redmine version: 6.0-bookworm
- Plugin name: redmineflux_helpdesk
- Plugin version: development branch, commit 192b215
- Environment: Local Docker `helpdesk-redmine6` (localhost:3019)
- Browser: Chromium (Playwright MCP)
- User role: Admin
- Date: 2026-12-09

## Steps to reproduce

1. Open a project's Helpdesk Tickets list, click **Filters** to expand the filter panel (Status and Customer filters both present, each a multi-select dropdown).
2. Click the **Customer** filter's input to open its dropdown list.
3. Without closing it, click the **Status** filter's input (above it) to open its own dropdown.

## Expected result

- Opening the Status dropdown should close the already-open Customer dropdown (only one filter dropdown open at a time), exactly like clicking anywhere else outside a dropdown closes it.

## Actual result

- Both dropdowns stay open and visually overlap in the same screen area — the Status dropdown's own option list ("Any open status", ...) and the Customer dropdown's option list ("Alpha Customer", "Delta Customer", "Echo Customer", "NoProject Customer", "UITest CustomerOne", ...) render stacked on top of each other, overlapping the table header/rows below, exactly as the user reported and screenshotted.
- **Root cause, source-confirmed**: `assets/javascripts/multi-select-dropdown.js`. Each `MultiSelectDropdown` instance registers its own `document.addEventListener('click', ...)` to close itself when a click lands outside its own wrapper/dropdown (line ~181). But each instance's own search `<input>` click handler calls `e.stopPropagation()` first (line ~146-149: `this.input.addEventListener('click', (e) => { e.stopPropagation(); this.toggleDropdown(); })`). Clicking the Status input's own click handler stops the event from ever bubbling up to `document`, so the Customer dropdown's own document-level "click outside" listener never fires and it never closes. Every dropdown instance is independently unaware of any other instance, so two (or more) can be open at once whenever one input's own click handler intercepts the event before it reaches `document`.
- Confirmed this is *not* the originally-reported "a single dropdown overlays the table below it while open" behavior (that part is normal, intended floating-dropdown UX, closes correctly on outside click) — this is a distinct, narrower, genuinely broken interaction: two dropdowns open at once because opening one doesn't close the other.

## Evidence

### Screenshot

![User-reported overlap of Status and Customer dropdowns open simultaneously](../../screenshots/BUG-HLP-079/user-reported-overlap.png)
![Reproduced live - both dropdowns open and overlapping the table](../../screenshots/BUG-HLP-079/both-filter-dropdowns-open-simultaneously.png)

### Retest screenshot (fill after fix is verified)

![Retest result](../../screenshots/BUG-HLP-079/retest-yyyy-mm-dd-pass.png)

### Console / log

- Source: `assets/javascripts/multi-select-dropdown.js` — `input.addEventListener('click', (e) => { e.stopPropagation(); this.toggleDropdown(); })` (~line 146) stops the click from reaching the `document`-level "close on outside click" listener (~line 181-186) that every *other* already-open `MultiSelectDropdown` instance relies on to close itself.
- Live repro: Helpdesk QA Alpha ticket list, Filters panel, Customer dropdown opened first, then Status dropdown opened without closing Customer's — both remained visibly open and overlapping.

## Retest — 2026-12-09

- **Result: FIXED.** Dev fixed and pushed to `development` branch, commit `13475d0` (per production issue #131237 journal). User pulled `development` (192b215 → 6990d9b) on the host (`C:\helpdesk-redmine\plugins\redmineflux_helpdesk`, bind-mounted into the container), container restarted, retested live via Playwright MCP against `helpdesk-redmine6` (localhost:3019), admin role.
- Repro steps followed exactly as in "Steps to reproduce" above: opened Filters panel on Helpdesk QA Alpha's ticket list, clicked Customer filter input (its dropdown opened, confirmed via DOM — 12 customer checkbox items rendered), then without closing it clicked the Status filter input.
- **Observed**: opening the Status dropdown immediately closed the Customer dropdown — only the Status dropdown's checklist (Any open status / Any closed status / New / In Progress / Resolved / Feedback / Closed / Rejected / Waiting for Customer Response) remained in the accessibility tree; the Customer checklist was completely gone, no overlap.
- Also verified clicking outside (on the "Helpdesk Tickets" heading) closes the Status dropdown too — zero dropdown checklists remained visible afterward.
- Matches the dev's own "For QA" expectation verbatim. No regression observed elsewhere in the Filters panel.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): —
