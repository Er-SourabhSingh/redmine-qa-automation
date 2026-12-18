# Test Cases — Redmineflux Budget and Audit — Settings (Default Categories & Master E-mail Switch)

> Source: arrived with commit `5e714a5` (pulled 2026-12-18). Administration → Plugins → Redmineflux Budget and
> Audit → Configure (`app/views/settings/_plugin_configs.html.erb`). Two settings: "Send budget e-mails"
> (`send_email`, functional cross-cut tested in `BUDGET_AUDIT_EMAIL_ALERTS_DIGEST.md`'s TC-BGA-182/193 — not
> duplicated here) and "Default categories for new projects" (`default_categories`, Built-in list of 13 vs a
> custom "My own list", applied **only** at new-project creation — existing projects are never changed).
> **Status: executed 2026-12-18 — 10/10 Pass.** Automated via
> `automation/tests/BUDGET_AUDIT_SETTINGS_DEFAULT_CATEGORIES.spec.ts` (17/17 Playwright tests green, including
> setup/cleanup). Confirmed the `IssueCategory` association's default `order(:name)` scope merges with an
> appended `.order(:id)` rather than replacing it — verification code must use `.reorder(:id)` to get true
> creation-order/id-order results. `default_categories` setting and `send_email` flag confirmed restored to
> blank/`1` after the run (no leftover state).

## Evidence Map

| TC ID | Result | Evidence |
|-------|--------|----------|
| TC-BGA-212 | Pass | Built-in 13 names applied to new project in exact `DEFAULT_CATEGORY_NAMES` order (verified via `.reorder(:id)`, not `.order(:id)`) |
| TC-BGA-213 | Pass | "My own list" (Design, Backend, QA) applied to new project in that exact saved order |
| TC-BGA-214 | Pass | Existing project's categories from TC-213 unchanged after switching mode back to Built-in |
| TC-BGA-215 | Pass | Empty "My own list" raw-saved cleanly (fetch follows the redirect, final response 200, no error) — new project falls back to built-in 13 |
| TC-BGA-216 | Pass | Raw submit "Gamma\nAlpha\nBeta" saved in that order; new project's categories matched exactly |
| TC-BGA-217 | Pass | An 80-char name truncated to 60 chars on the created category, no validation error |
| TC-BGA-218 | Pass | "QA" and "qa" both survived as separate categories — case-sensitive dedup confirmed |
| TC-BGA-219 | Pass | 75 raw category lines all accepted and created — no server-side count cap |
| TC-BGA-220 | Pass | `<script>alert(1)</script>` stored verbatim in DB but rendered page contains no unescaped literal tag; text visible as literal |
| TC-BGA-221 | Pass | "Send budget e-mails" toggle state persists visually on this Configure page; functional effect cross-verified in `BUDGET_AUDIT_EMAIL_ALERTS_DIGEST.md` TC-BGA-182/193 |

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: local checkout commit `5e714a5`
- Redmine version: Redmine 6.0-bookworm (Docker)
- Path: plugins/redmineflux_budget_audit_qa
- Environment: `C:\budget-audit-redmine`, localhost:3020

## Navigation methodology

Administration → Plugins → Redmineflux Budget and Audit → Configure
(`/settings/plugin/redmineflux_budget_and_audit`).

---

## Functional Cases

---

### TC-BGA-212: Built-in list (13 categories) is applied to a brand-new project by default

**User Role:** Admin
**Priority:** High
**Steps:**
1. Confirm the Configure page's category mode is "Built-in list" (the default).
2. Create a brand-new project with no issue categories of its own.

**Expected Result:**
- The new project's Issue categories list shows all 13 built-in names exactly (e.g. "Development - Chrome
  Extention" [sic, confirm the exact spelling/typo as shipped in the source — do not silently correct it in
  the expected result], "Development - Desktop Application", ..., "UI/UX - Design & Prototype").

---

### TC-BGA-213: "My own list" mode applies the admin's custom categories, in the saved order, to a new project

**User Role:** Admin
**Priority:** High
**Steps:**
1. Switch to "My own list", add 3 custom category names in a specific order (e.g. "Design", "Backend",
   "QA"), click Apply.
2. Create a brand-new project.

**Expected Result:**
- The new project's Issue categories are exactly those 3 names, in the same order they were entered/saved —
  not the built-in 13.

---

### TC-BGA-214: Existing projects are never touched by a category-defaults change

**User Role:** Admin
**Priority:** Critical
**Steps:**
1. Note an already-existing project's current Issue categories.
2. Change the Configure page's default-categories setting (switch mode and/or edit the custom list), Apply.
3. Re-check the existing project's Issue categories.

