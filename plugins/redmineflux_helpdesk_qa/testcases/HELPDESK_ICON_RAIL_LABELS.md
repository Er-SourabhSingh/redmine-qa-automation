# Test Cases — Redmineflux Helpdesk — Icon rail hover labels

> Source: Production #133975. Written 2026-12-29 from the ticket descriptions, developer notes and earlier QA comments; not yet executed.

## Plugin
- Name: redmineflux_helpdesk
- Redmine version: 7.0 (local Docker, port 3019)
- Path: plugins/redmineflux_helpdesk_qa

---

### TC-HLP-620: Each rail icon shows its label to the right and it disappears on leave

**User Role:** Administrator
**Priority:** Medium
**Precondition:** Default theme, 1440 px.

**Steps:**
1. Open Helpdesk Command Center, Reports
2. Hover each rail icon, then move away

**Expected Result:**
- Label right of the icon, centred, covering no other icon
- No native browser tooltip, no stuck label
- Active item highlighted
- The people item reads "People" (#133975 says "Organizations", as on master / release/7.0.0; the development branch renamed it in 316a5564)

---

### TC-HLP-621: Label appears on keyboard focus and icons keep accessible names

**User Role:** Administrator
**Priority:** Medium
**Precondition:** None.

**Steps:**
1. Tab through the rail

**Expected Result:**
- Label follows focus
- Every item has an accessible name

---

### TC-HLP-622: Project rail and Scarlet theme at 1440 and 1920 px behave the same

**User Role:** Administrator
**Priority:** Medium
**Precondition:** Scarlet enabled.

**Steps:**
1. Repeat on project Helpdesk rail, both widths, both themes

**Expected Result:**
- Same behaviour, no overlap
