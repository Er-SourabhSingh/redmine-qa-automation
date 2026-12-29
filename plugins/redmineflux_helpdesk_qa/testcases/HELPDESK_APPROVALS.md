# Test Cases — Redmineflux Helpdesk — Multi-step approvals

> Source: Production #134039 (HD-15). Written 2026-12-29 from the ticket descriptions, developer notes and earlier QA comments; not yet executed.

## Plugin
- Name: redmineflux_helpdesk
- Redmine version: 7.0 (local Docker, port 3019)
- Path: plugins/redmineflux_helpdesk_qa

---

### TC-HLP-572: Create an approval schema and link it to a ticket type

**User Role:** Administrator
**Priority:** High
**Precondition:** None.

**Steps:**
1. Helpdesk Settings, Approval Schemas: create level 1 (a role, any one) and level 2 (two users, all)
2. Project Helpdesk Settings, Approvals: link to Support

**Expected Result:**
- Schema saves (up to 5 levels) and is linked

---

### TC-HLP-573: Request approval puts the ticket in Awaiting approval and pauses the SLA

**User Role:** Agent
**Priority:** High
**Precondition:** Linked schema; role has Request ticket approval.

**Steps:**
1. Click Request approval

**Expected Result:**
- Status Awaiting approval
- SLA paused
- Each level 1 approver gets one email

---

### TC-HLP-574: Level by level approval returns the ticket to In Progress

**User Role:** Agent
**Priority:** High
**Precondition:** Pending approval.

**Steps:**
1. Level 1 approver approves from the Approver Dashboard
2. Both level 2 users approve one after the other

**Expected Result:**
- Badge count correct
- Level 2 starts only after level 1
- All-must level waits for both
- Then In Progress and SLA resumes

---

### TC-HLP-575: Reject needs a reason and Request again starts cycle 2

**User Role:** Agent
**Priority:** High
**Precondition:** Pending approval.

**Steps:**
1. Reject without reason
2. Reject with reason
3. Request again

**Expected Result:**
- Empty reason refused
- Previous status and assignee restored, reason shown
- Cycle 2 starts

---

### TC-HLP-576: Requester cannot approve their own request

**User Role:** Agent
**Priority:** High
**Precondition:** Requester is also a level 1 approver.

**Steps:**
1. Request approval and look for Approve; also try a direct request

**Expected Result:**
- No Approve button and direct request refused
- If nobody else is on the level an administrator decides

---

### TC-HLP-577: Customer reply, reassignment and close attempt while waiting

**User Role:** Agent
**Priority:** High
**Precondition:** Pending approval.

**Steps:**
1. Reply as customer
2. Reassign
3. Try to close by every route (edit, bulk edit, API)

**Expected Result:**
- SLA stays paused
- Closing is refused with a message that says why
- Approval keeps running

---

### TC-HLP-578: Withdraw by requester, manager or admin only

**User Role:** Agent
**Priority:** Medium
**Precondition:** Pending approval.

**Steps:**
1. Check as an unrelated colleague
2. Withdraw as requester

**Expected Result:**
- Colleague has no Withdraw and direct request is refused
- Ticket returns to earlier status

---

### TC-HLP-579: Moving the ticket to Awaiting approval with Edit starts the approval

**User Role:** Agent
**Priority:** High
**Precondition:** Fresh install, default migration only.

**Steps:**
1. Edit a Support ticket and set status Awaiting approval

**Expected Result:**
- Status is offered by workflow
- Approval starts (QA on #134039 found the status not offered at all; confirm)

---

### TC-HLP-580: Status change without a schema is refused

**User Role:** Agent
**Priority:** Medium
**Precondition:** Ticket type with no schema; workflow allows Awaiting approval.

**Steps:**
1. Set status to Awaiting approval

**Expected Result:**
- Refused with a clear message

---

### TC-HLP-581: Pick approvers for one ticket

**User Role:** Agent
**Priority:** Medium
**Precondition:** Role has Pick approvers for a ticket.

**Steps:**
1. Pick two people in order
2. They approve

**Expected Result:**
- 1 to 4 approvers accepted
- Decisions required in order
- Not offered without the permission

---

### TC-HLP-582: Start automatically creates the approval for a new ticket

**User Role:** Customer
**Priority:** Medium
**Precondition:** Schema linked with Start automatically.

**Steps:**
1. Create a ticket of that type

**Expected Result:**
- Ticket is created already awaiting approval; level 1 emailed

---

### TC-HLP-583: Approval column, My approval requests and audit log with CSV export

**User Role:** Helpdesk manager
**Priority:** Medium
**Precondition:** Some approvals exist.

**Steps:**
1. Open ticket list, My approval requests, audit log, Export CSV

**Expected Result:**
- Data and filters correct
- CSV matches the screen

---

### TC-HLP-584: Customer sees only the status

**User Role:** Customer
**Priority:** High
**Precondition:** Pending and rejected approvals.

**Steps:**
1. Open the ticket in My Helpdesk and check emails

**Expected Result:**
- A status is shown
- No approver names, comments or approval controls

---

### TC-HLP-585: Approval permissions are enforced by direct URL

**User Role:** Agent
**Priority:** High
**Precondition:** Agent role without View ticket approvals / Request ticket approval.

**Steps:**
1. Try the schema page, audit log, request and decide URLs; repeat for a customer

**Expected Result:**
- All refused and nothing changes (schema and audit pages: 403; request/decide by staff without the permission: redirect with an error message)

---

### TC-HLP-586: A schema edit does not change a running approval

**User Role:** Administrator
**Priority:** Low
**Precondition:** Pending approval.

**Steps:**
1. Edit the schema

**Expected Result:**
- Running request keeps its original levels
