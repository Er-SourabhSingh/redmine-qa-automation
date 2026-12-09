# Test Cases — Redmineflux Helpdesk — Features 33–37: Customers & Organizations

> Source: `docs/HELPDESK_FEATURES_LIST.md` #33–37 (category E). Grounded in `docs/HELPDESK_USER_GUIDE.md` §3.4 (Create an organization), §3.5 (Create a customer), §11 (Customers and the portal), and tester checklist §26 groups C (Organizations) and D (Customers and entitlements).

## ⚠ Known documentation contradiction — resolve by testing, not by assumption

`HELPDESK_USER_GUIDE.md` §3.5 states in prose: *"A customer can only hold one project-access row at a time in the current data model. If you need the same person on two projects, that is a limitation to be aware of."*

But the same document's own tester checklist, §26 group D, says: *"Add a second row, save, and both survive a reload"* and *"Removing a row removes only that project's access."*

These two statements are mutually exclusive. **TC-HLP-063** below exists specifically to determine the real, tested behavior. Once run, update `HELPDESK_REQUIREMENTS.md`'s Known Constraints and `HELPDESK_MEMORY.md` with the actual answer, and flag the guide itself as needing a correction if one half is simply wrong.

## Plugin
- Name: redmineflux_helpdesk
- Version: (fill from environment)
- Redmine version: (fill from environment)
- Path: plugins/redmineflux_helpdesk_qa

---

## Positive Cases

---

### TC-HLP-037: Creating an organization saves name and all optional fields

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** High
**Precondition:** None.

**Steps:**
1. Helpdesk › Organizations › New Organization
2. Enter a unique Name (required)
3. Fill in website, phone, address, employee count, billing info, and notes (all optional)
4. Save

**Expected Result:**
- Organization saves successfully
- Every optional field entered is saved and displayed on the organization page
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): PASS. Created "Gamma Corp" (id=4) with all fields filled (Website, Phone, Address, 250 Employees, Notes, Billing Info) — every field displayed correctly on the detail page after save, correct attribution (Created by Redmine Admin).

---

### TC-HLP-038: Creating an organization with only the required Name field succeeds

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** None. Complements TC-HLP-037 (every field filled) — this is the opposite extreme, confirming Name really is the only hard requirement per `HELPDESK_USER_GUIDE.md` §3.4 ("Name is required and must be unique. Everything else... is optional").

**Steps:**
1. Helpdesk › Organizations › New Organization
2. Enter only a unique Name — leave Website, Phone, Address, Number of Employees, Notes, and Billing Info **all blank**
3. Save

**Expected Result:**
- Save succeeds with no required-field error on any of the optional fields
- The organization appears in the list with every optional field showing as empty/blank/"—", not a validation failure or a silently-defaulted value

- **CONFIRMED LIVE 2026-09-02** (Local, redmine-docker-6, admin): **PASS.** Created "Alpha Minimal Fields Test Org" with only the Name field filled — Website, Phone Number, Organization Address, Number of Employees, Notes, and Billing Info all left blank. Save succeeded ("Successful creation.") with no required-field error on any optional field. Detail page confirms every optional field renders correctly empty: Website "—", Phone Number "—", Number of Employees "—", Organization Address "—", "No notes available", "No billing information available" — no silent defaulting, no validation failure.

---

### TC-HLP-039: Editing an organization to change only the Name field leaves its already-set optional fields untouched

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** An organization exists with every optional field populated (e.g. "Gamma Corp" from TC-HLP-037 — Website, Phone, Address, Number of Employees, Notes, and Billing Info all set).

**Steps:**
1. Open the organization's Edit form
2. Note the current values of Website, Phone Number, Organization Address, Number of Employees, Notes, and Billing Info exactly as pre-populated by the form
3. Change ONLY the Name field to a new unique value — do not touch any other field
4. Save
5. Reload the organization's detail page

**Expected Result:**
- Save succeeds and the new Name is shown
- Every optional field (Website, Phone Number, Organization Address, Number of Employees, Notes, Billing Info) still shows the exact value noted in step 2 — none were blanked, reset to "—"/empty, or silently dropped by the partial update
- This guards against a common Edit-form bug class where the form resubmits without properly carrying forward already-set optional fields it didn't render as changed — distinct from TC-HLP-037 (create with everything filled) and TC-HLP-038 (create with only Name), neither of which ever opens the Edit form
- If any optional field reverts to blank/"—" after this Name-only edit, file it as a data-loss bug — severity scales with how many fields are wiped

- **CONFIRMED LIVE 2026-09-02** (Local, redmine-docker-6, admin): **PASS — no data loss.** Created a fresh fixture for this TC ("Alpha Full-Fields Test Org") since no pre-existing fully-populated organization survived the environment's fixture history — filled Website (`https://alpha-fullfields.example.com`), Phone Number (`+1 (555) 222-3344`), Organization Address (`100 Baseline Street, Testville`), Number of Employees (`42`), Notes, and Billing Info, and confirmed all six saved correctly on the detail page first. Opened Edit, noted all six values exactly as pre-populated, then changed **only** Name to "Alpha Full-Fields Test Org (Renamed)" — left every other field untouched, did not click into any of them. Reloaded the detail page: Name shows the new value; Website, Phone Number, Number of Employees, Organization Address, Notes, and Billing Info are all byte-identical to what was noted before the edit — none blanked, reset to "—", or silently dropped.

---

### TC-HLP-040: Editing an organization to change every field in one Save persists all new values

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** An organization exists with an established baseline of field values (e.g. "Gamma Corp" from TC-HLP-037, or any organization with known current values for every field).

**Steps:**
1. Open the organization's Edit form
2. Change every field in one pass: Name (new unique value), Website, Phone Number, Organization Address, Number of Employees, Notes, and Billing Info — each replaced with a value different from what's currently stored
3. Save
4. Reload the organization's detail page

**Expected Result:**
- Save succeeds with no validation errors
- Every field displays its newly entered value, not the old one — confirms the Edit form doesn't silently drop, ignore, or partially apply any field when all of them change together in a single submission
- Complements TC-HLP-037 (create with all fields) by exercising the same all-fields-populated scenario via Edit instead of Create, and is the opposite extreme from the required-only Edit case above (Name-only change) — together the pair covers both ends of Edit-form field coverage
- If any field fails to persist its new value (silently reverts to the old value, or the Save errors out), treat it as a data-integrity bug — this is the primary path an admin uses to correct an organization's details after creation

- **CONFIRMED LIVE 2026-09-02** (Local, redmine-docker-6, admin): **PASS.** Reused "Alpha Full-Fields Test Org (Renamed)" from TC-HLP-039 (already had a known baseline of all 6 non-Name fields). Opened Edit and changed every field in one pass: Name → "Alpha Full-Fields Test Org (All Changed)", Website → `https://alpha-allchanged.example.org`, Phone Number → `+44 20 7946 0999`, Organization Address → `200 Updated Avenue, New Testburg`, Number of Employees → `999`, Notes → "Updated notes for TC-HLP-040 all-fields-changed test.", Billing Info → "Updated billing info for TC-HLP-040 all-fields-changed test." Save succeeded ("Successful update") with no validation errors. Reloaded the detail page — every one of the 7 fields displays its exact new value, nothing reverted to the old value and nothing was dropped.

---

### TC-HLP-041: Creating a customer creates the account and flags it as a helpdesk customer

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** High
**Precondition:** None.

**Steps:**
1. Helpdesk › Customers › New Customer
2. Fill in name, login, email as for any Redmine user
3. Save (without adding project access yet)

**Expected Result:**
- A Redmine user account is created
- It is flagged as a helpdesk customer (the flag every customer-facing screen keys off)
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): PASS. Created `gamma.customer` (id=17, no project access) — "Successful creation. Welcome email sent to customer successfully." shown, correctly appears in the Customers list (Organization/Support Level columns show "—", Projects/Open both 0, matching the no-access precondition). Noted in passing: the New Customer form's "Send account information to the user" checkbox is forced `checked` + `disabled` here — unlike the Edit form (TC-HLP-042/294) where it's optional and unchecked by default.

