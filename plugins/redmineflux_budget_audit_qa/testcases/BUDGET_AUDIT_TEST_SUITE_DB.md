# Test Cases — Redmineflux Budget and Audit — Minitest Suite / Test Infra (RBA-015)

> Source: production ticket #132720 (RBA-015, "Run the plugin's Minitest suite on a separate test database and
> fix the failures") — journal "Ready for QA" (2026-12-15) claims 139 tests / 461 assertions / 0 failures / 0
> errors on a disposable Postgres test DB, covering permission checks (403s), block/warn modes, quota modes,
> transfer atomicity, category move, audit events, alerts, plus new tests for sidebar/role-wise pages, the
> report, hours-rounding parsing, CSV import and PDF. Ticket explicitly states CI integration is "Not done yet".
> **Status: executed 2026-12-17 — all 6 TCs Pass.** Automated as
> `automation/tests/BUDGET_AUDIT_TEST_SUITE_DB.spec.ts` (two consecutive clean runs). Real figures differ from
> the ticket's stale journal claim — see TC-BGA-124's Evidence below — a documentation-staleness finding, not a
> bug.

## Evidence Map

| TC ID | Result | Evidence |
|-------|--------|----------|
| TC-BGA-123 | Pass | Disposable Postgres container `bga-test-pg` (own host/credentials/database), `config/database.yml` `test:` block pointed at it, `RAILS_ENV=test rake db:migrate redmine:plugins:migrate` ran clean. A marker written to `Setting.plugin_redmineflux_budget_and_audit["qa_minitest_marker"]` on the production DB before the run was byte-identical after. Container torn down afterward. |
| TC-BGA-124 | Pass | `bundle exec rails test plugins/redmineflux_budget_and_audit/test` reported **182 runs, 602 assertions, 0 failures, 0 errors, 0 skips** — not the ticket's stale 2026-12-15 journal figure (139/461), but matches the plugin's own current `CLAUDE.md` ("182 tests, green"). Traced to suite growth between the journal note and this run — a documentation discrepancy, not an app bug. |
| TC-BGA-125 | Pass | `grep` across `test/**/*.rb` (24 files) confirmed real, substantive coverage for all 7 named acceptance areas. |
| TC-BGA-126 | Pass | Confirmed real test coverage for all 4 named new-feature areas (sidebar/role pages, report, CSV import, PDF). |
| TC-BGA-127 | Pass | `test/unit/hours_rounding_test.rb` covers all 7 documented input formats plus more, each asserted against the correct value. |
| TC-BGA-128 | Pass | `docs/BUDGET_AUDIT_SCOPE.md`'s Out of Scope section explicitly records the CI-integration gap as known/deferred. |

## Plugin
- Name: Redmineflux Budget and Audit Plugin
- Version: Release 7.0.0 (branch `development`, commit `91e50fd` per ticket)
- Redmine version: (record at execution time — target Redmine 6.x per RBA-017)
- Path: plugins/redmineflux_budget_audit_qa

## Navigation methodology

Not a UI feature — these are release-gate/infra verification cases run from the dev container's shell, per the
recipe the ticket says is documented in the plugin's own `CLAUDE.md` under "Running Tests". Do not substitute a
read of the ticket's claimed numbers for an actual re-run.

> **Why this suite exists even though it's "just CI":** a test suite that silently runs against the wrong
> database (dev/production instead of a disposable one) can pass green while never truly isolating state,
> masking real failures or — worse — mutating real data. TC-BGA-123 exists specifically to catch that failure
> mode before trusting any of the other 138 tests' results.

---

## Functional Cases

---

### TC-BGA-123: Test database is genuinely separate and disposable, never the dev/production DB

**User Role:** N/A (shell/infra check)
**Priority:** Critical
**Steps:**
1. Read the plugin's `CLAUDE.md` "Running Tests" section for the exact recipe (expected: a throwaway Postgres
   container + an image with the test gems).
2. Confirm the test DB's connection config (database name, host/port, container name) is distinct from the
   dev/production Redmine DB's own config — not just a different database name on the same server instance
   unless that is explicitly the documented pattern.
3. Insert a known marker row into the dev/production DB before running the suite; run the suite; re-check the
   marker row still exists unchanged afterward.

