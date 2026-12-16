# Bug Index — Redmineflux Knowledge Base Plugin

| Bug ID | Title | Status | Severity | Redmine Version | Production Redmine Issue ID | File Path |
|--------|-------|--------|----------|-----------------|------------------------------|-----------|
| BUG-RKB-001 | KB Editor toolbar: Heading/Font Family/Font Size dropdowns — FULLY FIXED, 7/7 acceptance criteria now PASS (placeholder removal, numeric point sizes, CSS font-size, legacy-content backward compat, reload persistence, sticky/floating toolbar Font Size sync) | Closed — final retest 2026-11-26 (PR #12, rkb-103), reported to production, status Done/100% | Medium | 6.0-bookworm (local Docker instance, localhost:3015) | #119878 | bugs/closed/BUG-RKB-001.md |
| BUG-RKB-002 | Legacy KB migration summary under-counts file attachments ("0 file link(s) listed" even when a file genuinely migrated) | Closed — CONFIRMED FIXED on retest 2026-12-16 (rkb-106) | Low | 6.0-bookworm (Docker sandbox) | #132833 | bugs/closed/BUG-RKB-002.md |
| BUG-RKB-003 | Legacy import can misidentify an unrelated plugin's tables as legacy KB data (name/column collision + stale migration marker) | Closed — CONFIRMED FIXED on retest 2026-12-16 (rkb-104) | High | 6.0-bookworm (Docker sandbox) | #132834 | bugs/closed/BUG-RKB-003.md |
| BUG-RKB-004 | Legacy raw-HTML `<script>` tag stripped but its inner text content is not removed during migration | Closed — CONFIRMED FIXED on retest 2026-12-16 (rkb-105) | Low | 6.0-bookworm (Docker sandbox) | #132835 | bugs/closed/BUG-RKB-004.md |

## Notes
- Bug ID format: `BUG-RKB-NNN`
- Open bugs: bugs/open/
- Closed bugs: bugs/closed/
- Screenshots: screenshots/<BUG-ID>/