---

### TC-HLP-042: Editing a customer with "Send account information to the user" checked emails them, even with no other field changed

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** An existing customer with a real, reachable email address (reproduced: `beta.customer`).

**Steps:**
1. Open the customer's Edit form
2. Check **Send account information to the user** (unchecked by default on Edit — confirmed fresh on every load, not sticky from a prior save)
3. Save, without changing any other field

**Expected Result:**
- An email is sent to the customer notifying them their account was updated
- **CONFIRMED LIVE 2026-08-26** (Local, redmine-docker-6): PASS. Checked the box on `beta.customer`'s Edit form, Save with nothing else changed — a new email titled **"Your Helpdesk Account Has Been Updated"** arrived in Roundcube immediately (inbox count went 3 → 4). Contrast with TC-HLP-043 below (box left unchecked): no email at all.
- **Follow-up, same session — checkbox + a real field change together, previously undocumented email content discovered:** changed Last name `Customer` → `Customer-EmailTest` AND checked the box, Save. Email arrived immediately, and its content is far richer than a generic notice — confirmed structure: greeting uses the **live, just-updated** name ("Hello Beta Customer-EmailTest,"), an **"Your Account Credentials"** section (Login / Password — literally `(unchanged)` when the password wasn't touched, not a real password leak / Email), and a **"Changes Made"** table with columns Field / Old Value / New Value, one row per actually-changed field (here: `Last name | Customer | Customer-EmailTest`) — plus a Sign-in link and the Helpdesk URL. None of this (credentials recap, the diff table, "(unchanged)" password placeholder) is documented anywhere in `HELPDESK_REQUIREMENTS.md`/`HELPDESK_USER_GUIDE.md`/`HELPDESK_FEATURES_LIST.md` — worth folding into the features list. Reverted the Last name back to `Customer` afterward (left the checkbox unchecked for that revert, so no further test email was generated).

---

### TC-HLP-043: Editing a customer with "Send account information to the user" left unchecked sends no email, even when a real field is actually changed

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** Same as TC-HLP-042 — an existing customer with a reachable email address.

**Steps:**
1. Open the customer's Edit form
2. Leave **Send account information to the user** unchecked (its default state), Save with no other field changed — confirm no email
3. Repeat, this time actually changing a real field (e.g. Last name), still leaving the checkbox unchecked — Save and confirm the change persisted
4. Check whether an email was sent either time

**Expected Result:**
- No email is sent to the customer in either case — a genuine data change with the checkbox unchecked should behave identically to a no-op save with it unchecked; the checkbox alone gates the email, independent of whether real data actually changed
- **CONFIRMED LIVE 2026-08-26** (Local, redmine-docker-6): PASS, both variants. (1) No-op save, checkbox unchecked — inbox count stayed at 4 (no new message). (2) `beta.customer`'s Last name changed `Customer` → `Customer-Updated` (confirmed persisted in the customer list), checkbox still unchecked — inbox count stayed at 4 again, no email despite the real change. Rules out the alternative theory that any actual field change (not just the checkbox) might independently trigger the notification. Reverted the Last name back to `Customer` afterward to keep the fixture clean.

---

### TC-HLP-044: Editing only a customer's required Last name leaves the existing Project Access row, Organization, and password untouched

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** High
**Precondition:** An existing customer with an already-set Project Access row (Project/SLA/Support Level/Organization) — e.g. `beta.customer`, whose row holds Beta Standard SLA / AB-L1 / Beta Org per TC-HLP-054. TC-HLP-042/294 already change Last name via Edit but never check whether the Project Access row or password survive the same save — this TC closes that gap.

**Steps:**
1. Open the customer's Edit form
2. Note the current values of the Project Access row (Project, SLA, Support Level, Organization) and leave that section completely untouched — do not click into or re-select any of its dropdowns
3. Change only the Last name field (e.g. append "-ReqOnly"); leave Login, First name, Email, and the Password/Confirmation fields exactly as they are — do not re-type anything into them
4. Leave "Send account information to the user" unchecked (its default per TC-HLP-042)
5. Save
6. Reload the customer's Edit form, Customer 360, and the customer list

**Expected Result:**
- Last name shows the new value everywhere it's displayed (customer list, Customer 360 identity block, Edit form on reload)
- The Project Access row (Project/SLA/Support Level/Organization) is byte-identical to what it was before the edit — a partial save must not blank/reset the untouched section. This is the specific defect class this TC targets: an Edit form re-submitting an untouched section's fields as empty because they weren't included in the changed-fields payload
- Login and Email are unchanged
- The customer can still authenticate with their existing password — a required-field-only save must not silently force a password reset or invalidate the existing credential
- No account-update email is sent, since the checkbox was left unchecked — consistent with TC-HLP-043
- If Project Access/Organization/Support Level is found reset to blank/None, or the existing password stops working, after this save, file it as a data-loss bug — distinct from TC-HLP-042/294, which only ever verified the Last name field itself and the email checkbox, never the Project Access section's or password's survival

- **CONFIRMED LIVE 2026-09-02** (Local, redmine-docker-6, admin): **PASS.** Preconditions adapted to the real environment — `beta.customer` does not exist on this instance (never recreated after the 2026-08-27 DB reset); used `alpha.customer` instead, whose established Project Access row was Helpdesk QA Alpha / Alpha Escalation Test SLA / L1 / Organization None. Opened Edit, noted the row's exact values, left the Project Access section completely untouched, and changed only Last name (`Customer` → `Customer-ReqOnly`); left Login, First name, Email, and Password/Confirmation untouched. Saved — "Successful update". Reload confirmed: Last name shows "Customer-ReqOnly" in the customer list, Customer 360, and Edit form; Login/Email unchanged; Project Access row byte-identical (Helpdesk QA Alpha / Alpha Escalation Test SLA / L1 / None) — no reset to blank. Confirmed the existing password still works via a real sign-out/sign-in as `alpha.customer` with her original password — login succeeded, "My Helpdesk" showed "Helpdesk QA Alpha". (Last name was restored to "Customer" immediately after, as part of this session's full baseline restoration of this fixture — see TC-HLP-046 note.)

---

### TC-HLP-045: Adding a project-access row saves SLA, support level, and organization together

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** High
**Precondition:** A customer exists; an SLA, a support level, and an organization all exist on the target project.

**Steps:**
1. Open the customer, click **Add project**
2. Pick the project, the SLA, the support level, and (optionally) the organization
3. Save

**Expected Result:**
- The project-access row saves with all four values correctly associated
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): PASS. Added Helpdesk QA Beta / Beta Standard SLA / AB-L1 / Gamma Corp to `gamma.customer` — "Successful update", customer list row correctly shows Gamma Corp / AB-L1 / 1 project.

---

### TC-HLP-046: Editing a customer and changing every field — identity, password, and the Project Access row — in one Save persists all of them

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** An existing customer with a Project Access row already set (e.g. from TC-HLP-045). A second eligible project with its own SLA, support level, and organization exists so the Project Access row's Project/SLA/Support Level/Organization can each actually be changed to a different value, not just re-saved unchanged. TC-HLP-047 exercises "everything filled in one Save" but only on the New Customer (Create) form; TC-HLP-045 changes only the Project Access row as a follow-up edit; TC-HLP-042/294 change only Last name plus the notification checkbox. No existing case edits Login, First name, Last name, Email, Password, AND the Project Access row together in a single Edit-form Save.

**Steps:**
1. Open the customer's Edit form (the one with the Project Access row from the precondition)
2. Change Login, First name, Last name, and Email to new values
3. Enter a new explicit Password + Confirmation (uncheck "Generate password automatically" first if the Edit form offers that toggle)
4. In the Project Access row, change Project, SLA, Support Level, and Organization all to a different combination than what they currently hold (per precondition)
5. Save — all changes in one submission
6. Reload the customer's Edit form, Customer 360, and the customer list; attempt to sign in as the customer using the new Login and new Password