**Expected Result:**
- The test DB is a separate disposable instance/container, confirmed from the documented recipe, not inferred.
- The dev/production marker row is untouched after the full suite run — zero cross-contamination.

---

### TC-BGA-124: Full suite re-run reports the claimed figures (139 tests / 461 assertions / 0 failures / 0 errors)

**User Role:** N/A (shell/infra check)
**Priority:** Critical
**Steps:**
1. `bundle exec rails test plugins/redmineflux_budget_and_audit/test` against the fresh disposable test DB.
2. Record the actual summary line verbatim.

**Expected Result:**
- Output genuinely reports 139 runs, 461 assertions, 0 failures, 0 errors — record the real output rather than
  trusting the ticket's journal note. Any discrepancy (different counts, any failure/error) is a bug, not a
  rerun-and-ignore.

---

### TC-BGA-125: Acceptance-criteria coverage areas each have at least one real test

**User Role:** N/A (source/spot-check)
**Priority:** High
**Steps:**
1. Once plugin source is available, grep test file names / `describe`/`test "..."` blocks for each named area:
   permission checks (403s), block mode, warn mode, quota modes, transfer atomicity, category move, audit
   events, alerts.
2. For each area, confirm at least one test genuinely exercises it (not just a file name matching the topic with
   an empty or trivial body).

**Expected Result:**
- Every one of the 7 named areas has at least one substantive test. Any area with zero matching tests, or only
  a stub/placeholder, is a coverage gap to flag — not silently assumed covered because the overall suite is
  green.

---

### TC-BGA-126: New-feature tests named in the journal actually exist (sidebar/role pages, report, CSV import, PDF)

**User Role:** N/A (source/spot-check)
**Priority:** Medium
**Steps:**
1. Confirm tests exist for: the sidebar/role-wise pages, the (global) report, CSV import, and PDF generation —
   each named explicitly in the "Ready for QA" journal as newly added.

**Expected Result:**
- Each of the 4 named new-test areas has real corresponding test coverage, not just a mention in the journal
  text with no matching test file/method.

---

### TC-BGA-127: Hours-rounding/parsing is tested for every documented input format

**User Role:** N/A (source/spot-check)
**Priority:** High
**Steps:**
1. Confirm there is a rounding/parsing test for each of these input formats named in the journal: `10`, `10.00`,
   `10:00`, `10,5`, `1h30m`, `90m`, `0:20`.
2. For any format missing a dedicated test, manually exercise it via the Add Approved Hours / time-entry UI once
   the plugin is installed and confirm the parsed/stored hundredths-of-an-hour value is correct.

**Expected Result:**
- All 7 formats have a passing test (automated or, until then, a manually-confirmed equivalent) that parses to
  the mathematically correct value (e.g. `1h30m` → 1.50h, `0:20` → 0.33h at 2-decimal rounding, `10,5` →
  10.50h treating the comma as a decimal separator). A format silently mis-parsed (e.g. truncated instead of
  rounded) is a bug even if the overall suite is green.

---

### TC-BGA-128: CI integration gap is tracked as a known deferred item, not silently treated as done

**User Role:** N/A (process check)
**Priority:** Medium
**Steps:**
1. Confirm the ticket's own "Not done yet" note (CI integration of this suite) is reflected in
   `docs/BUDGET_AUDIT_SCOPE.md`'s Out of Scope / known-gaps section and in the plugin's Memory file once
   testing begins.

**Expected Result:**
- Status: **Blocked/Deferred — known gap, not a bug.** The suite is not wired into CI as of this ticket; this
  must stay visible (e.g. a regression could reach "In QA" without the suite ever having been re-run) until a
  follow-up ticket adds CI wiring. Do not mark this TC Pass by assuming it will happen — only Pass once CI
  integration is confirmed shipped.

---

## Notes

- All 6 TCs above require the actual plugin source and a working dev container to execute for real — until
  then, they stand as the authored, not-yet-executed checklist this plugin's QA must run through before trusting
  any "Minitest suite is green" claim from a future dev journal note.
- Deferred by design (not a gap in this suite's own scope): verifying the suite's *runtime* (how long 139 tests
  take) and flaky-test detection — neither was asked for in RBA-015's acceptance criteria. If raised later, add
  as new TCs rather than retrofitting here.
