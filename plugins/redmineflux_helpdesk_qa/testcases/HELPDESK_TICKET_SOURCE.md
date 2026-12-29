# Test Cases — Redmineflux Helpdesk — Ticket source and Created by

> Source: Production #134038. Written 2026-12-29 from the ticket descriptions, developer notes and earlier QA comments; not yet executed.

## Plugin
- Name: redmineflux_helpdesk
- Redmine version: 7.0 (local Docker, port 3019)
- Path: plugins/redmineflux_helpdesk_qa

---

### TC-HLP-599: Email from a known customer: author is the customer and source is Email

**User Role:** Agent
**Priority:** High
**Precondition:** Mail intake configured.

**Steps:**
1. Send an email from a known customer (also with different letter case)
2. Run the check
3. Open the ticket as agent

**Expected Result:**
- Created by is that customer
- Source Email with sender name and address

---

### TC-HLP-600: Portal, agent and API tickets get the matching source

**User Role:** Agent
**Priority:** High
**Precondition:** None.

**Steps:**
1. Create one ticket in My Helpdesk, one as agent for a customer, one by REST API

**Expected Result:**
- Sources: Customer portal, Agent, API
- Source cannot be chosen or edited (form and API)

---

### TC-HLP-601: Helpdesk ticket list has Source column and filter

**User Role:** Agent
**Priority:** Medium
**Precondition:** Tickets of each source.

**Steps:**
1. Open the list and filter Source = Email

**Expected Result:**
- Column shown; only email tickets remain

---

### TC-HLP-602: Redmine issue list: column, filter, group by and export

**User Role:** Agent
**Priority:** Medium
**Precondition:** As above.

**Steps:**
1. Add column, filter, group by Source
2. Export CSV and PDF

**Expected Result:**
- All work and include Source

---

### TC-HLP-603: Helpdesk API returns and filters by source

**User Role:** Administrator
**Priority:** Medium
**Precondition:** API enabled.

**Steps:**
1. GET tickets, then filter by source

**Expected Result:**
- Source present; filter correct

---

### TC-HLP-604: Customer never sees the source

**User Role:** Customer
**Priority:** High
**Precondition:** Email ticket.

**Steps:**
1. Open ticket and list as customer; request the API and add the column by URL

**Expected Result:**
- No source anywhere

---

### TC-HLP-605: Sender address shown only to permitted staff

**User Role:** Agent
**Priority:** High
**Precondition:** Agent without permission to read ticket emails or manage helpdesk.

**Steps:**
1. Open an email ticket

**Expected Result:**
- Sees Source Email but not the sender address

---

### TC-HLP-606: Unknown sender creates no ticket

**User Role:** Customer
**Priority:** High
**Precondition:** Registration required on.

**Steps:**
1. Send from an unknown address twice, after the waiting time again

**Expected Result:**
- No ticket
- Registration reply sent, and again after the waiting time

---

### TC-HLP-607: Existing tickets are backfilled on upgrade

**User Role:** Administrator
**Priority:** Medium
**Precondition:** Tickets created before the migration.

**Steps:**
1. Run the plugin migration and open old tickets

**Expected Result:**
- Email, Customer portal or Agent set correctly
