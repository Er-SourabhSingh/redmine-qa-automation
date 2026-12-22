# Redmineflux Budget and Audit — Regression Testing Report — 2026-12-22

> Cross-version compatibility regression for RBA-017's dev note ("Redmine 5.x/7.x not yet checked") — the full
> local automation suite re-run against two additional Redmine major versions, at the same plugin commit
> (`ba72f8e`) already tested on Redmine 6.0 (this plugin's regular/primary environment). Covers TC-BGA-054
> ("Redmine 5.x and 7.x compatibility of the view-patch rewrite"). Sourced directly from `npx playwright test`
> runs (Redmine 7) and from direct Docker/container evidence (Redmine 5, where the plugin never reaches a
> working Rails boot, so no spec can execute at all).

## Test Case Execution

| TC ID | Result |
|-------|--------|
| TC-BGA-054 | Pass (both halves — see Regression Results below) |

**Summary:** Total executed — 1 / 1 TC directly in scope, Pass. (The Redmine 7.x half additionally re-exercised
every other local TC in the suite as a side effect of the full-suite regression run — see breakdown below; those
TCs' own results are already recorded against their native suites/dates and are not re-counted here.)

## Bugs / Defects Found

None. Zero application bugs found on either Redmine version tested this session.

## Regression Results

### Redmine 7.0.3-bookworm (disposable instance, `C:\budget-audit-redmine7`)

Full automation suite (235 Playwright tests / 181+ TCs) run repeatedly against a brand-new, never-before-
provisioned Redmine 7 instance, plugin pinned to `ba72f8e` (the same commit tested on Redmine 6, for an
apples-to-apples comparison).

- **Final result: 217 Pass, 12 Skipped (expected — Timesheet plugin absent, Scarlet theme absent, documented
  `test.skip()`s), 1 Fail — TC-BGA-030** (a pre-existing shared-project-state test fragility, confirmed unrelated
  to Redmine 7 — reproduces identically on Redmine 6 under the same ambient-state conditions).
- TC-BGA-051/052/053 (the Core View Overrides suite's own view-patch TCs) specifically confirmed identical
  behavior to Redmine 6.x.
- Every difference encountered was genuine Redmine 7 core behavior, not a plugin defect, all now handled in
  `automation/` rather than worked around in the plugin: a time-limited password-reconfirmation step-up gate, an
  avatar-only account menu, a fresh install needing `redmine:load_default_data` explicitly, the role-creation
  form prefilling from the built-in Non member role's permissions, and REST API being off by default.
- A handful of pre-existing test-automation gaps (not Redmine-7-specific — would reproduce on a brand-new
  Redmine 6 too) were also surfaced for the first time by testing against a truly fresh instance, and fixed:
  the Dashboard's Period filter being purely data-driven, an unscoped Permissions-Upgrade rake sweep corrupting
  seed-role permissions across runs, a strict-mode "Uncheck all" selector collision, and two test fixtures that
  had only ever passed by accident.
- Full account of every finding and fix: `docs/BUDGET_AUDIT_HANDOFF.md`'s 2026-12-21/22 Run History row and
  `docs/BUDGET_AUDIT_MEMORY.md`'s "Redmine 7 compatibility" entries.

### Redmine 5.1-bookworm (disposable instance, `C:\budget-audit-redmine5`, torn down after confirming)

The plugin **cannot run at all** on Redmine 5.x — this is a declared, intentional version floor the plugin
enforces on itself, not a bug, and not something any automation suite can run against (the container never
reaches a working Rails boot, so zero TCs beyond TC-BGA-054 itself can even be attempted here).

- Built a disposable Redmine 5.1-bookworm Docker stack, plugin at the same `ba72f8e` commit, and ran
  `docker compose up -d --build`.
- Redmine's own `db:migrate`/plugin-loading boot sequence aborts immediately with:
  `Redmine::PluginRequirementError: redmineflux_budget_and_audit plugin requires Redmine 6.0.0 or higher but
  current is 5.1.12.stable`
- Traced to the plugin's own `init.rb`: `requires_redmine version_or_higher: '6.0.0'`.
- **Independently re-verified twice more** at explicit user request: a second `docker logs` capture showed the
  identical error with the container visibly crash-restart-looping, and a Playwright MCP browser request to
  `http://localhost:3022/login` returned `net::ERR_EMPTY_RESPONSE` — confirming at the HTTP layer, independent of
  container logs, that the Rails server never starts listening.
- Stack torn down (`docker compose down -v`) after confirming, since it serves no further purpose.

## Notes / Findings

- **Redmine Version:** Redmine 6.0-bookworm (`localhost:3020`, this plugin's regular/primary environment, left
  untouched throughout) — plus the two disposable compatibility-check instances above.
- **Environment:** `C:\budget-audit-redmine7` (Redmine 7, torn down after confirming) and
  `C:\budget-audit-redmine5` (Redmine 5, torn down after confirming) — neither is a standing environment; do not
  assume either still exists in a future session.
- **Test Date:** 2026-12-21/22

This closes out the entire RBA-017 Redmine-version-compatibility question raised in the dev's own journal note.
TC-BGA-054 is now Pass on both halves, `BUDGET_AUDIT_TRACEABILITY_MATRIX.md` row 23 is `Covered`, and
`BUDGET_AUDIT_SCOPE.md`'s corresponding Out of Scope entry is marked Closed. Production testcase `#133429`
(Run #757) updated to Passed with this evidence.
