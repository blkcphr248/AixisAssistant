# IT Command Center data server

Read-only local server that feeds `../index.html` real data. Binds `127.0.0.1`, GET only, rejects other Host headers. No Anthropic API key.

```powershell
cd deliverables\it-command-center\server
node server.mjs            # live sources, http://localhost:8000
node server.mjs --mock     # synthetic data for every source
```

Open **http://localhost:8000** (the server serves the dashboard), then switch the header toggle to **Local API**. The footer lists each source's status. Sections with no live source keep their simulated values.

| Source | How it reads | Feeds | Status |
|---|---|---|---|
| ServiceNow | Headless `claude -p` with the ServiceNow IXS connector, read tools only (same pattern as `snow-queue`) | SLA %, at-risk tickets, 7-day response trend, group queue of incidents, catalog tasks and requests (group `SNOW-ASG-AI_IT`, open work only) | Built, **not run live**. Needs the connector to show connected in `claude mcp list`. Trend and avg response appear only if the tool returns first-response minutes for every day. |
| Outlook | `outlook-read.ps1`, classic Outlook COM, read-only. Subjects, senders, times, importance. No bodies. | High-priority unread mail (Outlook only), calendar audit | Built, **not run live**. Tune VIPs and patterns in `config.json`. |
| Agent 365 | Reads `ValueLens-Real-Data\agent365_inventory.csv` | Agent registry, governance score | CSV was missing on 2026-11-27, so it reports `not configured` until the collector produces it. Column matching is a guess until a real file exists. |
| Planner | Graph, GET only, env vars `GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID`, `GRAPH_CLIENT_SECRET`, `PLANNER_PLAN_IDS` | Planner card and blockers | `not configured` until you set them. Blocked = open task past due; days blocked = days overdue. Use an app with `Tasks.Read.All` only, not the hub's broad registration. |

Still simulated: Teams and Slack messages, Jira, Asana, Azure DevOps, Viva, spend and ROI, capacity matrix, vendor scorecard.

Endpoints: `/api/dashboard` (payload plus `_sources`), `/api/health` (source statuses), `/` (dashboard).
Each source refreshes on its own timer (ServiceNow 5 min, Outlook 2 min, Agent 365 10 min, Planner 5 min). Requests never wait on a source.
