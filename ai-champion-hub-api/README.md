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

## ServiceNow incidents
Two pages create incidents through `POST /api/ticket` (Table API): the Intake page, and the **Create incident** button on every use case (board card, list row, drawer) when the hub is opened on this server.
Use case incidents are filed under category **Business Applications** with a subcategory the user picks, in the assignment group they pick (default `SNOW-ASG-AI_IT`), with the champion as caller.
Fields with no incident equivalent (champion, department, business unit, tool, status, build type, data class, risk, evidence, next step) are written into `description`.
- Dry run by default. It shows the exact ticket and creates nothing.
- To go live, set `SNOW_INSTANCE`, `SNOW_USER`, `SNOW_PASSWORD`, and `SNOW_ALLOW_CREATE=1` in `.env` (see `.env.example`). Use a service account with create rights on `incident` only, plus read on `sys_user` and `sys_user_group`.
- Two steps. `preview: true` validates, resolves the group and caller, and returns a `confirmation`. The create call must send that confirmation for the same fields, or it gets `409 confirmation_mismatch`. Confirmations are signed with a per-process key, so a server restart voids them.
- Assignment group must match `SNOW-ASG-*` and not be a role-only group (Admins, CAB, Finance, Problem roles and the like). It is looked up by name at create time.
- Business Applications subcategories are checked against the IXS active list: Access / Permissions, Dashboard / Report, Data Issue, Error / Functionality, Integration / Interface, Other, Output / Forms, Performance / Availability.
- The caller is matched to exactly one active ServiceNow user by email or full name. No match, or more than one, and the name goes into the description instead.
- **Discovery session attached.** With "Attach the original discovery session" ticked (the default), the server finds the champion's file in SharePoint `AI Champion Discovery Sessions` (`AI_Champion_Discovery_Session_Template - <Dept> - <Name>.docx`), shows it in the preview, then after the create downloads it through Graph (Bridge app) and uploads it with the Attachment API. The first champion on the use case wins: last name, then first name. A failed attachment is reported in the result and never rolls back the incident. The service account also needs create on `sys_attachment` for `incident`.
- The published artifact has no server and the connector can't create incidents or attach files. Its button opens a prefilled ServiceNow incident form, puts a link to the discovery session file in the description, then auto-links the new INC to the use case.
- Category choices are the IXS active values (pulled from the connector on 2026-10-01): Account & Access, Business Applications, End-User Software, General, Hardware, Infrastructure, Network, Printer, Security, Telephony. They are display labels. The Table API route may need the internal values instead, so verify before turning on `SNOW_ALLOW_CREATE`.
- The page asks for a click-through confirmation before creating a real incident.
