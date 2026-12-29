# Test Cases — Redmineflux Helpdesk — Auto-assignment of new customer tickets

> Source: Production #134040 (HD-16). The team queue part was replaced by group hand over (HD-19, see HELPDESK_GROUPS_ON_TICKET.md). Written 2026-12-29 from the ticket descriptions, developer notes and earlier QA comments; not yet executed.

## Plugin
- Name: redmineflux_helpdesk
- Redmine version: 7.0 (local Docker, port 3019)
- Path: plugins/redmineflux_helpdesk_qa

---

### TC-HLP-563: New customer tickets go round-robin to Level 1 and the SLA starts at once

**User Role:** Customer
**Priority:** High
**Precondition:** Level 1 with 3 agents, Level 2 with 2; Auto-assign new customer tickets on (default).

**Steps:**
1. Create three tickets in My Helpdesk
2. Open each as agent

**Expected Result:**
- Assigned to the 3 L1 agents in turn
- SLA start equals creation time
- Each agent gets one email

---

### TC-HLP-564: Private auto-assign note is visible to agents only

**User Role:** Customer
**Priority:** High
**Precondition:** An auto-assigned ticket.

**Steps:**
1. Open the ticket as agent, then as its customer

**Expected Result:**
- Agent sees Auto-assigned to ... note
- Customer does not
- The note does not count as first response

---

### TC-HLP-565: Email and API tickets are auto-assigned the same way

**User Role:** Agent
**Priority:** High
**Precondition:** Mail intake and REST API configured.

**Steps:**
1. Send an email from a known customer
2. Create a customer ticket through the API

**Expected Result:**
- Both assigned by the same rule; one email to the assignee

---

### TC-HLP-566: Locked agents are skipped

**User Role:** Administrator
**Priority:** Medium
**Precondition:** Lock one or two L1 agents.

**Steps:**
1. Create tickets

**Expected Result:**
- Only active agents receive tickets

---

### TC-HLP-567: Fewest open tickets picks the least loaded agent

**User Role:** Helpdesk manager
**Priority:** Medium
**Precondition:** L1 agents with different open counts.

**Steps:**
1. Set How to pick an agent to Fewest open tickets
2. Create a ticket

**Expected Result:**
- Goes to the agent with fewest open tickets; note says fewest open tickets

---

### TC-HLP-568: No active agent falls back to the next level, then default assignee

**User Role:** Helpdesk manager
**Priority:** Medium
**Precondition:** All L1 agents locked.

**Steps:**
1. Open the support level list
2. Create a ticket
3. Then leave no agent in any level and create another

**Expected Result:**
- L1 shows No active agent
- First ticket goes to L2
- Second goes to the project default assignee, else unassigned

---

### TC-HLP-569: Assignee chosen by staff is kept

**User Role:** Agent
**Priority:** Medium
**Precondition:** Auto-assign on.

**Steps:**
1. Create a ticket as agent with a chosen assignee

**Expected Result:**
- Chosen assignee kept; no auto-assign note

---

### TC-HLP-570: Switching auto-assign off leaves tickets unassigned

**User Role:** Helpdesk manager
**Priority:** Medium
**Precondition:** None.

**Steps:**
1. Untick Auto-assign new customer tickets
2. Create a customer ticket

**Expected Result:**
- Ticket stays unassigned

---

### TC-HLP-571: Level saved with None (Last Level) keeps escalation off; no Team queue option

**User Role:** Helpdesk manager
**Priority:** Low
**Precondition:** Level with None (Last Level).

**Steps:**
1. Edit and save without changes
2. Check the support level options

**Expected Result:**
- Still None (Last Level)
- No Team queue, Release to queue or Move to another team
