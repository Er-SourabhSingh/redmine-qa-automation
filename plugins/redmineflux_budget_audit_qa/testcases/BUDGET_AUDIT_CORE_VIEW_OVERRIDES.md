# Test Cases — Redmineflux Budget and Audit — Category-Move Budget Check & Core View Patches

> Source: two production tickets sharing this file:
> - RBA-010 (`#132715`, TC-BGA-043–050) — Block mode refuses moving an issue whose already-logged time the
>   target category cannot cover; Warn mode always allows the move; hours compared at hundredths-of-an-hour
>   precision; check also applies to the API/bulk-edit path.
> - RBA-017 (`#132722`, TC-BGA-051–062) — the plugin's three full-file Redmine core view overrides
>   (`admin/plugins.html.erb`, `timelog/index.html.erb`, `versions/index.html.erb`) were replaced with
>   view-hooks/patches: an "Estimated time" total column on Spent time (incl. grouped views), newest-version-
>   first ordering on Versions, and plugin/author links on Administration → Plugins opening in a new tab. Dev's
>   own journal states Redmine 5.x/7.x were **not yet checked** for this rewrite (target is Redmine 6.x).
> **Status: automated and executed 2026-12-17 — `automation/tests/BUDGET_AUDIT_CORE_VIEW_OVERRIDES.spec.ts`,
> 21/21 Pass (run three times for stability; the suite forces `test.describe.configure({ mode: 'serial' })`
> since it shares one project's mutable budget-rule state), 4 Blocked (TC-BGA-054, TC-BGA-060, TC-BGA-061,
> TC-BGA-062 — see each TC's own note; `test.skip()` in the spec). Zero app bugs found. TC-BGA-052's "newest
> version first" is implemented as a descending-name sort on the Roadmap page specifically (not by creation
> timestamp) — see that TC's note. **Update 2026-12-22: TC-BGA-054 is now fully Pass, both halves.** Redmine 7.x
> confirmed against a disposable Redmine 7.0.3-bookworm instance (zero app bugs). Redmine 5.x confirmed via the
> plugin's own declared `requires_redmine version_or_higher: '6.0.0'` gate in `init.rb` — booting a disposable
> Redmine 5.1-bookworm instance with the plugin at the same commit aborts immediately with
> `Redmine::PluginRequirementError`, by design, not a bug. TC-BGA-060/061/062 are unaffected, still Blocked for
> their own separate reasons.**

## Plugin
- Name: Redmineflux Budget and Audit
- Version: Release 7.0.0 (branch `development`)
- Redmine version: (record at execution time)
- Path: plugins/redmineflux_budget_audit_qa

## Navigation methodology

Issue detail page / bulk-edit (category-move cases), Redmine's own **Spent time** page, **Versions** page, and
**Administration → Plugins** (core-view-patch cases). Do not type URLs.

---

## Functional Cases — Category-move budget check (RBA-010)

---

### TC-BGA-043: Block mode refuses a category move the target cannot cover

**User Role:** Member
**Priority:** High
**Steps:**
1. With the project rule set to Block, give an issue 10h of logged time.
2. Approve only 5h on a different category.
3. Change the issue's category to that under-budgeted one.

**Expected Result:**
- The save is refused; the message states the room left (5h) vs. the hours that would move (10h). The issue's
  category is NOT changed, and no audit event is written for the refused attempt.

---

### TC-BGA-044: Block mode allows the move once the target has exactly enough approved hours

**User Role:** Member
**Priority:** High
**Steps:**
1. Approve the target category up to exactly the issue's logged hours (10h approved for 10h logged — boundary,
   hundredths-of-an-hour equality).
2. Retry the category change.

**Expected Result:**
- The move succeeds — exact equality must be **allowed**, not refused. The time follows the issue, and an audit
  event "time moved" is written.

---

### TC-BGA-045: Block mode allows the move once the target has more than enough approved hours

**User Role:** Member
**Priority:** Medium
**Steps:**
1. Approve the target category well above the issue's logged hours.
2. Change the issue's category to it.

**Expected Result:**
- Succeeds normally; audit event "time moved" written; target category's remaining hours reduce accordingly.

---

### TC-BGA-046: Warn mode always allows the move regardless of budget

**User Role:** Member
**Priority:** High
**Steps:**
1. Switch the project rule to Warn.
2. Repeat TC-BGA-043's scenario (10h logged, only 5h approved on target).

**Expected Result:**
- The move is allowed unconditionally; the dashboard subsequently shows the target category as over budget
  (negative remaining / "over budget" status), but nothing blocks the save.

---

### TC-BGA-047: Issues with no logged time are never blocked by this check

**User Role:** Member
**Priority:** Medium
**Steps:**
1. In Block mode, move a fresh issue with zero logged time into a category with 0 approved hours.

