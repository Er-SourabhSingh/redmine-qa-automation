# Bug Report Template

- Bug ID: BUG-MCP-009
- Production Redmine Issue ID: #134237
- Title: Shift Management API permission refusal always says bare `"Forbidden"` — never names the missing permission (violates #133496 acceptance criterion)
- Redmine version: 6.0 (local Docker, `C:\crux-redmine`, `localhost:3021`)
- Plugin name: Redmineflux Shift Management (`redmineflux_shift_management`), surfaced while testing the MCP tool-coverage ticket #133496's new `redmineflux_shift_management_*` tool group. The root cause is in the plugin's own REST API (`shift_management_api/v1`), but the gap is not fixed at the MCP layer either: a 403 from a tool backed by a self-service "my own X only" check (confirmed with `update_shift_change_request` / `cancel_shift_change_request` called for a request that is not the caller's own) comes back through the MCP tool as a nicer-looking, templated message — `"Forbidden\nTo fix this, ask your Redmineflux administrator to:\n  • Grant you the required role/permission for this action\n  • Check: Administration → Roles and Permissions → [your role]"` — but it is still a generic fallback that never names the actual permission or rule that was violated, same gap as the raw REST layer's bare `{"error":"Forbidden"}`.
- Plugin version: branch `feature/rsm-179-mcp-api` (rsm-179), from master `cc8074b`
- Environment: `C:\crux-redmine` Docker stack, `localhost:3021`
- Browser: N/A — REST API / MCP tool testing, no UI involved
- User role: Reproduced as every non-admin fixture role tested (`sm.full.access` on the admin-only settings write, `zeropermtest` and `sm.team.member` on `view_shift_calendar`/`manage_shifts`-gated endpoints, `sm.leave.approver` on `manage_shifts`-gated endpoints)

## Steps to reproduce

1. As any authenticated user who lacks the permission a Shift Management endpoint requires (any of the
   plugin's 16 global permissions — confirmed with `view_shift_calendar` and `manage_shifts`, and with the
   administrator-only `update_settings` action), call that endpoint directly:
   ```
   curl -s "http://localhost:3021/shift_management/api/v1/calendar?month=2026-12" \
     -H "X-Redmine-API-Key: <a key with zero Shift Management permissions>"
   ```
2. Observe the response body and status.
3. Repeat against `GET /shift_management/api/v1/shifts` (needs `manage_shifts`) and
   `PUT /shift_management/api/v1/settings` (needs admin) with a key that has every *non-admin* permission —
   same generic body each time, regardless of which specific permission was actually missing.

## Expected result

- Production ticket #133496's own acceptance criteria state: "permission refusal messages name what's
  missing." The response body should identify the specific permission the caller lacks (e.g. "Forbidden:
  requires the 'View shift calendar' permission"), so a caller — human or the MCP tool's LLM consumer — can
  tell *why* they were refused instead of guessing.

## Actual result

- Every permission refusal returns the exact same static body, regardless of which permission gate rejected
  it:
  ```json
  {"error":"Forbidden"}
  ```
  with HTTP 403.
- Root cause, confirmed by reading the source: `app/controllers/shift_management_api/v1/base_controller.rb`
  defines
  ```ruby
  def require_permission(perm)
    return if User.current.admin? || User.current.allowed_to_globally?(perm)

    render_forbidden
    false
  end

  def render_forbidden
    render json: { error: 'Forbidden' }, status: :forbidden
  end
  ```
  `require_permission` receives the specific missing permission symbol (`perm`) via every controller's
  `before_action` (e.g. `require_permission(:manage_shifts)` in `shifts_controller.rb`,
  `require_permission(:view_shift_calendar)` in `dashboard_controller.rb`), but discards it — `render_forbidden`
  takes no argument and never includes `perm` in the response. This is not limited to one endpoint: every one
  of the 16 Shift Management API controllers uses the same `require_permission`/`render_forbidden` pair, so
  the gap is plugin-wide.
- No 500 occurs (HTTP 403 is returned correctly, and no exception is raised) — this is a message-content gap
  against a stated acceptance criterion, not a crash.

## Evidence

### Console / log

- Live reproduction (this session), via direct REST calls with fixture API keys built for #133496 testing:
  - `zeropermtest` (no permissions) → `GET /shift_management/api/v1/calendar?month=2026-12` → `403 {"error":"Forbidden"}`
  - `sm.team.member` (no permissions, no project membership) → `GET /shift_management/api/v1/dashboard` → `200` (dashboard is intentionally ungated, not part of this bug)
  - `zeropermtest` → `GET /shift_management/api/v1/shifts` (needs `manage_shifts`) → `403 {"error":"Forbidden"}`
  - `sm.leave.approver` (has `view_leave`+`approve_leave`, not `manage_shifts`) → `GET /shift_management/api/v1/shifts` → `403 {"error":"Forbidden"}`
  - `sm.full.access` (all 16 *non-admin* permissions) → `PUT /shift_management/api/v1/settings` (admin-only) → `403 {"error":"Forbidden"}`
- Source read: `plugins/redmineflux_shift_management/app/controllers/shift_management_api/v1/base_controller.rb`
  lines 73-78 and 136-138, and the per-controller `before_action -> { require_permission(:<perm>) }` lines in
  `shifts_controller.rb`, `dashboard_controller.rb`, `teams_controller.rb`, `departments_controller.rb`,
  `holidays_controller.rb`, `holiday_schemas_controller.rb`, `leave_types_controller.rb`,
  `leave_balances_controller.rb`, `leave_policy_bands_controller.rb`, `user_band_assignments_controller.rb`,
  `attendance_controller.rb`, `attendance_corrections_controller.rb`, `reports_controller.rb`,
  `shift_assignments_controller.rb` — confirming the gap is uniform across the plugin's whole API surface, not
  one controller's oversight.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): N/A

## Retest — 2026-12-23

- **Result: FIXED.** Pulled `redmineflux-shift-management` master (commit `39a73d8`, "rsm-197: the REST API says why
  it refuses, refuses unknown users, keeps holiday schemas in use (Flux #134237, #134238, #134239)"), restarted the
  `redmine` and `mcp` containers on `C:\crux-redmine`, and re-ran the exact repro with a fresh `zeropermtest` (id 28)
  API key:
  ```
  GET /shift_management/api/v1/calendar?month=2026-12 → {"error":"Forbidden: requires the 'View Shift Calendar' permission"}
  GET /shift_management/api/v1/shifts               → {"error":"Forbidden: requires the 'Manage Shifts \u0026 Assignments' permission"}
  PUT /shift_management/api/v1/settings              → {"error":"Forbidden: only an administrator may change the Shift Management settings"}
  ```
  Every refusal now names the specific permission or rule, as #133496's acceptance criterion requires. No
  regression observed — refusal still returns HTTP 403, not a 500 or a false-positive block on granted access.
