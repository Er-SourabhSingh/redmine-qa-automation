# Test Cases — Redmineflux Budget and Audit — Permissions on Upgrade

> Source: production ticket **RBA-014 / #132719** — "Make granting the new Budget & Audit permissions to
> existing roles clear after upgrade." Covers: the no-silent-grant guarantee, `RELEASE_NOTES.md` upgrade notes,
> the `rake redmineflux_budget_and_audit:permissions` dry-run/APPLY/ROLES/PERMISSIONS tool and its suggestion
> rules, the new permission heading's UI placement, the project-module migration, and the explicitly-removed
> Configure-page reminder table.
> **Status: authored 2026-12-16, executed 2026-12-17 — 10/10 Pass (run twice consecutively clean).** Automated as
> `automation/tests/BUDGET_AUDIT_PERMISSIONS_UPGRADE.spec.ts`. Zero application bugs — both core ticket
> guarantees (no silent grant on upgrade; the module switches on automatically, independent of permissions)
> confirmed live via a disposable from-scratch Docker stack that replayed a real version upgrade (pre-rba-014
> commit `76f3b83` → current HEAD `2437c94`); see `docs/BUDGET_AUDIT_HANDOFF.md` Run History for the full
> transcript, including a corrected TC-BGA-117 flag detail (`PERMISSIONS=` requires `ROLES=` too — confirmed a
> deliberate guard in the real `.rake` source, not an oversight) and a Windows-Docker-symlink mount pitfall that
> nearly produced a false "app bug" before the real feature was confirmed working. See
> `reports/BGA-Functional-2026-12-17.md` for the TC-by-TC results.

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: Release 7.0.0 (branch `development`)
- Redmine version: (record at execution time)
- Path: plugins/redmineflux_budget_audit_qa

## Navigation methodology

UI: **Administration → Roles and permissions** (new "Budget and Audit" heading) and **Project → Settings →
Modules**. CLI: `rake redmineflux_budget_and_audit:permissions` run against the Redmine container, with/without
`APPLY=1`, `ROLES=`, `PERMISSIONS=` env vars, as documented in the journal. Do not type admin URLs by hand for
the UI parts; the rake invocation is a legitimate server-side command, not a UI shortcut.

> This ticket is really two independent guarantees that must each be tested on their own, not assumed to imply
> each other: **(1) nothing changes automatically** on a plain Redmine-core upgrade/restart, and **(2) an admin
> who explicitly runs the rake task** gets exactly the scoped, additive grant they asked for — never more, never
> less, and never partially on a bad input.

---

## Functional Cases — no silent grant (the core guarantee)

---

### TC-BGA-113: Upgrading to 7.0.0 grants zero new permissions to any existing role automatically

**User Role:** Admin
**Priority:** High
**Steps:**
1. Before upgrading, record every role's full permission list (export or screenshot Administration → Roles and
   permissions for each role).
2. Perform the plugin upgrade to 7.0.0 (migrations run, including the module-enablement migration) but do
   **not** run the `permissions` rake task.
3. Re-check every role's permission list.

**Expected Result:**
- Not one role has gained **any** of the new Budget and Audit permissions (manage budget rules, view budget
  dashboard, view budget audit log, view budget report, lock_budget_category, manage_approved_hours) as a side
  effect of the upgrade itself.
- This is the ticket's explicit acceptance criterion ("No role gets a permission it did not have unless an
  admin chose it") and the single most important case in this suite — a failure here means every existing
  project silently exposes new budget controls to roles nobody vetted for them.

---

### TC-BGA-114: RELEASE_NOTES.md documents the new permissions and which roles usually need them

**User Role:** Admin / QA (doc review, not UI)
**Priority:** Medium
**Steps:**
1. Open `RELEASE_NOTES.md` in the installed plugin after upgrading to 7.0.0.

**Expected Result:**
- It lists the new permissions by name and states which existing roles typically need each one (e.g. a role
  with "manage approved hours" should usually also get dashboard + audit log access) — enough for an admin to
  act without guessing.

---

## Functional Cases — the rake task

---

### TC-BGA-115: Running the rake task with no flags is a dry run that changes nothing

**User Role:** Admin (server/CLI access)
**Priority:** High
**Steps:**
1. Record the current permission set for every role.
2. Run `rake redmineflux_budget_and_audit:permissions` with no environment variables.
3. Re-check every role's permissions.

**Expected Result:**
- The task prints its suggested changes (a dry-run report) but **applies nothing** — every role's permission
  set is byte-for-byte identical before and after. `APPLY=1` is required to actually change anything.

---

### TC-BGA-116: `APPLY=1` applies the suggested grants

**User Role:** Admin (server/CLI access)
**Priority:** High
**Steps:**
1. Run `rake redmineflux_budget_and_audit:permissions APPLY=1` with no `ROLES`/`PERMISSIONS` scoping.
2. Compare the before/after permission sets for every role against the dry-run report from TC-BGA-115.

**Expected Result:**
- Every suggested grant from the dry run is now actually applied, and nothing else changed — the applied set
  matches the previewed set exactly.

---

### TC-BGA-117: `ROLES=` and `PERMISSIONS=` narrow what gets applied (individually and combined)

**User Role:** Admin (server/CLI access)
**Priority:** High
**Steps:**
1. Reset to a known pre-task permission baseline (new test instance or re-run the role-permission export).
2. Run with `ROLES="Developer"` and `APPLY=1` only (no `PERMISSIONS`) — confirm only Developer's permissions
   changed, and it received every permission the default suggestion rules would give it.