**Expected Result:**
- All identity fields (Login, First name, Last name, Email) show their new values everywhere they're displayed (list, Customer 360 identity block, Edit form on reload)
- The new password actually works for sign-in — confirmed via a real login attempt, not just assumed from the form accepting it; this is distinct from TC-HLP-110/247, which only ever check create-time password validation, never that an edited password is truly usable afterward
- The Project Access row reflects every new value (Project/SLA/Support Level/Organization) — not a mix of old and new, and not silently dropped
- If any single field silently reverts to its old value or drops to blank while the others save correctly, that's a distinct defect from TC-HLP-045/293/294 (each of which changes only one section at a time) since it specifically indicates the form's multi-section Save doesn't handle a fully-changed submission atomically

- **CONFIRMED LIVE 2026-09-02** (Local, redmine-docker-6, admin): **PASS.** Used `alpha.customer` (id 6) as the precondition fixture; Beta's "AB-L1" Support Level had been deleted in an earlier session and was rebuilt first (Level Order 1, assignee `no.perm.reporter`) to unblock the cross-project change. In one Edit submission, changed: Login → `alpha.customer.v2`, First name → `AlphaV2`, Last name → `Customer-AllChanged`, Email → `alpha.customer.v2@test.local`, Password/Confirmation → `NewPass@2026` (explicit, not generated), and the Project Access row from Helpdesk QA Alpha/Alpha Escalation Test SLA/L1/None to Helpdesk QA Beta/Beta Standard SLA/AB-L1/Alpha Full-Fields Test Org (All Changed). Saved — "Successful update". Reload confirmed all identity fields show their new values everywhere (list, Customer 360, Edit form) and the Project Access row reflects the full new combination, no mix of old/new. Signed out and signed back in as `alpha.customer.v2` with password `NewPass@2026` — login succeeded, confirming the new password is genuinely usable, not just accepted by the form. **Fixture hygiene**: since `alpha.customer` is referenced across many other suites in this engagement, restored her immediately after to exact original baseline (Login `alpha.customer`, First `Alpha`, Last `Customer`, Email `alpha.customer@test.local`, Password `Test@12345`, Project Access: Helpdesk QA Alpha/Alpha Escalation Test SLA/L1/None) — verified via a real login as `alpha.customer` with her original password, which succeeded and showed "Helpdesk QA Alpha" again.

---

### TC-HLP-047: Creating a customer with identity, an explicit password, and a Project Access row all filled in a single Save

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** An SLA, a support level, and an organization all exist on the target project. TC-HLP-041 deliberately saves without project access ("Save without adding project access yet") and TC-HLP-045 adds project access as a separate follow-up action on an already-existing customer — neither TC ever exercises the New Customer form with everything filled in on the very first Save. Per `HELPDESK_HANDOFF.md`'s own 2026-08-24 note, the Project Access section on the New Customer form is **not** statically absent — it renders conditionally once an eligible project/SLA/organization exists, so this combined flow should be reachable.

**Steps:**
1. Helpdesk › Customers › New Customer
2. Fill in Name, Login, Email
3. Leave "Generate password automatically" unchecked; enter an explicit Password + Confirmation
4. In the same form, use Project Access to select a project, its SLA, its support level, and an organization
5. Save — all in this one submission, not as a follow-up edit

**Expected Result:**
- A single Save creates the user account, flags it as a helpdesk customer, sets the explicit password (not a generated one), and creates the project-access row with all four values (project/SLA/support level/organization) correctly associated — matching what TC-HLP-045 confirms is possible via a follow-up edit, but done here in one shot at creation time
- If any part of this combined submission fails silently (e.g. the account creates but the project-access row is dropped, or vice versa), that is a distinct defect from anything TC-HLP-041/110 individually would have caught, since each of those only exercises one half at a time

- **CONFIRMED LIVE 2026-09-02** (Local, redmine-docker-6, admin): **PASS.** Helpdesk › Customers › New Customer. Filled First `Delta`, Last `Customer`, Login `delta.customer`, Email `delta.customer@test.local`; left "Generate password automatically" unchecked and entered explicit Password/Confirmation `Test@12345`. In the same form's Project Access row, selected Project "Helpdesk QA Alpha", SLA "Alpha Standard SLA", Support Level "L2", Organization "Alpha Minimal Fields Test Org". Saved in this one submission — "Successful creation. Welcome email sent to customer successfully." Customer list confirms the new row (id 14): "Delta Customer" / `delta.customer` / `delta.customer@test.local` / Organization "Alpha Minimal Fields Test Org" / Support Level "L2" / 1 project — the account, the explicit password, and the full project-access row (project/SLA/support level/organization) all persisted from the single Save, none dropped.

---

### TC-HLP-048: The Support Level dropdown when adding project access only offers that project's support levels

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** Adding project access for Project A; Project B also has its own, different support level(s).

**Steps:**
1. In the project-access form, select Project A in the row's Project dropdown
2. Open the row's Support Level dropdown
3. Change the row's Project to Project B and re-open the Support Level dropdown

**Expected Result:**
- Step 2: only support levels belonging to Project A are selectable — Project B's support level(s) are not offered as selectable options
- Step 3: the dropdown updates to only offer Project B's support level(s) instead
- **CONFIRMED LIVE 2026-08-24** (`flux-fudbk2hlu49`): functionally correct on both Create and Edit — the other project's support level is present in the DOM but rendered `disabled`, so it cannot be selected either way. Note the `disabled`-not-removed rendering is itself tracked separately as **BUG-HLP-004** (the option should arguably not appear in the list at all, per the plugin's own `hidden=""` attribute on it, which CSS is defeating) — that bug does not affect this TC's pass/fail, since the functional requirement (wrong-project level cannot be selected) is met.

---

### TC-HLP-049: The SLA Name dropdown when adding project access is NOT filtered by the row's Project (SUPERSEDED, Connected Setup Flow)

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** Adding project access for Project A; Project B also has its own, different SLA.

