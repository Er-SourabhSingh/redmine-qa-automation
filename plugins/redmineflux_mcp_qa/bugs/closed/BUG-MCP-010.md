# Bug Report Template

- Bug ID: BUG-MCP-010
- Production Redmine Issue ID: #134238
- Title: Missing user-existence validation lets bulk-add tools silently create orphan rows for a nonexistent user id — confirmed in both `assign_shift` (shift assignments) and `add_team_members` (team memberships)
- Redmine version: 6.0 (local Docker, `C:\crux-redmine`, `localhost:3021`)
- Plugin name: Redmineflux Shift Management (`redmineflux_shift_management`), surfaced while testing #133496's `redmineflux_shift_management_assign_shift` MCP tool, but the defect is in the plugin's own `ShiftAssignmentsController#create` / `RfShiftAssignment` model, not the MCP layer — the MCP tool forwards the plugin's response verbatim.
- Plugin version: branch `feature/rsm-179-mcp-api` (rsm-179), from master `cc8074b`
- Environment: `C:\crux-redmine` Docker stack, `localhost:3021`
- Browser: N/A — REST API / MCP tool testing, no UI involved
- User role: Administrator (`admin`) — also the same caller the MCP tool itself uses when a user asks it to bulk-assign a shift

## Steps to reproduce

1. Call `assign_shift` with one or more `user_ids` that do not correspond to any existing Redmine user, e.g.
   via the MCP tool:
   ```
   redmineflux_shift_management_assign_shift(user_ids=[999999, 999998], shift_id=1, effective_from="2026-12-29")
   ```
   or directly:
   ```
   curl -X POST http://localhost:3021/shift_management/api/v1/shift_assignments \
     -H "X-Redmine-API-Key: <any key with manage_shifts>" -H "Content-Type: application/json" \
     -d '{"user_ids":[999999,999998],"shift_assignment":{"shift_id":1,"effective_from":"2026-12-29"}}'
   ```
2. Observe the HTTP status and response body.
3. Call `list_shift_assignments` / `GET /shift_assignments` and find the new rows.

## Expected result

- Each `user_id` that doesn't resolve to a real user should be rejected per-id, the same way an actually
  invalid date range or a duplicate `effective_from` already is — landing in the response's `errors` array
  with a `207 Multi-Status` (as the controller's own `create` action already does for every other per-id
  validation failure: `if errors.empty? ... else render ... status: :multi_status end`). Nothing should be
  persisted for an id that names no user.

## Actual result

- The call returns `HTTP 201 Created` with `"message":"Shift assignment(s) created"` and no `errors` entry at
  all — as if every id succeeded — but the created record for the bad id has `"user":null`:
  ```json
  {"data":[
    {"id":4,"user":null,"shift":{"id":1,"name":"QA Fixture Morning Shift"},"effective_from":"2026-12-29", ...},
    {"id":5,"user":null,"shift":{"id":1,"name":"QA Fixture Morning Shift"}, ...}
  ],"message":"Shift assignment(s) created"}
  ```
- Root cause, confirmed by reading the source: `ShiftAssignmentsController#create`
  (`app/controllers/shift_management_api/v1/shift_assignments_controller.rb`) builds
  `RfShiftAssignment.new(assignment_params.merge(user_id: uid, ...))` and calls `assignment.save` with no
  check that `uid` resolves to an actual `User` row first. The model (`app/models/rf_shift_assignment.rb`)
  declares `belongs_to :user` (not `optional: true`) and `validates :user_id, presence: true`, but
  `presence: true` only checks that `user_id` is non-blank — it does not verify the referenced row exists —
  and this Redmine install's Rails config does not appear to enable `belongs_to_required_by_default`'s
  automatic "must exist" validation (no occurrence of that setting found anywhere in the stack), so an
  `assignment.save` with a bogus `user_id` silently succeeds instead of failing validation.
- A nonexistent-user row this way is a genuine orphan: it shows up in `list_shift_assignments` /
  `get_shift_assignment` with a `null` user forever, counts toward that shift's assignment total, and (per
  the shift-deletion guard already confirmed working elsewhere in this session) would even block the shift
  from ever being deleted, since "has assignments" is checked by row count, not by whether those rows resolve
  to a real person.
- **Same defect class, second confirmed location**: `add_team_members` (team membership) has the identical
  gap. `redmineflux_shift_management_add_team_members(team_id=10, user_ids=[999999])` returns
  `"1 member(s) added.\n  member #38 — — member, joined 2026-12-23"` — a membership row created for a
  nonexistent user, shown with a blank name, no refusal — while the *same tool call* correctly refuses an
  already-existing membership (`"1 refused:\n  user #38: User is already a member of this team"`), proving
  the controller does check *some* row-level conditions before saving, just not "does this id name a real
  user." `RfTeamMember` likely has the same `belongs_to :user` (not `optional: true`) / bare
  `validates :user_id, presence: true` pattern as `RfShiftAssignment`.

## Evidence

### Console / log

- Live reproduction (this session):
  - Via MCP tool `redmineflux_shift_management_assign_shift(user_ids=[37, 999999], shift_id=1, effective_from="2026-12-28")`
    → `"2 assignment(s) created."` with one assignment showing `—` (blank name) for the invalid id.
  - Via direct REST with only invalid ids `[999999, 999998]` → `HTTP 201`, both records `"user":null`,
    `"message":"Shift assignment(s) created"`, no `errors` key present.
  - `list_shift_assignments` afterward lists both orphan rows (`#4`, `#5`) alongside the valid ones.
  - Via MCP tool `redmineflux_shift_management_add_team_members(team_id=10, user_ids=[999999])` →
    `"1 member(s) added.\n  member #38 — — member, joined 2026-12-23"` (membership id 38, blank name) —
    cleaned up afterward with `remove_team_member(team_id=10, member_id=38)`.
- Source read: `app/controllers/shift_management_api/v1/shift_assignments_controller.rb` `create` action, and
  `app/models/rf_shift_assignment.rb`'s `belongs_to :user` / `validates :user_id, presence: true` declarations.
  `TeamMembersController`/`RfTeamMember` were not line-read this session but the observed behavior (silent
  success + blank name) matches the same pattern exactly.

## Duplicate check

- Duplicate found: No
- Existing bug reference (if duplicate): N/A

## Retest — 2026-12-23

- **Result: FIXED.** Pulled `redmineflux-shift-management` master (commit `39a73d8`, "rsm-197: the REST API says why
  it refuses, refuses unknown users, keeps holiday schemas in use (Flux #134237, #134238, #134239)"), restarted the
  `redmine` and `mcp` containers on `C:\crux-redmine`, built a fresh throwaway shift (#4) and team (#11), and re-ran
  the exact repro:
  - `assign_shift(user_ids=[1, 999999, 999998], shift_id=4, effective_from="2026-12-29")` →
    `"1 assignment(s) created.\n  #8 Redmine Admin (#1) → ...\n2 refused:\n  user #999999: User 999999 does not exist or is not active\n  user #999998: User 999998 does not exist or is not active"`
  - `add_team_members(team_id=11, user_ids=[1, 999999])` →
    `"1 member(s) added.\n  member #39 Redmine Admin (#1) — member, joined 2026-12-23\n1 refused:\n  user #999999: User 999999 does not exist or is not active"`
  Both tools now refuse a nonexistent id per-id with a clear message instead of silently creating an orphan row
  with `user:null`/blank name — the valid id in the same call still succeeds normally, confirming no regression
  to the working path. Retest fixtures (shift #4, team #11, assignment #8, membership #39) cleaned up afterward.
