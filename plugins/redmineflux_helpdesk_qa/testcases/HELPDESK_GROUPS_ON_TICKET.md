# Test Cases — Redmineflux Helpdesk — Group collaborators and hand over to a group

> Source: Production #134305 (HD-19). Written 2026-12-29 from the ticket descriptions, developer notes and earlier QA comments; not yet executed.

## Plugin
- Name: redmineflux_helpdesk
- Redmine version: 7.0 (local Docker, port 3019)
- Path: plugins/redmineflux_helpdesk_qa

---

### TC-HLP-552: Add list shows Groups first with the member count, then People

**User Role:** Agent (ticket owner)
**Priority:** Medium
**Precondition:** Group G (2 workers) is a project member; its role has Work on Helpdesk tickets as a collaborator.

**Steps:**
1. Open a ticket
2. Collaborators, Add

**Expected Result:**
- Groups listed first as G (2), People after
- Text states how many people get an email

---

### TC-HLP-553: Adding a group shows one chip and emails each member once

**User Role:** Agent (ticket owner)
**Priority:** High
**Precondition:** As above.

**Steps:**
1. Add group G

**Expected Result:**
- One chip G (2); hover shows member names
- Each member gets one email
- Owner and actor get none
- Owner unchanged

---

### TC-HLP-554: Group membership changes take effect immediately

**User Role:** Administrator
**Priority:** High
**Precondition:** G is a collaborator on the ticket.

**Steps:**
1. Add user D to the group and open the ticket as D
2. Remove D from the group and open it again

**Expected Result:**
- D can work on the ticket while a member
- D cannot after removal

---

### TC-HLP-555: Hand over to a group requires a note and leaves the ticket waiting

**User Role:** Agent (ticket owner)
**Priority:** High
**Precondition:** Ticket with running SLA owned by A.

**Steps:**
1. Hand over to group G without a note
2. Repeat with a note

**Expected Result:**
- Without note: refused
- With note: no assignee, Waiting for G since ... shown, Ownership tab shows Handed over to a group, SLA deadlines unchanged, each member gets one email

---

### TC-HLP-556: Group member takes the waiting ticket

**User Role:** Agent
**Priority:** High
**Precondition:** Ticket waiting for G.

**Steps:**
1. Log in as a member of G
2. Open My groups' queue
3. Click Take it

**Expected Result:**
- Ticket was listed with Take it
- Member becomes owner with a confirmation
- Waiting line disappears

---

### TC-HLP-557: Two members click Take it at the same moment

**User Role:** Agent
**Priority:** High
**Precondition:** Ticket waiting for G; two members have it open.

**Steps:**
1. Both click Take it

**Expected Result:**
- Exactly one becomes owner
- The other is told who took it
- One ownership entry only

---

### TC-HLP-558: Non-member sees the waiting line but cannot take; manager can

**User Role:** Agent
**Priority:** High
**Precondition:** Ticket waiting for G.

**Steps:**
1. As agent outside G open the ticket and also send the take request directly
2. As Helpdesk manager open it

**Expected Result:**
- Non-member: no Take it; direct request refused
- Manager: Take it available

---

### TC-HLP-559: My groups' queue, Waiting for filter and Queue column

**User Role:** Agent
**Priority:** Medium
**Precondition:** Tickets waiting for G.

**Steps:**
1. Open the ticket list
2. Use My groups' queue, the Waiting for filter and the Queue column

**Expected Result:**
- Each shows the correct tickets and group name; Take it works from the row

---

### TC-HLP-560: Managers get one email when nobody takes the ticket for 30 minutes

**User Role:** Helpdesk manager
**Priority:** Medium
**Precondition:** Ticket waiting for G; Sidekiq running.

**Steps:**
1. Wait more than 30 minutes (SLA monitor runs every 2 minutes)
2. Wait for further monitor runs

**Expected Result:**
- Managers get exactly one email
- No second email
- Ticket is not auto-assigned

---

### TC-HLP-561: Deleting a group that a ticket is waiting for does not break the ticket

**User Role:** Administrator
**Priority:** Medium
**Precondition:** Test group with a waiting ticket.

**Steps:**
1. Delete the group
2. Open the ticket, its Ownership tab and the ticket lists

**Expected Result:**
- All pages load without error
- History remains readable

---

### TC-HLP-562: Customer sees no group information and Hand over list offers only eligible people

**User Role:** Customer
**Priority:** High
**Precondition:** Ticket waiting for G.

**Steps:**
1. As customer open the ticket and check emails
2. As owner open the Hand over list

**Expected Result:**
- Customer: no group, names, waiting line or email about it
- List offers only groups and users who can work Helpdesk tickets (QA on #134305 saw a user with no Helpdesk permission offered; confirm)