**SUPERSEDED 2026-12-09 (Feature #129811, Connected Setup Flow):** per user direction ("sla global chalta he ab project wise sla nhi"), SLA is no longer a per-project-scoped selection the way Support Level still is. This TC's original premise (SLA should scope on the Customer form's Project Access row like Support Level does) no longer holds — rewritten below to confirm the new, intended behavior instead of the old one.

**Steps:**
1. In the project-access form, select Project A in the row's Project dropdown
2. Open the row's SLA Name dropdown
3. Change the row's Project to Project B and re-open the SLA Name dropdown

**Expected Result:**
- Step 2 and 3: the dropdown offers the **same full list of SLAs regardless of which Project is selected** — none are disabled, unlike the Support Level dropdown on the same row (TC-HLP-048), which does still disable cross-project options. This is expected under the Connected Setup Flow architecture, not a bug.
- **CONFIRMED LIVE 2026-12-09** (`helpdesk-redmine6`, localhost:3019): all SLA options (including a project-scoped "Beta Standard SLA") remained enabled regardless of selected Project, via direct DOM inspection (`option.disabled` false for every option) and via the automation suite (`HELPDESK_CUSTOMERS_ORGANIZATIONS.spec.ts`).
- **Historical note (pre-2026-12-09, now obsolete):** under the old per-project SLA model, this TC was CONFIRMED LIVE 2026-08-24 (`flux-fudbk2hlu49`) to scope correctly (disabled-not-removed, tracked as BUG-HLP-004, since closed).

---

### TC-HLP-050: The Organization Name dropdown when adding project access is NOT filtered by the row's Project (by design)

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Low
**Precondition:** At least two organizations exist, neither one linked yet to any customer or prepaid budget on either Project A or Project B.

**Steps:**
1. In the project-access form, select Project A in the row's Project dropdown
2. Open the row's Organization Name dropdown
3. Change the row's Project to Project B and re-open the Organization Name dropdown

**Expected Result:**
- Unlike Support Level (TC-HLP-048), the Organization Name dropdown offers the **same full list of organizations regardless of which Project is selected** — this is expected, not a bug, since Organization has no project-scoping mechanism at creation time at all (confirmed 2026-08-24: an organization's apparent "project" is a derived view based on which customers/prepaid budgets happen to reference it, not a stored association — see `HELPDESK_MEMORY.md` Known Quirks). **Note (2026-12-09):** SLA (TC-HLP-049) now behaves the same unscoped way as Organization here, not differently — both are updates to the Connected Setup Flow architecture, see TC-HLP-049's own entry.
- Record this explicitly as confirmed-expected behavior so a future tester doesn't mistake it for the same defect class as BUG-HLP-004
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6) — this TC's own steps had never actually been walked through before (the earlier "confirmed 2026-08-24" note only cited a related fact discovered during the BUG-HLP-004 investigation, not a dedicated execution of this TC). Ran it properly: opened `beta.customer`'s Edit form, clicked **Add project** for a fresh row, selected Project = Helpdesk QA Alpha — SLA/Support Level dropdowns correctly re-scoped (Alpha Standard SLA + L1 enabled, Beta Standard SLA + AB-L1 disabled), while Organization Name showed `None, Alpha Org, Beta Org`, all selectable. Switched Project to Helpdesk QA Beta — SLA/Support Level correctly flipped (Beta Standard SLA + AB-L1 now enabled, Alpha's disabled), but Organization Name showed the **exact same** `None, Alpha Org, Beta Org`, still all selectable, no change at all. PASS, matching the expected result. Discarded the unsaved test row via Cancel afterward (no data was persisted).

---

### TC-HLP-051: Removing a project-access row removes only that project's access

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** High
**Precondition:** A customer with project-access rows on two projects (contingent on TC-HLP-063 confirming this is actually possible — if not, adapt to whatever the real data model supports).

**Steps:**
1. Remove the row for Project A only
2. Reload the customer's page

**Expected Result:**
- Access to Project A is gone
- Access to Project B (if it existed) is untouched
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): PASS. `gamma.customer` had rows for Helpdesk QA Alpha (L1) and Helpdesk QA Beta (AB-L1); clicked Delete on the Alpha row only, Save — reload confirmed exactly one row remains (`AB-L1`, Projects: 1), Beta's SLA/support level/organization all untouched.

---

### TC-HLP-052: The customer list shows organization, project count, and open-ticket count

**User Role:** Agent
**Priority:** Medium
**Precondition:** At least one customer with an organization, project access, and at least one open ticket.

**Steps:**
1. Open Helpdesk › Customers

**Expected Result:**
- Each row shows the customer's organization, how many projects they have access to, and their open-ticket count
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): PASS. Customer list correctly shows Organization Name, Support Level, Projects, and Open columns for every row (e.g. Beta Customer: Beta Org / AB-L1 / 1 / 3; Gamma Customer: Gamma Corp / AB-L1 / 1 / 0).

---

### TC-HLP-053: The eye icon opens the customer's detail page, not the portal

**User Role:** Agent
**Priority:** Low
**Precondition:** Viewing the customer list.

**Steps:**
1. Click the eye icon next to a customer

**Expected Result:**
- Opens Customer 360 (the detail page) — **not** the Portal Preview
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): PASS. "Customer details" action link opens `/rf_customers/16` (Customer 360), not any portal/preview route — consistent with TC-HLP-056's finding that no portal-preview control exists on this build at all.

---

### TC-HLP-054: Customer 360 shows identity, KPIs, entitlements, and recent tickets with SLA badges

**User Role:** Agent
**Priority:** Medium
**Precondition:** A customer with tickets in a range of SLA states.

**Steps:**
1. Open the customer's Customer 360 page

**Expected Result:**
- Shows: identity (login, email, organization, customer since, last login), KPIs (total tickets, open, waiting on them, breached, resolved), Projects & Entitlements (one row per project with SLA, support level, organization, open count), and recent tickets each showing their SLA badge
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): PASS. `beta.customer`'s Customer 360 shows exactly this — identity block (Login/Email/Organization Name/Customer since/Last Login), KPI row (Total Tickets 3, Open 3, Waiting on them 1, Breached 1, Resolved 0), Projects & Entitlements table (Helpdesk QA Beta / Beta Standard SLA / AB-L1 / Beta Org / 3 open), and Recent Tickets each with a real SLA Status badge (Paused/Breached/N/A observed across the 3 tickets).

---

### TC-HLP-055: Customer 360's open-ticket count matches the customer list's count

**User Role:** Agent
**Priority:** Medium
**Precondition:** A customer with a known number of open tickets.

**Steps:**
1. Note the open-ticket count on the customer list
2. Open Customer 360 for the same customer and note its open count

**Expected Result:**
- The two figures match exactly
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): PASS. `beta.customer`'s customer-list Open column and Customer 360's Open KPI both read **3**.

---

### TC-HLP-056: ~~Portal Preview shows the desk exactly as the customer sees it, read-only~~ — Portal Preview should not exist as a reachable route at all

**User Role:** Agent
**Priority:** Medium
**Precondition:** A customer with at least one project entitlement and one ticket.

**Steps:**
1. From Customer 360, look for a **View portal** control
2. If none exists in the UI, attempt the documented route directly: `/rf_customers/:id/portal`

**Expected Result — REVISED 2026-08-27 per explicit user product-judgment direction:** Portal Preview is **not considered part of this plugin's intended functionality** (see `HELPDESK_SCOPE.md` Out of Scope), regardless of what `HELPDESK_USER_GUIDE.md`/`HELPDESK_FEATURES_LIST.md` say. The correct expected result is therefore:
- No "View portal" control should exist anywhere in the UI (confirmed — it doesn't)
- **The route `/rf_customers/:id/portal` should not be present/reachable at all** — it should 404 or otherwise not resolve, since a route for functionality that isn't part of the product's intended scope shouldn't exist regardless of whether its own internal logic happens to be correct
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): **FAIL against the revised expected result.** A full DOM scan of `beta.customer`'s Customer 360 page (`/rf_customers/16`) confirms no "View portal" control exists anywhere — that half is correct. But `/rf_customers/16/portal` **is** fully reachable and fully functional (read-only banner, "Exit preview" link, correctly scoped to the customer's real entitled project only) — the route should not exist per the revised expected result, yet it does, and works. See **BUG-HLP-013** (reframed) for the full writeup. (Prior note, now superseded: this was first scored BLOCKED on the theory the feature didn't exist, then FAIL on the theory it should have a UI entry point — both readings assumed Portal Preview was in-scope functionality, which the user has since clarified it is not.)

---

### TC-HLP-057: Searching and filtering the customer list works correctly

**User Role:** Agent
**Priority:** Medium
**Precondition:** Multiple customers across at least two organizations.

**Steps:**
1. Search by a customer's name, then by login, then by email
2. Clear search; filter by organization

**Expected Result:**
- Each search correctly finds the matching customer
- The organization filter narrows the list to only that organization's customers
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): PASS, all variants. Searched "Gamma" (name) → only Gamma Customer. Searched "alpha.customer" (login) → only Alpha Customer. Searched "beta.customer@test.local" (email) → only Beta Customer. Organization filter "Gamma Corp" alone → only Gamma Customer. Note: the "All Organizations" control is a custom searchable-select widget (click to open a listbox, click an option), not a native `<select>` — automation should target it accordingly.

---

### TC-HLP-058: Organization list search, Status filter, Apply Filters, and Clear Filters all work correctly

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** Multiple organizations exist, at least one Active and at least one Inactive (deactivated via the list-level toggle).

**Steps:**
1. Open the Organization list, type a known organization's name into **Search organizations...**, click **Apply Filters**
2. Clear the search box, set the **Status** dropdown to **Active only**, click **Apply Filters**
3. Repeat with **Inactive only**
4. Click **Clear**

