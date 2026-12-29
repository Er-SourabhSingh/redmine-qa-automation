# Test Cases — Redmineflux Helpdesk — Knowledge article links in replies and knowledgebase add permission

> Source: Production #134027 and #133987. Written 2026-12-29 from the ticket descriptions, developer notes and earlier QA comments; not yet executed.

## Plugin
- Name: redmineflux_helpdesk
- Redmine version: 7.0 (local Docker, port 3019)
- Path: plugins/redmineflux_helpdesk_qa

---

### TC-HLP-608: Suggested articles under Canned Response insert a link

**User Role:** Agent
**Priority:** High
**Precondition:** Project with published articles matching the subject.

**Steps:**
1. Open a ticket, Reply
2. Hover and click a suggestion

**Expected Result:**
- Up to 3 buttons on one line, long titles end with an ellipsis, hover shows title and excerpt
- Link added to the reply

---

### TC-HLP-609: #kb and @kb open the article list and keyboard selection works

**User Role:** Agent
**Priority:** High
**Precondition:** Published articles.

**Steps:**
1. Type #kb scanner
2. Use arrows and Enter
3. Try @kb
4. Press Esc

**Expected Result:**
- List opens, selection inserts a title link, Esc closes

---

### TC-HLP-610: Drafts and other projects' articles are never offered

**User Role:** Agent
**Priority:** High
**Precondition:** A draft article and one in another project.

**Steps:**
1. Search words unique to them

**Expected Result:**
- Not offered (No published article matches)

---

### TC-HLP-611: Redmine # and @ autocompletion still works

**User Role:** Agent
**Priority:** Medium
**Precondition:** None.

**Steps:**
1. Type # plus a ticket number and @ plus a user name

**Expected Result:**
- Core lists open; article list does not

---

### TC-HLP-612: Saving a Reply Note emails a clickable link and the customer can open it

**User Role:** Customer
**Priority:** High
**Precondition:** Mail server configured.

**Steps:**
1. Save the Reply Note
2. Open the link from the email as the customer

**Expected Result:**
- No Leave this page prompt
- Email has a clickable link
- Article opens in My Helpdesk

---

### TC-HLP-613: Link in an Internal Note is neither emailed nor recorded

**User Role:** Agent
**Priority:** Medium
**Precondition:** None.

**Steps:**
1. Save an article link as Internal Note
2. Check mail and the sent-article records

**Expected Result:**
- No email; nothing recorded (Reply Note is recorded)

---

### TC-HLP-614: Customer has no article list or suggestions

**User Role:** Customer
**Priority:** Medium
**Precondition:** None.

**Steps:**
1. Open own ticket and type #kb

**Expected Result:**
- No list and no Suggested articles

---

### TC-HLP-615: Works on the Scarlet theme

**User Role:** Agent
**Priority:** Low
**Precondition:** Scarlet enabled.

**Steps:**
1. Repeat suggestion and #kb steps

**Expected Result:**
- Same behaviour, correct layout

---

### TC-HLP-616: Agent without add permission sees no plus button and R does nothing

**User Role:** Agent
**Priority:** High
**Precondition:** Agent role has View helpdesk, no add/edit/delete KB permission.

**Steps:**
1. Open project Helpdesk, Knowledgebase
2. Press R
3. Open an article

**Expected Result:**
- No + button, R does nothing
- No rename pencil, delete icon or Page History

---

### TC-HLP-617: Each knowledgebase permission reveals only its own controls

**User Role:** Agent
**Priority:** High
**Precondition:** Grant add, then edit, then delete.

**Steps:**
1. Reload after each grant

**Expected Result:**
- Add: + and R
- Edit: pencil and Page History
- Delete: delete icon

---

### TC-HLP-618: Manager and admin keep all controls

**User Role:** Helpdesk manager
**Priority:** Medium
**Precondition:** Role with all three.

**Steps:**
1. Open an article, click + and press R

**Expected Result:**
- All controls present and working

---

### TC-HLP-619: Server refuses knowledgebase writes without permission

**User Role:** Agent
**Priority:** High
**Precondition:** Agent without the permissions; also customer and non-member.

**Steps:**
1. Send create, update and delete requests directly

**Expected Result:**
- All refused; data unchanged
