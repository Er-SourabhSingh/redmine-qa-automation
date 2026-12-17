# Test Cases — Redmineflux Budget and Audit — Project Overview Card

> Source: production ticket **RBA-011 / #132716** — "Project Overview card: show a red 'No budget' chip instead
> of '—' when hours are spent but none are approved," plus its journal's own `rba-030` follow-up note gating the
> card on the **View budget dashboard** permission.
> **Status: authored 2026-12-16, executed 2026-12-17 — 7/8 Pass, 1 Blocked (TC-BGA-110, run twice consecutively
> clean).** Automated in `automation/tests/BUDGET_AUDIT_OVERVIEW_CARD.spec.ts`. Zero app bugs — the "No budget"
> chip feature works exactly per the ticket once a correct approved=0/spent>0 fixture is built (Block-mode
> enforcement, set by an earlier suite, must be switched to Warn only just long enough to log the fixture's
> time, then restored). TC-BGA-110 is Blocked — this environment has no Scarlet theme installed. See
> `reports/BGA-Functional-2026-12-17.md` and `docs/BUDGET_AUDIT_HANDOFF.md`.

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: Release 7.0.0 (branch `development`)
- Redmine version: (record at execution time)
- Path: plugins/redmineflux_budget_audit_qa

## Navigation methodology

Open a project → **Overview** tab (Redmine's own project landing page). Do not type URLs. The card under test is
the plugin's "Hours approved per category" card on this page.

> The ticket's own acceptance criteria are narrow and testable one-to-one: (1) approved=0 & spent>0 → red "No
> budget" chip, not "—"; (2) approved>0 → normal bar/% unaffected; (3) looks correct on default theme AND
> Scarlet. The journal then adds a 4th, undocumented-in-the-title but critical change: the whole card now
> requires **View budget dashboard**, where every project member could see it before — this is a deliberate
> regression in visibility that deserves its own dedicated positive/negative pair so it is never mistaken for a
> bug later.

---

## Functional Cases

---

### TC-BGA-105: "No budget" chip replaces "—" when approved is 0 and spent is above 0

**User Role:** Project member with **View budget dashboard**
**Priority:** High
**Steps:**
1. On a category with 0 approved hours, log time against one of its issues so Spent > 0 (e.g. 8h).
2. Open the project's **Overview** page and locate that category's row in the "Hours approved per category"
   card.

**Expected Result:**
- The Usage column shows a **red "No budget" chip** — not a bare "—".
- This is the ticket's single core acceptance criterion; treat any dash, blank, or non-red styling here as a
  bug.

---

### TC-BGA-106: Categories with 0 approved and 0 spent stay hidden, and the summary count is exact

**User Role:** Project member with **View budget dashboard**
**Priority:** Medium
**Steps:**
1. In a project with several categories, ensure at least 2 have 0 approved hours AND 0 spent hours (no time ever
   logged), while others have the TC-BGA-105 "No budget" state or normal approved>0 data.
2. Open Overview and read the card's row list and its "N more categories have no approved hours" line.

**Expected Result:**
- The 0-approved/0-spent categories do **not** appear as rows in the card.
- The "N more categories have no approved hours" count equals exactly the number of such hidden categories — not
  the TC-BGA-105-style rows, which must still show (with their red chip), not be folded into this count.

---

### TC-BGA-107: A category with approved hours still shows the normal progress bar and percentage (regression)

**User Role:** Project member with **View budget dashboard**
**Priority:** Medium
**Steps:**
1. On a category with approved hours > 0 and some spent hours below the approved total, open Overview.

**Expected Result:**
- Usage column shows the ordinary progress bar + percentage, unchanged by this fix — confirms the new red-chip
  logic is scoped only to the approved=0/spent>0 case and does not leak into the normal path.

---

### TC-BGA-108: An over-budget row's Spent value stays red (regression)

**User Role:** Project member with **View budget dashboard**
**Priority:** Medium
**Steps:**
1. On a category with approved hours > 0, log spent time exceeding the approved total.
2. Open Overview and inspect that row's Spent value styling.

**Expected Result:**
- The Spent figure remains styled red (existing over-budget behaviour), confirming this ticket's change did not
  regress the pre-existing over-budget indicator.

---

## UI Validation Cases

---

### TC-BGA-109: Card renders correctly on the default theme

**User Role:** Project member with **View budget dashboard**
**Priority:** Low
**Steps:**
1. With the Redmine default theme active, view Overview for a project containing: a normal row (approved>0), a
   "No budget" row (TC-BGA-105's state), an over-budget row, and at least one hidden 0/0 category.

**Expected Result:**
- All chip colours, the progress bar, percentages, and the "N more categories…" line render legibly with no
  layout breakage (overlapping text, chip clipped, misaligned columns).

---

### TC-BGA-110: Card renders correctly on the Scarlet theme

**User Role:** Project member with **View budget dashboard**
**Priority:** Low
**Steps:**
1. Switch to the Redmineflux Scarlet theme and repeat TC-BGA-109's same mixed-state project view.

**Expected Result:**
- Same correctness as TC-BGA-109 — the red "No budget" chip must still read clearly as red/alert-styled against
  Scarlet's own palette, not washed out or recoloured to something that looks like a neutral/default state.
- This is the ticket's own explicit acceptance criterion ("Looks correct on the default theme and Scarlet") —
  do not skip it as "just styling."

---

## Permission Cases

---

### TC-BGA-111: A role with "View budget dashboard" sees the Overview card

**User Role:** Project member whose role has **View budget dashboard** granted
**Priority:** High
**Steps:**
1. As this role, open the project's Overview page.

**Expected Result:**
- The "Hours approved per category" card is visible, with rows/chips behaving as in TC-BGA-105–108.

---

### TC-BGA-112: A role without "View budget dashboard" no longer sees the Overview card (deliberate regression)

**User Role:** Project member whose role does **not** have **View budget dashboard**
**Priority:** High
**Steps:**
1. As this role, open the same project's Overview page used in TC-BGA-111.

**Expected Result:**
- The "Hours approved per category" card is **absent entirely** — no card, no partial/empty version of it, no
  error.
- Per the journal's `rba-030` note, this is a deliberate behaviour change from pre-ticket builds, where **every**
  project member could see the card regardless of permission — confirm this is the intended new behaviour before
  ever filing its absence as a bug, and equally confirm it is not also hiding Redmine's own unrelated Overview
  content (only this plugin's card should be affected).

---

## Evidence Map

| Case ID | Screenshot | Log | Bug reference |
|---------|------------|-----|---------------|
| TC-BGA-105–109, 111–112 | — (no bugs found) | `automation/tests/BUDGET_AUDIT_OVERVIEW_CARD.spec.ts` — 7/8 Pass, run twice | — |
| TC-BGA-110 | — | Skipped — no Scarlet theme installed in this environment | — |