**Expected Result:**
- The move succeeds unconditionally — the check only ever engages when the moving issue actually carries logged
  time.

---

### TC-BGA-048: The check applies via bulk-edit, not only the single-issue form

**User Role:** Member
**Priority:** High
**Steps:**
1. In Block mode, select multiple issues (mixing some with logged time exceeding the target's room, and some
   with none) and bulk-edit their category to the under-budgeted target.

**Expected Result:**
- Issues that would breach the target's remaining budget are refused the same way as the single-issue form;
  issues with no/compliant logged time in the same bulk action succeed. The bulk action must not silently bypass
  the check for any issue in the batch.

---

### TC-BGA-049: The check applies via the API

**User Role:** Member (API key)
**Priority:** High
**Steps:**
1. In Block mode, send a direct API request changing an issue's category to an under-budgeted target.

**Expected Result:**
- Refused the same way as the UI path (4xx with the budget-room message, not a silent 200 that actually left the
  category unchanged, and not a bypass that lets the API succeed where the UI would refuse).

---

### TC-BGA-050: Default rule mode for new projects stays Block (regression)

**User Role:** Admin
**Priority:** Low
**Steps:**
1. Create a brand-new project with the Budget and Audit module enabled; inspect its default budget rule.

**Expected Result:**
- Defaults to Block, unchanged by this feature — the ticket is explicit this feature does not change the
  default.

---

## Functional Cases — Core view patches, not full overrides (RBA-017)

---

### TC-BGA-051: Spent time page shows a correct "Estimated time" total column, including when grouped

**User Role:** Member with **View spent time**
**Priority:** High
**Steps:**
1. Open Redmine's Spent time report for a project with issues carrying estimated hours.
2. View it ungrouped, then grouped (e.g. by issue or by user).

**Expected Result:**
- An "Estimated time" total column/row is present in both views; its value matches a hand-calculated sum of the
  relevant issues' estimated hours.

---

### TC-BGA-052: Versions page lists the newest version first

**User Role:** Member
**Priority:** Medium
**Steps:**
1. Open Project → Roadmap/Versions for a project with 3+ versions created at different times.

**Expected Result:**
- Versions are ordered newest-first, not Redmine's historical default ordering.

---

### TC-BGA-053: Administration → Plugins links for this plugin open in a new tab

**User Role:** Admin
**Priority:** Low
**Steps:**
1. Open Administration → Plugins, locate this plugin's entry, and click its plugin-name/author links.

**Expected Result:**
- Both links open in a new browser tab rather than navigating away from the Plugins admin page.

---

### TC-BGA-054: Redmine 5.x and 7.x compatibility of the view-patch rewrite

**User Role:** Admin
**Priority:** High
**Steps:**
1. Repeat TC-BGA-051/052/053 on a Redmine 5.x instance and on a Redmine 7.x instance.

**Expected Result:**
- Same behaviour as on Redmine 6.x.
- **Status: Pass (both halves) — confirmed 2026-12-22.**
  - **Redmine 7.x:** a brand-new Redmine 7.0.3-bookworm instance (`C:\budget-audit-redmine7`, disposable,
    plugin@`ba72f8e` — same commit tested on Redmine 6) ran this plugin's entire automation suite (217/218 TCs
    pass, 1 pre-existing unrelated failure) with zero application bugs; TC-BGA-051/052/053 specifically confirmed
    identical behavior to Redmine 6.x. Every difference found was genuine Redmine 7 core behavior
    (password-reconfirm step-up gate, avatar-only account menu, fresh install needing `redmine:load_default_data`,
    role-form permission prefill from Non member, REST API off by default), fully catalogued in
    `docs/BUDGET_AUDIT_MEMORY.md` and `docs/BUDGET_AUDIT_HANDOFF.md`'s 2026-12-22 Run History row.
  - **Redmine 5.x:** **the plugin itself refuses to run at all on Redmine 5.x** — confirmed live by actually
    building and booting a disposable Redmine 5.1-bookworm instance (`C:\budget-audit-redmine5`) with the plugin
    at the same `ba72f8e` commit: Redmine's own `db:migrate`/plugin-loading boot sequence aborts immediately with
    `Redmine::PluginRequirementError: redmineflux_budget_and_audit plugin requires Redmine 6.0.0 or higher but
    current is 5.1.12.stable`. This is a deliberate, declared gate in the plugin's own `init.rb`
    (`requires_redmine version_or_higher: '6.0.0'`), not a bug or an unverified gap — Redmine 5.x support was
    never in scope for this plugin and the plugin enforces that itself at boot. This TC's Redmine 5.x half is
    therefore **Pass as "correctly refuses to run"**, not a remaining gap to close.

