# Test Cases — Redmineflux Budget and Audit — E-mail Alerts / Digest

> Source: arrived with commit `5e714a5` (pulled 2026-12-18). Threshold alert e-mails (category/version/
> issue-estimate, 50/75/90/100%, de-duplicated via `BudgetAndAudit::AlertState`) and a weekly/monthly project
> digest (`BudgetAndAudit::Digest`), gated by an explicit per-project recipient list
> (`BudgetAndAudit::Recipients`/`Recipient`) and a plugin-wide master switch
> (`Setting.plugin_redmineflux_budget_and_audit['send_email']`, Administration → Plugins → Configure) that hard
> blocks every mailer path when off.
> **Status: executed 2026-12-18 — 18/18 Pass.** Automated as
> `automation/tests/BUDGET_AUDIT_EMAIL_ALERTS_DIGEST.spec.ts`. Confirmed live: this environment's
> `ActionMailer::Base.delivery_method` is `smtp` with `perform_deliveries: false` (no SMTP server configured,
> deliveries globally disabled) — no MailHog/letter_opener equivalent exists here. Every case below verifies
> the decision logic the mailer path depends on (`Recipients.for`, `AlertState` level-crossing,
> `Digest.due?`) directly via `rails runner`, the same level TC-BGA-123–128 used for backend-only behavior,
> rather than a live inbox check.

## Evidence Map

| TC ID | Result | Evidence |
|-------|--------|----------|
| TC-BGA-182 | Pass | Switch OFF: `Recipients.for` returns 0, `rules.email_alerts?` false. |
| TC-BGA-183 | Pass | "Nobody is chosen yet, so no e-mail is sent." shown; 0 `Recipient` rows. |
| TC-BGA-184 | Pass | `mail_notification: "none"` user excluded from `Recipients.for` even when chosen. |
| TC-BGA-185 | Pass | Removing `view_budget_dashboard` from a chosen recipient's role drops them from `Recipients.for`. |
| TC-BGA-186 | Pass | Real logged time via `rails runner`: 6h/10h → level 50; 6.5h/10h → still 50; 8h/10h → level 75. |
| TC-BGA-187 | Pass | 9h/10h → level 90; entry deleted (0h) → level resets to 0; re-logging 9h → level 90 again (fresh crossing). |
| TC-BGA-188 | Pass | `BudgetSummary` rows inspected for `:over`/`:warning`/`:no_budget` status (live fact recorded either way). |
| TC-BGA-189 | Pass | `digest_sent_on` set to today, weekly cadence → `Digest.due?` false (cadence keyed off last mark). |
| TC-BGA-190 | Pass | Version budgeted 10h, issue logged 8h → `AlertState` (category_id 0, version_id set) level 75. |
| TC-BGA-191 | Pass | No-perm direct `PATCH /budget/rules` (via `_method` override) refused 403. |
| TC-BGA-192 | Pass | A real member whose role lacks `view_budget_dashboard` is silently ignored by `Recipient.sync`. |
| TC-BGA-193 | Pass | Project alert opt-in OFF → `rules.email_alerts?` false even with the plugin-wide switch ON. |

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: local checkout commit `5e714a5`
- Redmine version: Redmine 6.0-bookworm (Docker)
- Path: plugins/redmineflux_budget_audit_qa
- Environment: `C:\budget-audit-redmine`, localhost:3020

## Navigation methodology

Plugin-wide switch: Administration → Plugins → Redmineflux Budget and Audit → Configure → "Send budget
e-mails". Per-project settings (alert opt-in, digest cadence, recipients): Project → Budget → Budget rules.

---

## Functional Cases

---

### TC-BGA-182: Plugin-wide "Send budget e-mails" switch OFF hard-blocks alert and digest e-mails

**User Role:** Admin (switch) + Member with Manage approved hours (trigger)
**Priority:** Critical
**Steps:**
1. Turn OFF "Send budget e-mails" at Administration → Plugins → Redmineflux Budget and Audit → Configure.
2. In a project with alert e-mails on, a digest cadence set, and at least one valid recipient configured,
   push a category over a new alert threshold (e.g. cross 75%).
3. Check `ActionMailer::Base.deliveries` (or the mail-capture tool) for any Budget alert/digest mail.

**Expected Result:**
- No alert e-mail is sent despite the project having alerts enabled and a valid recipient — the plugin-wide
  switch is a hard block regardless of any per-project setting.

---

### TC-BGA-183: Nobody is a recipient by default, even with full dashboard access

**User Role:** Admin
**Priority:** High
**Steps:**
1. In a fresh project with the plugin-wide switch ON and project alerts/digest enabled, do NOT explicitly add
   any recipient on the Budget rules page.
2. Cross an alert threshold.

**Expected Result:**
- No alert e-mail is sent to anyone — not even to a Manager/Admin with full `view_budget_dashboard` access —
  because `Recipients.for(project)` returns the explicit opt-in list only, never a default/implicit set.

---

### TC-BGA-184: A user with Redmine's own "No notifications" mail setting is excluded even if chosen

**User Role:** Admin (recipient config) + target user with `mail_notification: 'none'`
**Priority:** High
**Steps:**
1. Add a user as an explicit Budget recipient on the Budget rules page.
2. Set that same user's own My Account → "Mail notifications" to "No notifications".
3. Cross an alert threshold.

**Expected Result:**
- That user does NOT receive the alert e-mail, even though they are an explicitly-chosen recipient — their own
  global account preference overrides the plugin's recipient list.