**Expected Result:**
- Step 1: only the matching organization(s) are shown
- Step 2: only Active organizations are shown
- Step 3: only Inactive organizations are shown
- Step 4: both the search box and Status dropdown reset, and the full unfiltered list returns
- Search and Status filter can be combined and both conditions apply together
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): PASS, all steps. Deactivated "Alpha Org Subsidiary" via the list toggle to get a real Inactive fixture. Search "Gamma" → only Gamma Corp. Status=Inactive only → only Alpha Org Subsidiary. Status=Active only → Alpha Org/Beta Org/Gamma Corp (3, correctly excluding the deactivated one). Clear → all 4 unfiltered.

---

### TC-HLP-059: Customer list's Apply Filters and Clear Filters buttons behave correctly with search + organization filter combined

**User Role:** Agent
**Priority:** Medium
**Precondition:** Multiple customers across at least two organizations.

**Steps:**
1. Set a search term AND pick an organization filter at the same time, click **Apply Filters**
2. Note the result set, then click **Clear**

**Expected Result:**
- Step 1: the result set reflects BOTH conditions together (only customers matching the search term AND belonging to the selected organization) — not just one of the two
- Step 2: both the search box and organization dropdown reset, and the full unfiltered customer list returns
- Complements TC-HLP-057 by specifically exercising the Apply/Clear buttons and the combined-filter case, not just each filter in isolation
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): PASS. Search "Customer" (matches all 3 customers by name) + Organization "Gamma Corp" together → correctly narrowed to exactly one row (Gamma Customer), proving AND logic, not OR. Clicking Clear returned to all 3 unfiltered.

---

## Negative Cases

---

### TC-HLP-060: Creating an organization with a duplicate name is refused

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** An organization named "Acme Corp" already exists.

**Steps:**
1. Attempt to create another organization also named "Acme Corp"

**Expected Result:**
- Save is refused with a clear duplicate-name message
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): PASS. Attempted a second "Gamma Corp" — refused with **"Name has already been taken"**, form re-rendered with the entered data intact, no duplicate created.

---

### TC-HLP-061: An organization linked to customers cannot be silently deleted

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** High
**Precondition:** An organization with at least one customer linked to it.

**Steps:**
1. Attempt to delete the organization

**Expected Result:**
- Deletion is refused (or requires explicit confirmation of consequences) with a clear message — not a silent failure or a crash
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): **FAIL.** Deleted "Gamma Corp" (linked to `gamma.customer`) — the confirmation modal is generic regardless of linkage ("Are you sure you want to delete 'Gamma Corp'? This action cannot be undone.", no mention of the linked customer), and deletion succeeded outright ("Successful deletion."). The customer record didn't crash, but its Organization Name silently became "—" with zero prior warning. Filed as **BUG-HLP-011** (Medium).

---

### TC-HLP-062: A manager scoped to Project A cannot disturb a customer's access to Project B

**User Role:** Manager whose role only administers Project A (via `manage_helpdesk` on Project A only)
**Priority:** High
**Precondition:** A customer has project-access rows on both Project A and Project B (contingent on TC-HLP-063).

**Steps:**
1. Sign in as the Project-A-scoped manager
2. Edit the customer's Project A access and Save

**Expected Result:**
- The customer's Project B access row is unchanged after this save — a manager without visibility into Project B cannot accidentally remove or alter it
- **CONFIRMED LIVE PASS 2026-08-27** (Local, redmine-docker-6) — Built the missing fixture: created user `ivy.sterling`, added the existing "Manager" role's `manage_helpdesk`/`export_helpdesk_reports`/`manage_prepaid_support_hours`/`view_helpdesk`/`view_email_history` permissions (previously all unchecked on that role), then added `ivy.sterling` as a project Member of **Helpdesk QA Alpha only** with the Manager role — confirmed via her Users → Projects tab: exactly one membership row. Gave `gamma.customer` a second project-access row (Helpdesk QA Alpha, restoring what TC-HLP-051/122 had removed) so it held both an Alpha and a Beta row again. Signed in as `ivy.sterling`, opened `gamma.customer`'s Edit form: **only the Alpha row was visible/editable — the Beta row was completely absent from the form**, not merely disabled. Changed the Alpha row's Organization to "Alpha Org" and saved. Re-verified as admin: Alpha row now shows Organization "Alpha Org" (change persisted), Beta row unchanged — still `Beta Standard SLA` / `AB-L1` / Organization "None", exactly as before. **TC-HLP-062 PASSES** for Project-access-row scoping.
- **Side-effect finding, investigated and closed as Not a Bug:** while executing this TC, noticed that although Project-access rows are correctly scoped, a customer's core Information fields (Login/Name/Email/Password) were editable by `ivy.sterling` even for `beta.customer` (zero Alpha access at the time). Filed as BUG-HLP-012, then closed same-day per user product-judgment review: **Customers are a global entity, not project-scoped** — Login/Email are unique install-wide (TC-HLP-104/244), and the very "Add project" control on this same form was confirmed scoped to only `ivy.sterling`'s own project (Alpha never offered Beta). So the correct read of this form is: Information = the shared global-identity fields (same ones an Admin fills in on creation), Project access = the actually project-scoped entitlement rows — and only the latter needs (and has) per-project gating. See `bugs/closed/BUG-HLP-012.md` for the full resolution writeup.

---

## Edge Cases

---

### TC-HLP-063: Resolving the one-vs-multiple project-access row contradiction

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** A single customer, no existing project access.

**Steps:**
1. Add a project-access row for Project A (SLA + support level), Save
2. Without removing the first row, add a second project-access row for Project B, Save
3. Reload the customer's page and inspect Projects & Entitlements

**Expected Result — record whichever actually happens:**
- **If the guide's prose note is correct:** only one project-access row exists after step 3 (either A was overwritten by B, or B was rejected) — record exactly which
- **If the guide's checklist is correct:** both Project A and Project B rows exist and persist after reload
- Whichever is observed, update `HELPDESK_REQUIREMENTS.md` Known Constraints and `HELPDESK_MEMORY.md` with the confirmed behavior, since the two sections of the user guide disagree
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6) — re-confirms the same finding already documented from Forge (TC-HLP-045/122 resolution, `HELPDESK_MEMORY.md`): **the guide's checklist is correct, the prose note is wrong.** Added a Helpdesk QA Beta row then a Helpdesk QA Alpha row to `gamma.customer` without removing either — reload showed both: customer list's Projects column read "2", Support Level column read "AB-L1 L1" (both levels listed). The "one row at a time" limitation described in `HELPDESK_USER_GUIDE.md` §3.5 does not reflect the real data model on either environment tested — flag that prose line for correction.

---

### TC-HLP-064: Deactivating an organization keeps historical associations

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** An organization with existing customers and ticket history.

**Steps:**
1. Deactivate the organization
2. Attempt to select it for a **new** customer or prepaid budget
3. Open an existing customer/ticket already associated with it

