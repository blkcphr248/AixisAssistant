# ValueLens dashboard refresh -- 2026-09-23 19:43:55

## Sources
- **copilot_dashboard_metrics.csv**: present, 10551 rows
- **entra_users.csv**: MISSING (missing)
- **agent365_inventory.csv**: MISSING (missing)
- **purview_audit.csv**: MISSING (missing)

## What was computed
- USERS: 753 rows
- DEPTS: 118 department buckets
- SURFACES: 8 rows
- WK_LABELS/WK_ACTIVE: 27 weeks
- COHORTS: 3 rows
- AGENTS: 0 rows

## Log
- ======================================================================
- update-executive-dashboard.py run @ 2026-09-23 19:43:55
- ======================================================================
- [OK]   copilot_dashboard_metrics.csv: 10551 rows
- [SKIP] entra_users.csv: missing
- [SKIP] agent365_inventory.csv: missing
- [SKIP] purview_audit.csv: missing
- Built USERS: 753 people from 753 distinct PersonIds across 27 weekly snapshots (2026-03-08 to 2026-09-06).
- [WARN] entra_users.csv missing -- DEPTS headcount/seats fall back to metrics-derived counts (distinct PersonId per department, licensed-flag count) for every row.
- Built DEPTS: 118 department buckets.
- Built COHORTS: sustained=93, intermittent=25, trial=17 (of 753 total people, window=27 weeks).
- [SKIP] agent365_inventory.csv missing or empty -- AGENTS block left unchanged / empty.
- Wrote C:\Users\awashington\my-agent\ValueLens-Real-Data\per-user.js (753 rows, 37,612 bytes).
- Backed up executive-dashboard.html -> C:\Users\awashington\my-agent\executive-dashboard.html.bak-2026-09-23-2
- Wrote executive-dashboard.html. Blocks replaced: DEPTS, SURFACES, WK_LABELS, WK_ACTIVE, COHORTS

## Known manual-refresh item (out of scope for this script)
- The on-page disclaimer's Claude Console spend figure ($3,137, its own date window) comes from Anthropic Console, not any M365 source this pipeline touches. It was left untouched in executive-dashboard.html. **It still needs a manual refresh** -- this script cannot compute or update it.