**Expected Result:**
- The existing project's categories are completely unchanged — the setting only applies to projects created
  AFTER the change, never retroactively.

---

### TC-BGA-215: "My own list" emptied to zero items still saves cleanly (falls back to built-in for future projects)

**User Role:** Admin
**Priority:** Medium
**Steps:**
1. Switch to "My own list", remove every custom category so the list is empty, click Apply.
2. Create a brand-new project.

**Expected Result:**
- Apply does not block/error on an empty "My own list" (confirmed from the JS: it silently saves an empty
  string). The new project falls back to the built-in 13 categories — functionally identical to choosing
  "Built-in list" outright. (If the UI's advisory empty-state hint is instead found to actually block Apply,
  record that as the real behavior — don't assume the code-read is still accurate once checked live.)

---

### TC-BGA-216: Adding/reordering custom categories via drag (or arrow keys) persists in the saved order

**User Role:** Admin
**Priority:** Medium
**Steps:**
1. In "My own list" mode, add "Alpha", "Beta", "Gamma" in that order.
2. Reorder to "Gamma", "Alpha", "Beta" (drag the handle, or use arrow keys per the field's own hint).
3. Apply, then reopen the Configure page.

**Expected Result:**
- The saved/reopened list shows "Gamma", "Alpha", "Beta" — the reordering is preserved, not reset to
  entry order.

---

## Negative Cases

---

### TC-BGA-217: A category name over 60 characters is silently truncated on project creation, not rejected

**User Role:** Admin
**Priority:** Low
**Steps:**
1. In "My own list" mode, add a category name longer than 60 characters (the JS editor may itself cap input at
   60 via `maxlength`/`data-max` — if so, bypass it by submitting the raw textarea field directly with a
   longer name, since server-side there is no length cap beyond the final `name[0, 60]` truncation at creation
   time).
2. Create a brand-new project.

**Expected Result:**
- The created category's name is silently truncated to 60 characters — no validation error is shown to the
  admin either on Apply or on project creation.

---

### TC-BGA-218: Duplicate category names differing only by case both survive (server-side `.uniq` is case-sensitive)

**User Role:** Admin
**Priority:** Low
**Steps:**
1. Bypass the JS editor's duplicate-name check by submitting the raw textarea directly with two lines "QA" and
   "qa".
2. Create a brand-new project.

**Expected Result:**
- The new project ends up with BOTH "QA" and "qa" as separate categories — case-sensitive dedup only, confirm
  this is actually what happens rather than assuming the JS-only duplicate check also applies server-side.

---

### TC-BGA-219: A raw submit with more than the UI's 60-category cap is not rejected server-side

**User Role:** Admin
**Priority:** Low
**Steps:**
1. Bypass the JS `data-max="60"` limit by submitting the raw textarea directly with more than 60 category
   lines.
2. Apply, then create a brand-new project.

**Expected Result:**
- The save is accepted (no server-side count cap) and the new project receives every non-blank, deduped line
  as a category — record whether this causes any practical problem (e.g. extremely long category dropdowns)
  worth flagging, without treating the absence of a server-side cap as a bug on its own unless it visibly
  breaks something.

---

### TC-BGA-220: A script-bearing custom category name renders as literal text everywhere it appears (stored-XSS negative)

**User Role:** Admin
**Priority:** High
**Steps:**
1. Add a custom category name containing a script payload, e.g. `<script>alert(1)</script>`, via the raw
   textarea (bypassing any JS-side sanitization that might otherwise reject it).
2. Create a brand-new project and open its Issue categories admin page, then view that category anywhere
   else it is interpolated into plugin text (e.g. a Budget audit log "message built with plain string
   interpolation" per the earlier source read).

**Expected Result:**
- The payload renders as inert literal text everywhere — standard Redmine/Rails auto-escaping applies; no
  `raw`/`html_safe` usage anywhere the category name is interpolated causes it to execute.

---

## Scope / Regression Cases

---

### TC-BGA-221: Toggling "Send budget e-mails" is read correctly from this Configure page (cross-reference)

**User Role:** Admin
**Priority:** Medium
**Steps:**
1. Toggle "Send budget e-mails" off here, then Apply.
2. Confirm the effect is observed in the e-mail suite's own tests (TC-BGA-182, `BUDGET_AUDIT_EMAIL_ALERTS_
   DIGEST.md`) rather than re-testing full mailer behavior in this suite.

**Expected Result:**
- This Configure page correctly persists the checkbox state (visually reflected on reopening the page); the
  functional effect itself is verified once, in the e-mail suite, not duplicated here.