**Expected Result:**
- Step 2: the deactivated organization is not offered for new work
- Step 3: existing historical associations and data remain intact and visible
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): PASS. Deactivated "Beta Org" (real fixture — `beta.customer` + tickets #67/69/70). New Customer form's Organization dropdown correctly dropped it (only "Alpha Org" + "None" remained, since Alpha Org Subsidiary was also inactive at the time). `beta.customer`'s Customer 360 still showed "Organization Name: Beta Org" intact throughout, both in the identity block and the Beta project's entitlement row. Reactivated Beta Org afterward to restore normal state.
- **CONFIRMED LIVE 2026-09-01** (Local, redmine-docker-6) — **reactivation-reappearance explicitly re-verified**, since the 2026-08-27 pass above only confirmed deactivation-hides and reactivated Beta Org without re-checking the dropdown afterward: created disposable "Alpha Reactivation Test Org" (global Organizations list, id 6). New Customer form's Organization Name dropdown correctly offered it while active ("None" + "Alpha Reactivation Test Org"). Unchecked its Active checkbox on `/rf_organizations` — New Customer form immediately dropped back to offering only "None". Re-checked Active — reloaded `/rf_customers/new` fresh — the dropdown correctly shows "None" + "Alpha Reactivation Test Org" again, confirming reactivation reliably restores dropdown availability with no stale caching or lingering exclusion. Answers Scenario 4 (deactivated-Organization dropdown behavior) completely: both the hide-on-deactivate and reappear-on-reactivate halves are now explicitly, individually confirmed.

---

### TC-HLP-065: An organization created from within a project's Helpdesk tab does not appear in that project's own Organization view until a customer's project-access row selects it

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Low
**Precondition:** A project with the Helpdesk module enabled (e.g. Helpdesk QA Alpha) and at least one customer with a project-access row on it.

**Steps:**
1. Open the project's own Helpdesk sub-nav → **Organization** tab (`/projects/:id/helpdesk/organization`) and note the current list.
2. Click that same tab's own **New Organization** button (which carries `?project_id=X` in its URL) and create a new organization.
3. Reload the project's Organization tab — check whether the new organization appears.
4. Edit an existing customer who has a project-access row on this project, set that row's Organization to the newly created one, Save.
5. Reload the project's Organization tab again.

**Expected Result:**
- Step 3: the new organization does **not** appear in this project's Organization tab yet, despite having been created from a "New Organization" button that was itself reached from inside this exact project's Helpdesk context — creation origin does not establish the association
- Step 5: the organization **now appears** in this project's Organization tab, because a customer's project-access row on this project actually references it — this is what establishes the (derived, not stored) project association, per `HELPDESK_REQUIREMENTS.md` Known Constraints
- Throughout, the organization is visible in the **global** `/rf_organizations` list from the moment it's created, regardless of whether any project-scoped Organization tab shows it yet
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6): PASS. On Helpdesk QA Alpha's Organization tab (`/projects/3/helpdesk/organization`), only "Alpha Org" was listed (User Count 2). Clicked its own **New Organization** button (`/rf_organizations/new?project_id=3`) and created "Delta Test Org" — it did **not** appear on reload of Alpha's Organization tab, even though `project_id=3` was present in the creation URL the whole time. It **did** immediately appear in the global `/rf_organizations` list (id=5). Edited `alpha.customer`'s Helpdesk QA Alpha project-access row, set its Organization to "Delta Test Org", saved — reloading Alpha's Organization tab now showed **both** "Alpha Org" and "Delta Test Org". Confirms the mechanism precisely: project association is derived entirely from customer project-access-row selection, never from where/how the organization was created. Reverted `alpha.customer`'s Organization back to "Alpha Org" and deleted "Delta Test Org" afterward to restore clean state.

---

### TC-HLP-066: Previewing a project the customer is not linked to is refused

**User Role:** Agent
**Priority:** High
**Precondition:** A customer entitled to Project A only; Project B exists.

**Steps:**
1. From Customer 360, attempt to force a Portal Preview scoped to Project B (e.g. via URL manipulation)

**Expected Result:**
- The preview is refused — a customer's portal preview cannot show a project they have no entitlement row for
- **Now secondary to TC-HLP-056's revised verdict** — since Portal Preview is not considered part of this plugin's intended functionality (see `HELPDESK_SCOPE.md`), the primary expected result is that the whole route shouldn't be reachable at all, which TC-117 covers and fails. This TC's own scoping check is only meaningful as defense-in-depth evidence for as long as the route continues to exist.
- **CONFIRMED LIVE 2026-08-27** (Local, redmine-docker-6) — the entitlement-scoping mechanism itself is correct: forced `/rf_customers/16/portal?project_id=3` as admin — `beta.customer` (id=16) has zero entitlement to Helpdesk QA Alpha (project_id=3), only to Helpdesk QA Beta (project_id=4). Result: clean **403 Forbidden**, not an exposed preview. **Recorded as PASS for the narrow scoping behavior it tests, but this does not offset TC-HLP-056's FAIL** — the route existing at all is the actual defect now that Portal Preview is out of scope.

---

## Additional Coverage, round (HD-6 customer project-access Support Package selector, override, propagation — production issue #121289, 2026-09-28)

> See `HELPDESK_PREPAID_HOURS.md` round 7 for the Support Package↔SLA link itself and `HELPDESK_SLA_ESCALATION.md` for the new Global SLAs screen. This section covers HD-6's customer-facing half: assigning a package on a customer's project-access row, the auto-fill/lock/override mechanism, and propagation when a package's SLA changes later.

### TC-HLP-428: Assigning a Support Package to a customer's project-access row auto-fills and locks that row's SLA

**User Role:** Admin or Manager with `manage_helpdesk`
**Priority:** High
**Precondition:** A customer with a project-access row on a project belonging to an organization; a Support Package linked to a Global SLA (e.g. "Standard Support" → "QA Global SLA TC-HLP-420", per `HELPDESK_PREPAID_HOURS.md` TC-HLP-425).

**Steps:**
1. Edit the customer, locate the project-access row
2. Select the Support Package from its "Support Package" dropdown
3. Observe the SLA Name and Support Level fields on the same row

**Expected Result:**
- Per HD-6 spec (copy-on-assign): the SLA Name field is immediately overwritten with the package's linked SLA and becomes disabled/locked (no longer directly editable) — Support Level only changes if the package has a Default Support Level configured (this package had none, so Support Level should remain whatever it already was).
- An "Override with a different SLA/level" control appears.