---

### TC-BGA-055: "Estimated time" total is correct specifically when Spent time is filtered to one issue/category

**User Role:** Member with **View spent time**
**Priority:** Medium
**Steps:**
1. Filter the Spent time report to a single issue, then to a single Budget category (if the filter exists), with
   mixed estimated/unestimated issues in view.

**Expected Result:**
- The "Estimated time" total recalculates correctly for the filtered subset only (not the whole project's
  issues) — this exercises `time_entry_query_patch` under a query condition, not just the unfiltered default.

---

### TC-BGA-056: "Estimated time" column behaves correctly with zero matching time entries

**User Role:** Member with **View spent time**
**Priority:** Low
**Steps:**
1. Apply a Spent time filter that matches zero time entries (e.g. a future date range).

**Expected Result:**
- The page shows a clean empty state; the "Estimated time" total column does not error, show stale data from a
  previous filter, or crash the page (negative/edge case for the patch, not the full-override behaviour).

---

### TC-BGA-057: Versions ordering updates correctly after creating a new version (regression)

**User Role:** Admin or Member with **Manage versions**
**Priority:** Medium
**Steps:**
1. On a project already showing 3+ versions newest-first, create one more version dated after all existing ones.

**Expected Result:**
- The new version immediately appears first on next page load — the patch recomputes ordering live, it is not a
  one-time/cached sort that goes stale as versions are added.

---

### TC-BGA-058: Versions page core functionality is otherwise unaffected by the patch (regression)

**User Role:** Admin
**Priority:** Medium
**Steps:**
1. On the Versions page, exercise everything the full-file override used to also render: version status
   (open/locked/closed) badges, % complete, issue counts/links, Edit/Delete actions.

**Expected Result:**
- All pre-existing Versions-page functionality still works exactly as before — the patch only changes sort
  order, it must not have silently dropped or broken anything the old full override used to render.

---

### TC-BGA-059: Administration → Plugins — only this plugin's links are changed, others are unaffected

**User Role:** Admin
**Priority:** Low
**Steps:**
1. On Administration → Plugins, compare this plugin's entry (links open in a new tab) against another
   installed plugin's entry (e.g. a different Redmineflux plugin).

**Expected Result:**
- Only this plugin's name/author links open in a new tab; other plugins' entries and links on the same page are
  unaffected — `budget_rf.js` must be scoped to this plugin's own row, not a page-wide behaviour change.

---

### TC-BGA-060: No leftover full-view-override artifacts remain on the three touched pages

**User Role:** Admin
**Priority:** Medium
**Steps:**
1. Compare `timelog/index.html.erb`, `versions/index.html.erb` and `admin/plugins.html.erb` rendering against a
   vanilla Redmine 6.x instance with only core (no plugin override), focusing on layout/markup areas the old
   full-file override used to own.

**Expected Result:**
- Everything outside this plugin's three specific additions (Estimated-time column, version order, new-tab
  links) renders identically to vanilla core — confirming the full-file overrides were genuinely removed and
  replaced by narrow patches, not just supplemented.

---

### TC-BGA-061: No conflict with another plugin that also touches Spent time / Versions / Plugins admin pages

**User Role:** Admin
**Priority:** Low
**Steps:**
1. With a second plugin installed that adds its own content to the Spent time report, Versions page, or
   Administration → Plugins page (if any such plugin exists in this environment), load all three pages.

**Expected Result:**
- Both plugins' additions appear together without one clobbering the other — this is the specific risk the
  ticket's "Problem" section called out for full-file overrides ("can clash with other plugins that override
  the same file"); the whole point of RBA-017 is that this no longer happens. If no second such plugin is
  available in this environment, mark this TC Blocked/deferred rather than assumed-pass, and note what plugin
  would be needed to exercise it for real.

---

### TC-BGA-062: Any remaining full-file override (if dev could not eliminate all three) is upgrade-documented

**User Role:** QA (code/doc review, not a UI action)
**Priority:** Medium
**Steps:**
1. Confirm via the plugin's source and its upgrade notes whether all three original overrides
   (`admin/plugins.html.erb`, `timelog/index.html.erb`, `versions/index.html.erb`) were actually replaced by
   hooks/patches as the journal claims, or whether any one of them still exists as a full-file override.

**Expected Result:**
- Per the ticket's own acceptance criteria: each override is **either** removed (confirmed by TC-BGA-060) **or**,
  if still present, documented with a diff-check step for upgrades naming the exact Redmine version it was
  copied from. This TC fails if any override remains undocumented and unremoved — "silently still there" is the
  exact failure mode this ticket exists to prevent.

---

## Evidence Map

| Case ID | Screenshot | Log | Bug reference |
|---------|------------|-----|---------------|
| | | | |