3. Reset again. Run `PERMISSIONS="view_budget_dashboard"` **with no `ROLES=`** — confirm the task aborts cleanly
   (`"Give PERMISSIONS=... together with ROLES=..."`), applying nothing. Then run again with
   `ROLES="Developer,Reporter"` **and** `PERMISSIONS="view_budget_dashboard"` together, `APPLY=1` — confirm both
   named roles gain **only** `view_budget_dashboard`, none of their other suggested permissions.
4. Reset again. Run with `ROLES="Developer"` and `PERMISSIONS="manage_budget_rules"` together, `APPLY=1` — a
   permission TC-BGA-120 confirms is *never* suggested by default.

**Expected Result:**
- Step 2: only the named role(s) are touched.
- **Corrected against the real `.rake` source (confirmed live, 2026-12-17): `PERMISSIONS=` requires `ROLES=` —
  it cannot run standalone.** This is a deliberate guard (`abort 'Give PERMISSIONS=... together with ROLES=...'`
  in `lib/tasks/budget_and_audit.rake`), not an oversight — the ticket's "`ROLES=`/`PERMISSIONS=` to choose
  yourself" phrasing never promised either flag works alone. Step 3's combined run: only the named permission is
  granted, scoped to exactly the named roles — no broader "every eligible role" semantics exist for `PERMISSIONS=`
  alone.
- Step 4: `ROLES=`+`PERMISSIONS=` together force exactly that permission onto exactly that role, **even one the
  default suggestion rules would never pick** — an admin's explicit choice overrides the suggestion gate
  entirely. Confirmed live: Developer gained `manage_budget_rules` despite it never appearing in any default
  suggestion (TC-BGA-120).

---

### TC-BGA-118: The task only adds permissions, never removes existing ones

**User Role:** Admin (server/CLI access)
**Priority:** High
**Steps:**
1. Manually grant a role one of the "never suggested" permissions from TC-BGA-120 (e.g. `manage_budget_rules`)
   directly via Administration → Roles and permissions, so its permission set differs from whatever the task
   would construct from scratch.
2. Run the task with `APPLY=1` (scoped or unscoped).

**Expected Result:**
- The manually-granted permission is still present afterward — the task's additive grants are layered on top,
  never replacing or recalculating the role's full permission set from a template.

---

### TC-BGA-119: Unknown role or permission names abort the run cleanly, with nothing partially applied

**User Role:** Admin (server/CLI access)
**Priority:** High
**Steps:**
1. Record a permission baseline.
2. Run `rake redmineflux_budget_and_audit:permissions ROLES="DoesNotExistRole" APPLY=1`.
3. Reset and run `rake redmineflux_budget_and_audit:permissions PERMISSIONS="not_a_real_permission" APPLY=1`.
4. Re-check permissions after each.

**Expected Result:**
- Both runs abort with a clear error naming the unrecognized role/permission, and **no** permission change is
  applied anywhere as a side effect of the aborted run — not even to other, validly-named roles/permissions
  that happened to also be in scope.

---

### TC-BGA-120: The task's suggestion rules match the documented defaults

**User Role:** Admin (server/CLI access)
**Priority:** Medium
**Steps:**
1. On a fresh baseline, create/identify: Role A with "manage approved hours" only, Role B with "view time
   entries" only, Role C with neither.
2. Run the task in dry-run mode (no `APPLY`) and read its suggestions for each role.

**Expected Result:**
- Role A is suggested **dashboard + audit log** access.
- Role B is suggested **dashboard access only** (not audit log).
- Role C gets no suggestions.
- **No role**, regardless of its existing permissions, is ever suggested `manage_budget_rules`,
  `lock_budget_category`, or `view_budget_report` — the ticket states rules, locks and the global report are
  never suggested by this task at all, so these three must be absent from every role's suggestion list in this
  run.

---

## UI Placement Cases

---

### TC-BGA-121: New permissions sit under their own "Budget and Audit" heading; module migration enables the project module without touching role permissions

**User Role:** Admin
**Priority:** Medium
**Steps:**
1. Administration → Roles and permissions → open any role's permission list and locate the new permissions.
2. On a project that existed **before** the 7.0.0 upgrade, open Project → Settings → Modules after upgrading
   (without running the rake task).

**Expected Result:**
- All six new permissions appear grouped under their own **"Budget and Audit"** section/heading, not scattered
  loose among unrelated Redmine core permission groups.
- The pre-existing project's **Budget and Audit module is already enabled** (the migration switched it on
  automatically) — this is a UI/module-visibility change and is independent of the permission guarantee: the
  module being on does **not** mean any role gained the view/manage permissions needed to actually use it
  (cross-check against TC-BGA-113 — both must hold simultaneously, module on + permissions untouched).

---

### TC-BGA-122: The originally-planned Configure-page reminder/role table is absent (explicitly removed)

**User Role:** Admin
**Priority:** Low
**Steps:**
1. Administration → Plugins → Budget and Audit → **Configure**.

**Expected Result:**
- No reminder banner or per-role permission table appears on this page — per the journal, this was built and
  then explicitly removed on request in favour of `RELEASE_NOTES.md` and the rake task. Confirming its absence
  here prevents it from later being misreported as a missing/broken feature.

---

## Evidence Map

| Case ID | Screenshot | Log | Bug reference |
|---------|------------|-----|---------------|
| TC-BGA-113–120, 122 | — (CLI/doc-review TCs, no UI to capture) | `automation/tests/BUDGET_AUDIT_PERMISSIONS_UPGRADE.spec.ts`, run twice, 2026-12-17 | — |
| TC-BGA-121 | — | Same spec (UI-placement half); module-migration half verified via a disposable upgrade-replay Docker stack, see `docs/BUDGET_AUDIT_HANDOFF.md` Run History | — |
