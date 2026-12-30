# BUG-HLP-082

- Bug ID: BUG-HLP-082
- Production Redmine Issue ID: #134497 (ztflux), linked to Testcase #134489 in Run #773
- Title: Hand over offers and accepts users who have no Helpdesk permission
- Severity: Medium
- Redmine version: 7.0 (local Docker, port 3019)
- Plugin name: redmineflux_helpdesk
- Plugin version: branch `development` @ d2835847 (2026-12-29)
- Environment: local Docker (compose project helpdesk-qa-r7), default theme
- Browser: Chromium (Playwright)
- User role: Administrator / ticket owner (any user who may hand over)
- Date: 2026-12-29
- Related production ticket: #134305 (HD-19), #134041 (HD-17)
- Found by: automated suite, `TC-HLP-562` in `automation/tests/HELPDESK_GROUPS_ON_TICKET.spec.ts`

## Steps to reproduce

1. Add a user to a project with a role that has no Helpdesk permission (here: Sage Willow, role `Reporter`).
2. As admin open a Helpdesk ticket of that project that is owned by an agent.
3. In the Collaborators box select **Hand over** and open the **New owner** list.
4. Choose that user, write a note and select **Hand over**.
5. Log in as that user and open the ticket.

## Expected result

- The list offers only people who can work on Helpdesk tickets (the plugin documentation says Hand over moves the ticket "to another agent"), the same way the **Add** list and the group entries are filtered.

## Actual result

- The list offers every assignable project member, including the `Reporter` user with no Helpdesk permission.
- The hand over succeeds and that user becomes the owner.
- The new owner sees no Collaborators box and no Helpdesk project menu, so they cannot hand the ticket back or work on it as an agent.

## Evidence

### Screenshot

![Hand over list offers the Reporter user Sage Willow](../../screenshots/BUG-HLP-082/handover-list-offers-reporter.png)

![Ticket owned by the Reporter user after the hand over](../../screenshots/BUG-HLP-082/ticket-owned-by-reporter.png)

### Console / log

- Code: `lib/redmineflux_helpdesk/collaborators.rb`, `owner_candidates` filters on assignable, active, not a customer and visible only. `eligible?` and `owner_group_candidates` apply a stricter check.
- QA raised the same question on #134305 (29 Dec, "is that intended?"). The developer has not answered yet, so confirm the intent before fixing.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate):
