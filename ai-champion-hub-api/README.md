# AI Champion Hub API

Serves the dashboard in `../deliverables/ai-champion-hub` and proxies two SharePoint lists on the AIProject site.
Stdlib Python only. Binds to 127.0.0.1. Credentials live in `.env` (gitignored): see `.env.example`.

```powershell
node make_seed.js            # rebuild seed.json from the dashboard snapshot
python provision.py          # dry run: reports what it would create
python provision.py --apply --seed   # create the two lists and load the seed rows
python server.py             # http://127.0.0.1:8765, read-only
$env:HUB_ALLOW_WRITES="1"; python server.py   # enable intake, follow-up, status, and data-class writes
```

Lists: **Champion Use Cases**, **Champion Follow-ups**. The proxy only touches those two lists by fixed path.
The dashboard shows "Snapshot" when the proxy or lists are missing, and "Live" when connected.

Known limits
- The app registration holds broader Graph permissions than this needs (tenant-wide Sites.ReadWrite.All and more). The proxy enforces its own fixed paths, but the credential itself is not scoped.
- Local only. No user sign-in. Do not expose the port.
- Plaintext secret in `.env`. Rotate it, then move to a vault or DPAPI before any shared hosting.

## ServiceNow incident intake
The Intake page builds a ServiceNow incident assigned to `SNOW-ASG-AI_IT` and `POST /api/ticket` creates it through the Table API.
Fields with no incident equivalent (champion, department, business unit, tool, status, build type, data class, risk, evidence, next step) are written into `description`.
- Dry run by default. It shows the exact ticket and creates nothing.
- To go live, set `SNOW_INSTANCE`, `SNOW_USER`, `SNOW_PASSWORD`, and `SNOW_ALLOW_CREATE=1` in `.env` (see `.env.example`). Use a service account with create rights on `incident` only.
- The group and the caller are looked up by name and email at create time. A caller with no matching ServiceNow user is written into the description instead.
- Category choices are the IXS active values (pulled from the connector on 2026-10-01): Account & Access, Business Applications, End-User Software, General, Hardware, Infrastructure, Network, Printer, Security, Telephony. They are display labels. The Table API route may need the internal values instead, so verify before turning on `SNOW_ALLOW_CREATE`.
- The page asks for a click-through confirmation before creating a real incident.