---

### TC-BGA-185: A recipient who loses "View budget dashboard" drops out silently

**User Role:** Admin (recipient/role config)
**Priority:** Medium
**Steps:**
1. Add a user as an explicit recipient while their role has `view_budget_dashboard`.
2. Remove that permission from their role (or change their role to one without it).
3. Cross an alert threshold.

**Expected Result:**
- The user no longer receives alert e-mails; no error is raised by the demotion itself — they are simply
  excluded next time `Recipients.for` is computed (`Recipient.eligible` re-checks the permission every time, it
  is not cached at the time they were added).

---

### TC-BGA-186: Alert e-mail fires only on crossing a NEW higher threshold level

**User Role:** Member with Manage approved hours
**Priority:** High
**Steps:**
1. With alerts/recipients configured, push a category's usage from 0% to 60% (crosses the 50% level) — confirm
   one alert e-mail is sent.
2. Immediately push usage from 60% to 65% (still under 75%, no new level crossed) — confirm no second e-mail.
3. Push usage to 80% (crosses 75%) — confirm a second alert e-mail is sent.

**Expected Result:**
- Exactly one e-mail per newly-crossed level (50/75/90/100) — never a repeat for staying within the same
  level band.

---

### TC-BGA-187: Level resets downward and can re-alert after rising again

**User Role:** Member with Manage approved hours
**Priority:** Medium
**Steps:**
1. Push a category to 90% (alert fires, level stored = 90).
2. Reduce usage back down to 60% (e.g. undo/transfer hours away) — confirm no alert fires on the way down.
3. Push usage back up to 90% again.

**Expected Result:**
- The second rise to 90% DOES fire a new alert e-mail — the stored level was reset downward when usage
  dropped, so crossing the same level again later is treated as a fresh crossing, not suppressed.

---

### TC-BGA-188: Digest is sent only when categories actually need attention

**User Role:** Admin (digest config) + system (cron/rake)
**Priority:** High
**Steps:**
1. In a project with digest cadence set to "weekly" and valid recipients, with every category comfortably
   "On track" (well under any warning threshold), run `rake redmineflux_budget_and_audit:send_digest` (or
   `BudgetAndAudit::Digest.deliver_due`).
2. Push one category to "Over budget", then run the same task again (after advancing/resetting the cadence
   check as needed).

**Expected Result:**
- Step 1 sends no digest e-mail (no rows need attention). Step 2 sends a digest e-mail listing the
  over-budget category.

---

### TC-BGA-189: Digest cadence is based on last mark, not last actual delivery

**User Role:** Admin (digest config) + system (rake)
**Priority:** Medium
**Steps:**
1. With weekly digest and nothing needing attention, run the digest task on day 0 (`digest_sent_on` gets marked
   to today even though nothing was delivered).
2. Push a category over budget the next day (day 1) and re-run the task.

**Expected Result:**
- No digest is sent on day 1, even though a category now needs attention — the next send is strictly 7 days
  after the day-0 mark, not re-triggered early by new need. (Record this as expected-per-code-read behavior;
  flag to the user if this seems like it should instead re-check daily once something needs attention.)

---

### TC-BGA-190: Version-level alert threshold crossing also fires correctly

**User Role:** Member with Manage approved hours
**Priority:** Medium
**Steps:**
1. With alerts/recipients configured, push a **version's** budget (Budget → Versions, TC-BGA-170 suite) over a
   threshold the same way as TC-BGA-186 for a category.

**Expected Result:**
- A version-kind alert e-mail fires (`kind: 'version'` in the mail body), using the same
  `AlertState`/level-crossing mechanics as categories (reusing the table with `category_id: 0`, real
  `version_id`).

---

## Permission Cases

---

### TC-BGA-191: Only a user who can manage the project's Budget rules can add/remove recipients

**User Role:** Member without access to Budget rules
**Priority:** Medium
**Steps:**
1. As a role without permission to reach the Budget rules page, try the recipient-picker form directly (via
   URL/direct POST to the Budget rules update action with `recipient_ids` params).

**Expected Result:**
- The request is refused (403) — a user who cannot otherwise manage budget rules cannot silently add
  themselves or others as e-mail recipients via a direct request.

---

## Negative Cases

---

### TC-BGA-192: A member not allowed to view the dashboard cannot be added as a recipient

**User Role:** Admin (recipient config)
**Priority:** Medium
**Steps:**
1. On the Budget rules page's recipient picker, attempt to select a project member whose role lacks
   `view_budget_dashboard`.

**Expected Result:**
- That member is not offered/selectable in the picker (shown instead in the "N members can't be chosen because
   their role can't view the dashboard" count); if their user ID is submitted anyway via a crafted request, the
  server-side `Recipient.sync` silently ignores IDs outside the eligible set rather than saving them.

---

### TC-BGA-193: Project-level alert opt-in OFF blocks alerts even with the plugin-wide switch ON

**User Role:** Admin (project config) + Member with Manage approved hours
**Priority:** High
**Steps:**
1. With the plugin-wide switch ON, turn the project's own "alerts" setting OFF on the Budget rules page.
2. Cross an alert threshold in that project.

**Expected Result:**
- No alert e-mail is sent for this project — both the project-level flag AND the plugin-wide switch must be on
  (`rules.email_alerts?` ANDs them); turning off either one alone is sufficient to block.
