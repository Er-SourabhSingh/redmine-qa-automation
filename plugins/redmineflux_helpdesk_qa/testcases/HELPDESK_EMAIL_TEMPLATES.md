# Test Cases — Redmineflux Helpdesk — Editable email templates

> Source: Production #134042 (HD-18). Written 2026-12-29 from the ticket descriptions, developer notes and earlier QA comments; not yet executed.

## Plugin
- Name: redmineflux_helpdesk
- Redmine version: 7.0 (local Docker, port 3019)
- Path: plugins/redmineflux_helpdesk_qa

---

### TC-HLP-587: Settings tab lists the eight editable emails

**User Role:** Administrator
**Priority:** Medium
**Precondition:** None.

**Steps:**
1. Helpdesk Settings, Email Templates

**Expected Result:**
- Scope selector and 8 emails (4 customer, 4 agent), each with Preview, Restore, Edit

---

### TC-HLP-588: Edit subject and body with placeholders and save for all projects

**User Role:** Helpdesk manager
**Priority:** High
**Precondition:** Global helpdesk settings permission.

**Steps:**
1. Edit Reply from support, add placeholders including a custom field, Save
2. Preview

**Expected Result:**
- Saved, list shows Customised
- Preview uses real ticket values with the ticket number prefixed

---

### TC-HLP-589: Restore an older version and Cancel

**User Role:** Helpdesk manager
**Priority:** Medium
**Precondition:** Three saved versions.

**Steps:**
1. Restore, pick version 1, Restore
2. Open Restore and Cancel

**Expected Result:**
- Version 1 is current
- Cancel changes nothing

---

### TC-HLP-590: Send test email to me

**User Role:** Helpdesk manager
**Priority:** Medium
**Precondition:** SMTP configured.

**Steps:**
1. Click Send test email to me

**Expected Result:**
- One email to the user only, subject starts with [TEST]

---

### TC-HLP-591: Customer receives the customised reply email and replies to the same ticket

**User Role:** Customer
**Priority:** High
**Precondition:** Mail server configured; template customised.

**Steps:**
1. Agent replies on a ticket
2. Customer replies to the email

**Expected Result:**
- Customer gets the new subject and text with values filled
- Reply lands on the same ticket

---

### TC-HLP-592: Project text overrides the global text; reset falls back

**User Role:** Helpdesk manager
**Priority:** High
**Precondition:** Global text saved.

**Steps:**
1. Save a project text, reply in that project and in another
2. Reset to default for the project, then All projects

**Expected Result:**
- Project text used only in that project
- Reset goes back to global, then to built-in

---

### TC-HLP-593: Agent-only placeholder is refused in a customer email

**User Role:** Helpdesk manager
**Priority:** High
**Precondition:** None.

**Steps:**
1. Type {{sla_name}} in a customer email and Save
2. Remove {{reply}} and Save

**Expected Result:**
- Both refused with a clear message

---

### TC-HLP-594: Hidden custom fields and internal notes never reach a customer

**User Role:** Customer
**Priority:** High
**Precondition:** Custom field not ticked under Customer Fields; ticket with internal note.

**Steps:**
1. Use the field placeholder in a customer template
2. Trigger the email

**Expected Result:**
- Hidden value and internal note absent

---

### TC-HLP-595: HTML and script in values or template are escaped

**User Role:** Helpdesk manager
**Priority:** High
**Precondition:** Ticket subject containing <img src=x onerror=alert(1)>.

**Steps:**
1. Preview and send the email

**Expected Result:**
- Shown as text; nothing executes

---

### TC-HLP-596: Project manager edits only own project; customer cannot open the page

**User Role:** Helpdesk manager
**Priority:** High
**Precondition:** Manager with Manage helpdesk on one project only.

**Steps:**
1. Open Email Templates for own project, All projects and another project (also by URL)
2. Open as customer

**Expected Result:**
- Only own project editable
- Others and customer refused

---

### TC-HLP-597: Closed for inactivity and SLA emails carry the ticket number

**User Role:** Customer
**Priority:** Medium
**Precondition:** Auto-close and SLA breach can be triggered.

**Steps:**
1. Trigger both
2. Reply to the auto-close email

**Expected Result:**
- Subjects carry the ticket number
- Reply reaches the same ticket

---

### TC-HLP-598: Reset to default button stays readable on hover (default theme)

**User Role:** Administrator
**Priority:** Low
**Precondition:** Default theme; email with own text.

**Steps:**
1. Hover Reset to default and a Reject button on an approval

**Expected Result:**
- Text stays readable
