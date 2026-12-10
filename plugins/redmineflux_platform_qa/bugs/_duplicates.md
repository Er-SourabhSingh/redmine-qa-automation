# Duplicate Bug Register — Redmineflux Platform

> Check this before creating any new bug.

| Duplicate Finding | Root Cause | Original Bug ID |
|-------------------|------------|-----------------|
| `rf_leaves.leave_type` NOT NULL violation surfaced again via the live app/MCP tool (`BUG-MCP-008`, `plugins/redmineflux_mcp_qa/bugs/closed/BUG-MCP-008.md`) | Not a duplicate of `BUG-PLT-061` to close — same root schema defect, but a genuinely different code path (live `RecordsController#create`, not the one-time migration `027_data_merge_shift_leave_applications.rb`); fixing one does not fix the other. Both closed 2026-12-10 as NOT A BUG — test-environment artifact, confirmed via 3 independent empirical re-tests; see `BUG-PLT-061.md`'s "Root cause — NOT A BUG" section. | BUG-PLT-061 |
