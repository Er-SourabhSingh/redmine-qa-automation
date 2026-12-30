# Test Cases — Redmineflux Helpdesk — Routing rules

> Source: Production #134040 (HD-16), developer comment of 2026-12-29 13:06 UTC and the `development` code at e31b2c70.
> Written 2026-12-30.

## Plugin
- Name: redmineflux_helpdesk
- Redmine version: 7.0 (local Docker, port 3019)
- Path: plugins/redmineflux_helpdesk_qa

## Common precondition
Project `helpdesk-qa-alpha`; groups `QA Telecom` and `QA Help Desk`, both project members with at least one working
member; products `QA Voice` and `QA Data`; customer `alpha.customer` in `QA Customer Org`; Level 1 agents present.
Steps are numbered in each case; "Manager" means a user with Manage helpdesk.

---

### TC-HLP-623: Manager creates a rule from the Routing rules tab

**User Role:** Manager
**Priority:** High

**Steps:**
1. Project Helpdesk, Settings, Routing rules
2. New routing rule: name, Product = QA Voice, Group = QA Telecom (number of working members shown), save

**Expected Result:**
- The rule is listed with order, name, condition, group with count and Active ticked

---

### TC-HLP-624: A rule without any condition is refused

**User Role:** Manager
**Priority:** Medium

**Steps:**
1. New routing rule with every condition on Any and a group chosen, save

**Expected Result:**
- Refused with "Set at least one condition"; nothing saved

---

### TC-HLP-625: Test the rules shows the matching rule and saves nothing

**User Role:** Manager
**Priority:** Medium

**Steps:**
1. Test the rules with Product = QA Voice
2. Test the rules with a product that has no rule

**Expected Result:**
- 1 names the rule and QA Telecom; 2 says no rule matches
- No ticket is created and no email is sent

---

### TC-HLP-626: A matching customer ticket waits for the team

**User Role:** Customer, then agent
**Priority:** High

**Steps:**
1. As customer create a ticket with Product = QA Voice
2. Open it as admin

**Expected Result:**
- No assignee; "Waiting for QA Telecom"; SLA started
- Private note "Routed to group ..."; Ownership tab "Routed to a group"
- Each working member gets exactly one email

---

### TC-HLP-627: The customer sees nothing about routing

**User Role:** Customer
**Priority:** High

**Steps:**
1. Open the routed ticket in My Helpdesk and check the customer's emails

**Expected Result:**
- No group, member, rule, note or waiting line anywhere

---

### TC-HLP-628: A team member takes the routed ticket

**User Role:** Agent (member of the group)
**Priority:** High

**Steps:**
1. Open the routed ticket and click Take it

**Expected Result:**
- The member becomes owner; Ownership tab shows "Taken by a member"

---

### TC-HLP-629: A ticket that matches no rule is auto-assigned as before

**User Role:** Customer
**Priority:** High

**Steps:**
1. Create a ticket with a product that has no rule

**Expected Result:**
- Assigned to a Level 1 agent; no waiting line; no routing note

---

### TC-HLP-630: First matching rule wins and moving a rule changes the result

**User Role:** Manager
**Priority:** High

**Steps:**
1. Two rules for QA Voice, to QA Telecom first and QA Help Desk second
2. Create a ticket
3. Move the second rule up and create another ticket

**Expected Result:**
- First ticket waits for QA Telecom, second for QA Help Desk

---

### TC-HLP-631: A switched-off rule is not used

**User Role:** Manager
**Priority:** Medium

**Steps:**
1. Untick Active on the only matching rule
2. Create a matching ticket

**Expected Result:**
- Ticket is auto-assigned to a Level 1 agent

---

### TC-HLP-632: A rule whose team has no working member is skipped with a warning

**User Role:** Manager
**Priority:** Medium

**Steps:**
1. Remove all members from the team of a rule
2. Open the Routing rules tab, use Test the rules, create a matching ticket

**Expected Result:**
- The list shows a warning; the dry run says the rule would be skipped; the ticket is auto-assigned

---

### TC-HLP-633: Organization rule matches the customer's own tickets only

**User Role:** Customer, then staff
**Priority:** Medium

**Steps:**
1. Rule: Organization = QA Customer Org
2. Create a ticket as the customer
3. Create a ticket as an agent

**Expected Result:**
- 2 waits for the team; 3 does not (the author is staff)

---

### TC-HLP-634: An assignee chosen by the creator is not routed

**User Role:** Agent
**Priority:** High

**Steps:**
1. With a ticket-type rule for Support, create a ticket as staff with a chosen assignee
2. Create a ticket in a category that has a default assignee

**Expected Result:**
- Both keep the assignee; no waiting line

---

### TC-HLP-635: Routing works when auto-assign is switched off

**User Role:** Manager
**Priority:** Medium

**Steps:**
1. Untick Auto-assign new customer tickets
2. Create a matching ticket and one that matches no rule

**Expected Result:**
- The first waits for the team; the second stays unassigned
- The tab says tickets that no rule matches stay unassigned

---

### TC-HLP-636: Email and API tickets are routed too

**User Role:** Customer
**Priority:** High

**Steps:**
1. With an organization rule, send an email from the customer
2. Create a ticket through the Helpdesk API with the customer's key

**Expected Result:**
- Both wait for the team

---

### TC-HLP-637: API ticket with a product follows the product rule

**User Role:** Customer
**Priority:** Medium

**Steps:**
1. POST /helpdesk/api/v1/tickets with rf_product_id of QA Voice

**Expected Result:**
- The ticket waits for the rule's team

---

### TC-HLP-638: Edit and delete a rule

**User Role:** Manager
**Priority:** Medium

**Steps:**
1. Edit the rule: change name and group, save
2. Delete the rule and confirm

**Expected Result:**
- Changes shown in the list; after delete the rule is gone and existing tickets keep their state

---

### TC-HLP-639: Only Helpdesk managers can see or change rules

**User Role:** Agent without Manage helpdesk, customer
**Priority:** High

**Steps:**
1. Open the new-rule URL and call the routing rules API as each

**Expected Result:**
- Refused (403); nothing changes

---

### TC-HLP-640: Routing rules through the REST API

**User Role:** Admin
**Priority:** Medium

**Steps:**
1. Create, list, switch off and delete a rule with the API

**Expected Result:**
- 201, listed, active false, deleted; a rule without condition is 422

---

### TC-HLP-641: A deleted product does not break the list

**User Role:** Manager
**Priority:** Low

**Steps:**
1. Delete the product a rule uses, open the Routing rules tab

**Expected Result:**
- The tab loads and warns that the rule never matches

---

### TC-HLP-642: Routing rules tab on a phone width

**User Role:** Manager
**Priority:** Low

**Steps:**
1. Open the tab at 390 px width

**Expected Result:**
- Rules show as cards; nothing is cut off; no sideways page scroll

---

### TC-HLP-643: Managers are told when nobody takes a routed ticket for 30 minutes

**User Role:** Manager
**Priority:** Medium

**Steps:**
1. Leave a routed ticket waiting for more than 30 minutes

**Expected Result:**
- The Helpdesk managers get exactly one email
