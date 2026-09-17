# ValueLens Local CSV Setup

Ready to load. All files are here.

## Quick Start

1. **Open Power BI Desktop** (if you don't have it, grab the free version)
2. **Open the template:** `ValueLens - Local CSV.pbit`
3. **When prompted for parameters**, point to these three files:
   - `copilot_interactions_sample.csv` → Copilot Interactions File
   - `copilot_users_sample.csv` → Org Data File  
   - `agents_365_sample.csv` → Agent 365 (optional, but it's already here)
4. **Load** — dashboard populates with ~260-person org, ~3,300 interactions over ~2 months

That's it. No tenant access, no Purview, no app registration needed. Two minutes to see what the ROI story looks like.

## Files

| File | Rows | Purpose |
|------|------|---------|
| copilot_interactions_sample.csv | ~3,300 | Copilot usage & interactions |
| copilot_users_sample.csv | 260 | Org structure, users, departments |
| agents_365_sample.csv | 8 | Copilot Studio agents |
| ValueLens - Local CSV.pbit | — | Power BI template (the dashboard) |

## Data Note

All data is **fabricated** — no real users, UPNs, domains, or tenant info. Sample org is ~260 people, roughly 62% licensed, uneven adoption (power-user tail, long middle, some dormant licenses), weekday-heavy usage. Generated from a fixed seed, so it's deterministic and reproducible.

The value model (hours saved, assisted value, ROI) uses the exact same baselines as the production classifier — so the arithmetic is real, but the totals are fictional.

## Once You've Seen It

- If the numbers look worth pursuing: move to **Path 2 (SharePoint)** for automatic, hands-off refresh with just Power BI Pro, or **Path 3 (Fabric)** for full tenant-scale ingestion and optional feedback/agent sources.
- For details on any path: check the repo's main README or that path's own README.

---

**Template location:** `C:\Users\awashington\my-agent\ValueLens-Sample-Data\`
