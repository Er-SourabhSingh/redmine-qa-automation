# BUG-HLP-083 — Customer's ticket description is silently dropped by the Helpdesk API

- Bug ID: BUG-HLP-083
- Production Redmine Issue ID: #134498 (ztflux), standalone, not linked to a run
- Title: Customer's ticket description is silently dropped by the Helpdesk API
- Redmine version: 7.0
- Plugin name: redmineflux_helpdesk
- Plugin version: development @ d2835847
- Environment: local Docker, http://localhost:3019
- Browser: none (REST API)
- User role: Helpdesk customer
- Severity: Medium
- Date: 2026-12-30

## Steps to reproduce

1. Take the API key of a Helpdesk customer (`alpha.customer`).
2. `POST /helpdesk/api/v1/tickets` with `project_id`, `subject` and `description`.
3. Read the response, or open the new ticket.

## Expected result

- The ticket is created with the description the customer sent.

## Actual result

- `201 Created`, but `"description": null`. No error or warning. The same customer's ticket created on the portal keeps its description.

## Evidence

No screenshot: API call. Response for ticket #158: `{"data":{"id":158,"subject":"QA mcp565 by helpdesk API","description":null, ...}}` with HTTP 201.

Cause seen in code: `app/controllers/api/v1/tickets_controller.rb`, `ticket_write_params` permits only `subject` and `uploads` for a customer. The comment above that line says "A customer describes their problem".

Found while testing TC-HLP-565 (Claude, Playwright MCP session with API calls). Not part of the nine tickets' acceptance criteria.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): —
