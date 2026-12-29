# Test Cases — Redmineflux Helpdesk — Collaborators and hand over on a ticket

> Source: Production #134041 (HD-17). Written 2026-12-29 from the ticket descriptions, developer notes and earlier QA comments; not yet executed.

## Plugin
- Name: redmineflux_helpdesk
- Redmine version: 7.0 (local Docker, port 3019)
- Path: plugins/redmineflux_helpdesk_qa

---

### TC-HLP-540: Owner adds another agent as collaborator with a message

**User Role:** Agent (ticket owner)
**Priority:** High
**Precondition:** Support ticket owned by agent A; agent B is a project member whose role has View helpdesk.

**Steps:**
1. Open the ticket
2. In Collaborators click Add
3. Select agent B, enter a message, save

**Expected Result:**
- Success message names agent B
- Owner is unchanged
- B receives exactly one email containing the message; A receives none

---

### TC-HLP-541: Collaborator sees the ticket in Tickets I collaborate on and can note, log time and reply

**User Role:** Agent
**Priority:** High
**Precondition:** B is a collaborator on the ticket.

**Steps:**
1. Log in as B
2. Open Tickets I collaborate on
3. Open the ticket
4. Add an internal note, log time, reply to the customer

**Expected Result:**
- Ticket is listed with a correct count
- Note, time entry and reply are saved
- Assignee is still A

---

### TC-HLP-542: Reply by a non-collaborator does not take the ticket from its owner

**User Role:** Agent
**Priority:** High
**Precondition:** Ticket owned by A; agent C is not a collaborator.

**Steps:**
1. Log in as C
2. Reply to the customer

**Expected Result:**
- Reply is sent
- Assignee stays A

---

### TC-HLP-543: Reply on an unassigned ticket assigns it to the replying agent

**User Role:** Agent
**Priority:** Medium
**Precondition:** Ticket with no assignee (auto-assign off).

**Steps:**
1. Log in as an agent
2. Reply to the customer

**Expected Result:**
- Ticket is assigned to that agent

---

### TC-HLP-544: Customer never sees collaborators

**User Role:** Customer
**Priority:** High
**Precondition:** Ticket has collaborators.

**Steps:**
1. Log in as the customer
2. Open the ticket in My Helpdesk
3. Check the customer's emails

**Expected Result:**
- No Collaborators box, names list or ownership history anywhere
- No email mentions collaborators

---

### TC-HLP-545: Hand over without a note is refused

**User Role:** Agent (ticket owner)
**Priority:** High
**Precondition:** Ticket owned by A.

**Steps:**
1. Click Hand over
2. Select agent B, leave the note empty, submit

**Expected Result:**
- Refused with a message that the note is required
- Owner unchanged

---

### TC-HLP-546: Hand over with a note and Keep me on as a collaborator

**User Role:** Agent (ticket owner)
**Priority:** High
**Precondition:** Ticket with a running SLA, owned by A.

**Steps:**
1. Note the SLA deadlines
2. Hand over to B with a note and tick Keep me on as a collaborator

**Expected Result:**
- B is the assignee
- A is listed as collaborator
- SLA deadlines unchanged
- New owner, old owner and each collaborator get one email each

---

### TC-HLP-547: Ownership tab records every step

**User Role:** Agent
**Priority:** Medium
**Precondition:** A ticket that was assigned, got a collaborator and was handed over.

**Steps:**
1. Open the Ownership tab

**Expected Result:**
- Every assignment, add, remove, leave and hand over is listed with person, time and note

---

### TC-HLP-548: Manager adds and removes a collaborator; collaborator can leave

**User Role:** Helpdesk manager
**Priority:** Medium
**Precondition:** Ticket owned by A.

**Steps:**
1. As manager add collaborator B, then remove B
2. Add B again, log in as B and leave

**Expected Result:**
- Each action succeeds and is recorded
- Owner gets one email for each manager action
- No email to the owner for the owner's own add/remove

---

### TC-HLP-549: A plain collaborator cannot add, remove or hand over

**User Role:** Agent
**Priority:** High
**Precondition:** B is a collaborator, not owner, role without Manage helpdesk.

**Steps:**
1. Log in as B and open the ticket
2. Try the Add, remove and Hand over actions, also by direct request URL

**Expected Result:**
- Controls are not offered
- Direct request is refused (403) and nothing changes

---

### TC-HLP-550: Removed project member or locked user drops off the ticket

**User Role:** Administrator
**Priority:** Medium
**Precondition:** B is a collaborator.

**Steps:**
1. Lock B (or remove B from the project)
2. Open the ticket and the Ownership tab

**Expected Result:**
- B is no longer a collaborator
- The removal appears in the Ownership tab

---

### TC-HLP-551: Agent email reply from a mail client goes to the customer without quoted text

**User Role:** Agent (ticket owner)
**Priority:** High
**Precondition:** Mail server and email intake configured; agent received a ticket email.

**Steps:**
1. Reply from the mail client with new text above the quoted old mail
2. Run the email check

**Expected Result:**
- Reply shows in the Helpdesk conversation with only the new text
- Customer receives only the new text
- Ticket is not reopened and SLA is not restarted