- **CONFIRMED LIVE 2026-09-28** (Local, redmine-docker-6, admin): **PASS.** On `delta.customer`'s (customer id 14) Helpdesk QA Alpha row (previously SLA "Alpha Standard SLA", Support Level "L2", no package), selecting Support Package "Standard Support" immediately: set SLA Name to **"QA Global SLA TC-HLP-420"** (Standard Support's linked SLA) and **disabled** that dropdown; left Support Level at "L2" unchanged (Standard Support has no Default Support Level configured, matching the spec's conditional-override rule); and revealed a new **"Override with a different SLA/level"** button.
- **SUPERSEDED — architecture changed 2026-12-09 (Connected Setup Flow, Feature #129811).** Re-checked `delta.customer`'s Edit form live: **the per-customer-row "Support Package" dropdown this TC's own Steps describe no longer exists at all** — confirmed via DOM inspection, each `customer_projects[N]` row now has only `project_id`/`sla_id`/`support_level_id` fields, no `support_package_id`. The package now lives solely at the organization+project level (the "Add/Edit service plan" dialog, `HELPDESK_CONNECTED_SETUP.md` TC-HLP-531/532), consistent with BUG-HLP-065's closure note ("package ownership moved to the org+project row"). This TC's own **core claim** (auto-fill + lock + Override escape hatch) still holds — confirmed separately via TC-HLP-534 (picking a Project on a customer linked to an org with a service plan auto-fills and locks SLA/Support Level) — only the **trigger** described here (assigning a package on the customer's own row) is now obsolete. Treat `HELPDESK_CONNECTED_SETUP.md` TC-HLP-534 as the current test for this mechanism.

---

### TC-HLP-429: "Override with a different SLA/level" unlocks the SLA field, and the override persists distinctly from the package's own SLA

**User Role:** Admin or Manager with `manage_helpdesk`
**Priority:** High
**Precondition:** TC-HLP-428's state (a project-access row with a package assigned and its SLA locked).

**Steps:**
1. Click "Override with a different SLA/level"
2. Pick a different SLA than the one the package set, Save
3. Reopen the customer's Edit form and re-check this row

**Expected Result:**
- Per HD-6 spec: clicking Override unlocks the SLA field for direct editing; saving a different value sets `sla_overridden = true` and persists the manually chosen SLA (not silently reverted to the package's own SLA on the next load); the package linkage itself (`rf_helpdesk_support_package_id`) is retained, not cleared.

- **CONFIRMED LIVE 2026-09-28** (Local, redmine-docker-6, admin): **PASS.** Clicking Override unlocked the SLA dropdown; selected "Alpha Priority SLA" (different from the package's "QA Global SLA TC-HLP-420"), Saved. Customer details page (read-only "Projects & entitlements" table) immediately showed **"Alpha Priority SLA"** for this row — the overridden value, not the package default. Reopening Edit confirmed: Support Package dropdown still shows **"Standard Support"** selected (linkage retained), SLA dropdown shows **"Alpha Priority SLA"** and is unlocked, and a new label **"Overrides Standard Support"** appears next to the Override button — the persisted `sla_overridden` flag is genuinely surfaced in the UI, not just stored silently.
- **REGRESSION-RETESTED LIVE 2026-12-09** (Local, helpdesk-redmine6, localhost:3019, admin): **PASS, core claim unaffected by the architecture change noted on TC-HLP-428.** Re-checked `delta.customer`'s Edit form: her Alpha row still shows the **"Overrides Standard Support"** label and an "Override with a different SLA" button, SLA/Support Level fields directly editable (unlocked, consistent with her already-overridden state). The "Support Package" dropdown this TC's Steps reference no longer exists on the row (see TC-HLP-428's superseded note) — the override flag and its persisted, distinctly-labeled state are otherwise exactly as originally found.

---

### TC-HLP-430: Changing a Support Package's SLA prompts a propagation sweep that updates only non-overridden customer rows

**User Role:** Admin or Manager with `manage_helpdesk`
**Priority:** High
**Precondition:** A Support Package assigned to at least two customer project-access rows — one overridden (TC-HLP-429's `delta.customer` / Helpdesk QA Alpha row), one not (a second customer/project row with the same package and no override).

**Steps:**
1. Assign the same Support Package to a second customer's row, leaving its SLA at the package default (no override)
2. Edit the Support Package, change its SLA to a different Global SLA, Save
3. Read the resulting confirmation dialog's wording and choose to apply
4. Check both customer rows afterward

**Expected Result:**
- Per HD-6 spec (Gate 2 finding — propagation must be an explicit, audited, opt-in sweep): a confirmation dialog states how many customers/projects are affected and asks whether to apply the new SLA to non-overridden rows; choosing to apply updates only rows where `sla_overridden = false`; the already-overridden row is left untouched; the response reports how many rows were actually changed.

- **CONFIRMED LIVE 2026-09-28** (Local, redmine-docker-6, admin): **PASS, precisely.** Assigned "Standard Support" to `beta.customer`'s Helpdesk QA Beta row (id 71) with no override (SLA auto-filled to the package's then-current "QA Global SLA TC-HLP-420"). Edited "Standard Support", changed its SLA to "API Test SLA TC192", Save → confirmation modal read exactly: **"'Standard Support' is assigned to 2 customer(s) on 2 project(s). Apply the new SLA/support level to their non-overridden rows?"** with buttons "Apply to 2 customer(s)" / "Save without applying" / "Cancel". Clicked "Apply to 2 customer(s)" → flash **"Successful update Applied to 1 customer(s)."** (correctly excluding the overridden row from the count). Verified after: `beta.customer`'s Beta row now shows SLA **"API Test SLA TC192"** (propagated); `delta.customer`'s Alpha row still shows **"Alpha Priority SLA"** (untouched, correctly skipped as overridden).
- **REGRESSION-RETESTED LIVE 2026-12-09** (Local, helpdesk-redmine6, localhost:3019, admin): **PASS, propagation sweep itself still works correctly.** Edited "Standard Support" (now linking Alpha+Beta's own org-level service plans, 7 customers / 2 projects per the list's own count), changed its SLA Alpha→Standard SLA, Save → identical confirmation wording ("assigned to 7 customer(s) on 2 project(s)..."), clicked "Apply to 7 customer(s)" → **"Successful update. Applied to 0 customer(s)."** Confirmed this is correct, not a regression: all 7 customers on this instance are already in an overridden state from this session's and prior sessions' own test activity, so 0 non-overridden rows genuinely existed to sweep. Independently confirmed the org+project Service Plan cards (Alpha and Beta) both immediately showed the new SLA ("Alpha Standard SLA") in their own "SLA (from package)" field — that display is a live computed value off the package, not a copy needing the sweep, so it stayed correct throughout regardless of the 0-customer sweep result. Reverted the package's SLA back to "QA Global SLA BUG-HLP-065 retest" (re-applying the sweep) for fixture hygiene afterward.

---

### TC-HLP-432: A customer belongs to exactly one, mandatory organization

**User Role:** Admin or Manager with `manage_helpdesk`
**Priority:** Medium
**Precondition:** A customer with project access on two projects (e.g. `delta.customer` on Helpdesk QA Alpha and Helpdesk QA Beta); two different organizations exist.

**Steps:**
1. Edit the customer and look for an Organization field in the customer's own details section (next to Login/Name/Email)
2. In Project access, set a different organization on each project row, Save
3. Set a row's organization to "None", Save

**Expected Result:**
- Organization is one mandatory field for the customer, not a separate choice per project row, because prepaid budgets are held per organization
- Step 2 is refused: one customer can't be charged to two different organizations' budgets
- Step 3 is refused, or at least clearly warns that the customer's tickets won't be charged to any budget

- **CONFIRMED LIVE 2026-09-28** (Local, redmine-docker-6, admin): **FAIL.** No Organization field exists in the customer's own details; it only appears inside each Project access row, with no `*` and a "None" option. Step 2 saved with no warning: the Projects & entitlements table read Alpha → "Alpha Minimal Fields Test Org", Beta → "Sakura Mobility KK". `delta.customer`'s Beta row already sits on "None" today. Test change reverted afterwards. Raised by the user during a UX review of the Customer / Organization / Package / SLA model. Filed as **BUG-HLP-064** (Medium). Also confirmed in the same pass: each row's Support Level dropdown **is** correctly limited to that project's own levels.
- **REGRESSION-RETESTED LIVE 2026-12-09** (Local, helpdesk-redmine6, localhost:3019, admin; BUG-HLP-064 already closed): **PASS, fix holds, no regression.** `delta.customer`'s Edit form now shows a single **"Organization *"** field at the top level (not per-project-row), with helper text: "The one organization this customer belongs to. Determines whose prepaid budget their time is billed against, and which Support Package applies on each project below." Her two Project access rows (Alpha, Beta) no longer have any Organization field at all — confirmed via DOM inspection, each row is only `project_id`/`sla_id`/`support_level_id`. The single-mandatory-organization fix is unaffected by the Connected Setup Flow changes.

---

## CSV Import (added 2026-11-25, feature #129343 master-merge — "Import customers from a CSV file")

> `Customers > Import Customers` (`/rf_customers/import`), with a template download. Pulled into the `development` branch from master per issue #129343. Tested both the UI upload flow and the equivalent `POST /helpdesk/api/v1/customers/import` REST endpoint (same underlying `RedminefluxHelpdesk::CustomerImport` service, so one set of TCs covers both surfaces — each TC notes which surface it was actually exercised on).

### TC-HLP-495: Downloading the CSV template returns the documented columns with a sample row

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** None.

**Steps:**
1. `Customers > Import Customers`, click "Download CSV template" (UI), and separately `GET /helpdesk/api/v1/customers/import_template` (API)

**Expected Result:**
- Both surfaces return the same column set and at least one example row

- **CONFIRMED LIVE 2026-11-25** (Local, helpdesk-redmine6, localhost:3019, admin): **PASS.** API: `GET .../customers/import_template` → `200`, `{"data":{"columns":["firstname","lastname","email","organization","project","support_level","sla"],"required_columns":["firstname","lastname","email","organization","project","support_level"],"csv":"firstname,lastname,email,organization,project,support_level,sla\nJane,Doe,jane.doe@example.com,Acme Inc,support,Gold,\"\"\n"}}` — `sla` is documented as optional (not in `required_columns`), consistent with the UI page's own caption ("'sla' may be left blank when the customer's organization already has a support package covering that project"). UI's own Import Customers page shows the identical column list and the same caption text.

### TC-HLP-496: Uploading a valid single-row CSV creates a real customer, linked to the right project/organization/support level

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** High
**Precondition:** A valid CSV with `firstname,lastname,email,organization,project,support_level,sla` matching a real existing organization/project/support level.

**Steps:**
1. UI: upload a 1-row CSV, click Import Customers. API: `POST /helpdesk/api/v1/customers/import` with the same row in the `csv` param.

**Expected Result:**
- A new customer record is created and linked to the named project, with a results summary (succeeded/failed counts, per-row messages)

- **CONFIRMED LIVE 2026-11-25** (Local, helpdesk-redmine6, localhost:3019, admin): **PASS on both surfaces.** API: row `APITest,CustomerOne,apitest.customer1@test.local,Alpha Minimal Fields Test Org,helpdesk-qa-alpha,L1,` → `200`, `{"data":{"imported":1,"failed":0,"rows":[{"row":2,"email":"apitest.customer1@test.local","success":true,"message":"Customer created and linked to the project"}]}}`. UI: separately uploaded a 1-row CSV for `uitest.customer1@test.local` via the real file-chooser on `/rf_customers/import` — results panel correctly showed "1 succeeded / 0 failed", table row "Imported" / "Customer created and linked to the project". Both newly created customers confirmed real (not just a dry-run report) via the customer list.

### TC-HLP-497: A CSV missing a required column is reported as a per-row error, not a crash

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** High
**Precondition:** A CSV header row missing one of the required columns (e.g. no `email` column at all).

**Steps:**
1. `POST /helpdesk/api/v1/customers/import` with a header row that omits `email`

**Expected Result:**
- A clear, specific "Missing column(s): email" style message, not a 500 or a silent no-op

- **CONFIRMED LIVE 2026-11-25** (Local, helpdesk-redmine6, localhost:3019, admin, API): **PASS.** `200`, `{"data":{"imported":0,"failed":1,"rows":[{"row":1,"email":null,"success":false,"message":"Missing column(s): email"}]}}` — names the exact missing column, correctly reports 0 imported/1 failed rather than crashing.

### TC-HLP-498: Re-importing a row whose email already exists re-links rather than erroring or duplicating

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** A customer already created by TC-HLP-496 (`apitest.customer1@test.local`).

**Steps:**
1. Re-submit the identical CSV row (same email) to `.../customers/import`

**Expected Result:**
- Either a clean "already exists" rejection or a sensible re-link — not a duplicate customer record and not a crash

- **CONFIRMED LIVE 2026-11-25** (Local, helpdesk-redmine6, localhost:3019, admin, API): **PASS — re-links, which is the more useful behavior of the two reasonable options.** `200`, `{"data":{"imported":1,"failed":0,"rows":[{"row":2,"email":"apitest.customer1@test.local","success":true,"message":"Existing customer linked to the project"}]}}` — the existing customer is found and (re)linked to the project rather than a second account being created or the row being rejected outright. No duplicate customer record resulted.

### TC-HLP-499: A batch with one good row and one bad row reports per-row, without failing the whole batch

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** High
**Precondition:** A 2-row CSV: row 1 valid, row 2 references an organization that doesn't exist.

**Steps:**
1. Submit both rows in a single import call

**Expected Result:**
- Row 1 succeeds and row 2 fails independently; the good row is not rolled back because of the bad one

- **CONFIRMED LIVE 2026-11-25** (Local, helpdesk-redmine6, localhost:3019, admin, API): **PASS.** `200`, `{"data":{"imported":1,"failed":1,"rows":[{"row":2,"email":"apitest.customer2@test.local","success":true,"message":"Customer created and linked to the project"},{"row":3,"email":"apitest.customer3@test.local","success":false,"message":"Organization 'Nonexistent Org XYZ' was not found"}]}}` — confirms per-row, not all-or-nothing, batch semantics: the valid row's customer was genuinely created despite the other row's failure.

### TC-HLP-500: An empty CSV submission is refused with a clear message, not a crash

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Medium
**Precondition:** None.

**Steps:**
1. `POST /helpdesk/api/v1/customers/import` with an empty `csv` value

**Expected Result:**
- A clear `400`-class error naming what's required, not a 500

- **CONFIRMED LIVE 2026-11-25** (Local, helpdesk-redmine6, localhost:3019, admin, API): **PASS.** `400`, `{"error":"Send the CSV text in \"csv\". Get the expected columns with the import template."}` — a genuinely helpful message, not a stack trace.

### TC-HLP-501: Garbage (non-CSV) content is treated as a header mismatch, not a crash

**User Role:** Admin or Agent with `manage_helpdesk`
**Priority:** Low
**Precondition:** None.

**Steps:**
1. Submit a `csv` value that is plain non-CSV text (`"this is not a csv file at all %%%"`)

**Expected Result:**
- Rejected gracefully as a missing/malformed-header condition, not a 500

- **CONFIRMED LIVE 2026-11-25** (Local, helpdesk-redmine6, localhost:3019, admin, API): **PASS.** `200` (not an error status, but correctly reports zero success): `{"data":{"imported":0,"failed":1,"rows":[{"row":1,"email":null,"success":false,"message":"Missing column(s): firstname, lastname, email, organization, project, support_level"}]}}` — the parser treats the garbage line as a (badly-formed) header row and correctly reports every required column as missing, rather than raising a CSV-parse exception.

> Note: production testcase `#129088` ("Helpdesk - Verify bulk import of customers from a CSV file") is currently marked **Test Case Fail** by a separate QA effort on this org's Redmine. Every case above, on both the UI and the API surface, passed cleanly on this `development`-branch environment (`helpdesk-redmine6`, commit `5fa0d9e`) — the two results may reflect different environments/versions/scenarios; worth reconciling with whoever owns #129088 rather than assuming either result is wrong.

---

## Evidence Map

- Case ID: TC-HLP-037 – TC-HLP-066, plus TC-HLP-058–280 (Organization list filter, Customer list Apply/Clear combined-filter, added 2026-08-24), TC-HLP-049 (SLA dropdown project-scoping in Customer form), TC-HLP-050 (Organization dropdown NOT project-scoped, by design), TC-HLP-042–294 (Edit Customer "Send account information" checkbox gates the update-notification email), TC-HLP-361–297 (SLA/Support Level delete-while-linked-to-customer, in `HELPDESK_SLA_ESCALATION.md`), TC-HLP-065 (an organization's project-scoped Organization-tab visibility is derived from customer project-access selection, not creation origin), TC-HLP-047 (Customer create with identity+password+project-access all in one Save, added 2026-09-01), TC-HLP-038 (Organization create with only required Name, added 2026-09-01), TC-HLP-044/334 (Customer edit-required-only and edit-all-fields, added 2026-09-01 after a background audit workflow), TC-HLP-039/337 (Organization edit-required-only and edit-all-fields, same pass — Organization previously had ZERO Edit-form coverage of any kind); see `HELPDESK_FIELD_VALIDATIONS.md` TC-HLP-113/TC-HLP-312 for these two entities' edit-time validation-error counterparts, TC-HLP-428 – TC-HLP-430 (HD-6 customer project-access Support Package selector/override/propagation, production issue #121289, added 2026-09-28), TC-HLP-432 (one mandatory organization per customer, from a user UX review, added 2026-09-28), TC-HLP-495 – TC-HLP-501 (CSV Import, UI + API, feature #129343, added 2026-11-25)
- Screenshot: `screenshots/<TC-ID>/` (only if a bug is found — see `CLAUDE.md` §6)
- Log: `logs/`
- Bug reference: see `bugs/_index.md`
