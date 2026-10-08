"""AI Champion Hub: static file server plus a small, fixed-path Graph proxy. Stdlib only.
  python server.py            # http://127.0.0.1:8765
Reads from two SharePoint lists on the AIProject site. Writes are OFF unless HUB_ALLOW_WRITES=1 is set.
The proxy never forwards arbitrary Graph paths and never returns the token."""
import hashlib, hmac, json, mimetypes, os, re, secrets, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse
import graphclient as g

HOST, PORT = "127.0.0.1", int(g.ENV.get("HUB_PORT", "8765"))
STATIC = os.path.normpath(os.path.join(g.HERE, "..", "deliverables", "ai-champion-hub"))
ALLOW_WRITES = g.ENV.get("HUB_ALLOW_WRITES") == "1"
STATIC_EXT = {".html", ".css", ".js", ".svg", ".png", ".ico", ".woff2"}
TYPES = {"Skill", "Connector", "App", "AI"}
DATACLASS = {"Public", "Internal", "Confidential", "Restricted", "Not recorded"}


SNOW_INSTANCE = g.ENV.get("SNOW_INSTANCE", "").rstrip("/")
SNOW_GROUP = g.ENV.get("SNOW_ASSIGNMENT_GROUP", "SNOW-ASG-AI_IT")
SNOW_READY = bool(SNOW_INSTANCE and g.ENV.get("SNOW_USER") and g.ENV.get("SNOW_PASSWORD"))
SNOW_CREATE = SNOW_READY and g.ENV.get("SNOW_ALLOW_CREATE") == "1"
CATEGORIES = {"Account & Access", "Business Applications", "End-User Software", "General", "Hardware", "Infrastructure", "Network", "Printer", "Security", "Telephony"}
# Active IXS subcategories for the category the hub files under (pulled from ServiceNow through the IXS connector)
SUBCATEGORIES = {"Business Applications": {"Access / Permissions", "Dashboard / Report", "Data Issue", "Error / Functionality",
                                           "Integration / Interface", "Other", "Output / Forms", "Performance / Availability"}}
GROUP_RE = re.compile(r"^SNOW-ASG-[A-Za-z0-9&_\-]{2,60}$")
ROLE_ONLY = re.compile(r"-(Admins|CAB|Contract_Managers|Finance|IXS_Fulfiller|Major_Incident_Management|Problem_Coordinators|Problem_Managers|Security_Admins)$")
CONFIRM_KEY = secrets.token_bytes(32)  # per process: a preview's confirmation only works until the server restarts
_snow_cache = {}


def snow(method, path, body=None):
    """ServiceNow Table API call with a service account. Returns (status, json). Never logs credentials."""
    import base64, urllib.error, urllib.request
    tok = base64.b64encode(("%s:%s" % (g.ENV["SNOW_USER"], g.ENV["SNOW_PASSWORD"])).encode()).decode()
    req = urllib.request.Request(SNOW_INSTANCE + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Basic " + tok, "Accept": "application/json", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read())
        except Exception:
            return e.code, {}


def snow_upload(table, sys_id, file_name, data, content_type):
    """Attach a file to a record through the Attachment API. Returns (status, json)."""
    import base64, urllib.error, urllib.request
    from urllib.parse import quote
    tok = base64.b64encode(("%s:%s" % (g.ENV["SNOW_USER"], g.ENV["SNOW_PASSWORD"])).encode()).decode()
    url = SNOW_INSTANCE + "/api/now/attachment/file?table_name=%s&table_sys_id=%s&file_name=%s" % (table, sys_id, quote(file_name))
    req = urllib.request.Request(url, method="POST", data=data, headers={"Authorization": "Basic " + tok, "Accept": "application/json", "Content-Type": content_type})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        return e.code, {}


DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def discovery_for(b):
    """The discovery session file to attach, or (None, reason). Never raises."""
    if not b.get("attach_discovery"):
        return None, None
    names = [clean(n, 80) for n in (b.get("discovery_for") or []) if isinstance(n, str)][:6]
    try:
        f = g.find_discovery(names)
    except Exception as e:
        return None, "could not read the discovery folder (%s)" % str(e)[:60]
    return (f, None) if f else (None, "no discovery session file matches " + (", ".join(names) or "this use case"))


def snow_sys_id(table, field, value):
    key = (table, value)
    if key not in _snow_cache:
        from urllib.parse import quote
        c, j = snow("GET", "/api/now/table/%s?sysparm_query=%s&sysparm_fields=sys_id&sysparm_limit=1" % (table, quote("%s=%s" % (field, value))))
        res = (j.get("result") or []) if c == 200 else []
        if not res:
            return None
        _snow_cache[key] = res[0]["sys_id"]
    return _snow_cache[key]


def ticket_fields(b):
    """Validate and map the request to ServiceNow incident fields. Group must be a fulfiller SNOW-ASG group."""
    short = clean(b.get("short_description"), 160)
    if not short:
        raise ValueError("short_description required")
    cat = b.get("category") if b.get("category") in CATEGORIES else "Business Applications"
    sub = clean(b.get("subcategory"), 100)
    if cat in SUBCATEGORIES and sub not in SUBCATEGORIES[cat]:
        raise ValueError("subcategory must be one of: " + ", ".join(sorted(SUBCATEGORIES[cat])))
    grp = clean(b.get("assignment_group"), 80) or SNOW_GROUP
    if not GROUP_RE.match(grp) or ROLE_ONLY.search(grp):
        raise ValueError("assignment_group must be a SNOW-ASG fulfiller group")
    imp = str(b.get("impact")) if str(b.get("impact")) in ("1", "2", "3") else "3"
    urg = str(b.get("urgency")) if str(b.get("urgency")) in ("1", "2", "3") else "3"
    return {"short_description": short, "description": clean(b.get("description"), 8000), "category": cat,
            "subcategory": sub, "impact": imp, "urgency": urg, "contact_type": "self-service", "_group": grp}


def confirmation_for(fields, caller):
    blob = json.dumps({"f": fields, "c": caller}, sort_keys=True).encode()
    return hmac.new(CONFIRM_KEY, blob, hashlib.sha256).hexdigest()[:24]


def snow_user(caller):
    """Find exactly one active ServiceNow user by email or full name. None when absent or ambiguous."""
    from urllib.parse import quote
    if not caller:
        return None, "no caller given"
    q = ("email=%s" if "@" in caller else "name=%s") % caller
    c, j = snow("GET", "/api/now/table/sys_user?sysparm_query=%s&sysparm_fields=sys_id,name,email&sysparm_limit=2" % quote(q + "^active=true"))
    res = (j.get("result") or []) if c == 200 else []
    if len(res) == 1:
        return res[0], None
    return None, ("more than one ServiceNow user matches" if len(res) > 1 else "no matching ServiceNow user")


def uc_from_item(it):
    f = it.get("fields", {})
    return {
        "id": it["id"], "n": f.get("Title", ""), "w": f.get("Champions", ""), "d": f.get("Department", ""),
        "bu": f.get("BusinessUnit", ""), "s": "P" if f.get("Status") == "Plausible" else "Q",
        "t": [t for t in (f.get("Types") or "").split(",") if t in TYPES], "tool": f.get("Tool", ""),
        "v": f.get("Evidence", ""), "r": f.get("Risk", "") or "Not rated", "x": f.get("NextStep", ""),
        "dc": f.get("DataClass") or "Not recorded",
    }


def fu_from_item(it):
    f = it.get("fields", {})
    return {"id": it["id"], "n": f.get("Title", ""), "o": f.get("Owner", ""), "due": (f.get("Due") or "")[:10],
            "st": f.get("Status", "Open"), "rel": f.get("Related", "")}


def clean(v, n):
    return str(v or "").strip()[:n]


class H(BaseHTTPRequestHandler):
    server_version = "ChampionHub/1.0"

    def log_message(self, *a):  # keep the console quiet and free of query strings
        pass

    def send_json(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > 20000:
            raise ValueError("body too large")
        return json.loads(self.rfile.read(n) or b"{}")

    def same_origin(self):
        origin = self.headers.get("Origin")
        return self.headers.get("X-Hub") == "1" and (origin is None or origin == "http://%s:%d" % (HOST, PORT))

    # ---------- reads ----------
    def do_GET(self):
        p = urlparse(self.path).path
        try:
            if p == "/api/health":
                return self.send_json(200, {"ok": True, "writes": ALLOW_WRITES,
                                            "snow": {"configured": SNOW_READY, "create": SNOW_CREATE, "group": SNOW_GROUP},
                                            "lists": {k: bool(g.list_id(k)) for k in g.LIST_NAMES}})
            if p in ("/api/usecases", "/api/followups"):
                key = "usecases" if p.endswith("usecases") else "followups"
                items = g.all_items(key)
                if items is None:
                    return self.send_json(404, {"error": "list_not_provisioned"})
                conv = uc_from_item if key == "usecases" else fu_from_item
                return self.send_json(200, {"items": [conv(i) for i in items], "writes": ALLOW_WRITES})
            if p.startswith("/api/"):
                return self.send_json(404, {"error": "not_found"})
            return self.static(p)
        except Exception as e:  # never leak details beyond a short reason
            return self.send_json(502, {"error": "upstream_failed", "reason": str(e)[:120]})

    def static(self, p):
        p = "/index.html" if p in ("", "/") else p
        full = os.path.normpath(os.path.join(STATIC, p.lstrip("/")))
        ext = os.path.splitext(full)[1].lower()
        if not full.startswith(STATIC + os.sep) or ext not in STATIC_EXT or any(s.startswith(".") for s in full.split(os.sep)[len(STATIC.split(os.sep)):]):
            return self.send_json(404, {"error": "not_found"})
        try:
            with open(full, "rb") as f:
                b = f.read()
        except OSError:
            return self.send_json(404, {"error": "not_found"})
        self.send_response(200)
        self.send_header("Content-Type", (mimetypes.guess_type(full)[0] or "application/octet-stream") + ("; charset=utf-8" if ext in (".html", ".css", ".js") else ""))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    # ---------- writes (off by default) ----------
    def do_POST(self):
        return self.write("POST")

    def do_PATCH(self):
        return self.write("PATCH")

    def ticket(self):
        """Create a ServiceNow incident. Two steps: preview=true validates, resolves the group and caller, and returns a
        confirmation; the create call must carry that confirmation for the same fields. Dry run unless SNOW_ALLOW_CREATE=1
        and credentials are set."""
        try:
            b = self.body()
            fields = ticket_fields(b)
            caller = clean(b.get("caller"), 160)
            grp = fields.pop("_group")
            disc, disc_note = discovery_for(b)
            preview = dict(fields, assignment_group=grp, caller=caller, attachment=disc["name"] if disc else None)
            if not SNOW_CREATE:
                reason = "ServiceNow is not configured" if not SNOW_READY else "ticket creation is switched off"
                return self.send_json(200, {"dry_run": True, "reason": reason, "ticket": preview, "attachment_note": disc_note})
            gid = snow_sys_id("sys_user_group", "name", grp)
            if not gid:
                return self.send_json(422, {"error": "assignment_group_not_found", "group": grp})
            user, why = snow_user(caller)
            conf = confirmation_for(preview, caller)
            if b.get("preview") is True or str(b.get("preview")).lower() == "true":
                return self.send_json(200, {"preview": True, "ticket": preview, "confirmation": conf,
                                            "caller_found": bool(user), "caller_match": user and user.get("name"),
                                            "caller_note": None if user else (why + "; the name goes in the description instead"),
                                            "attachment_note": disc_note})
            if not hmac.compare_digest(str(b.get("confirmation") or ""), conf):
                return self.send_json(409, {"error": "confirmation_mismatch", "reason": "preview again: the fields changed or the server restarted"})
            fields["assignment_group"] = gid
            if user:
                fields["caller_id"] = user["sys_id"]
            elif caller:
                fields["description"] = ("Requested by: %s (%s)\n\n" % (caller, why)) + fields["description"]
            c, j = snow("POST", "/api/now/table/incident?sysparm_fields=number,sys_id", fields)
            if c not in (200, 201):
                return self.send_json(502, {"error": "servicenow_rejected", "status": c})
            r = j.get("result", {})
            att = None
            if disc and r.get("sys_id"):
                # the incident exists either way; a failed attachment is reported, never rolled back
                try:
                    data = g.graph_bytes("/drives/%s/items/%s/content" % (disc["drive"], disc["id"]))
                    ac, _ = snow_upload("incident", r["sys_id"], disc["name"], data, DOCX)
                    att = {"name": disc["name"], "ok": ac in (200, 201), "status": ac}
                except Exception as e:
                    att = {"name": disc["name"], "ok": False, "reason": str(e)[:80]}
            return self.send_json(201, {"ok": True, "number": r.get("number"), "sys_id": r.get("sys_id"), "ticket": preview, "attachment": att})
        except ValueError as e:
            return self.send_json(400, {"error": "bad_input", "reason": str(e)[:300]})
        except Exception as e:
            return self.send_json(502, {"error": "upstream_failed", "reason": str(e)[:120]})

    def write(self, method):
        p = urlparse(self.path).path
        if not self.same_origin():
            return self.send_json(403, {"error": "bad_origin"})
        if method == "POST" and p == "/api/ticket":
            return self.ticket()
        if not ALLOW_WRITES:
            return self.send_json(403, {"error": "writes_disabled"})
        try:
            b = self.body()
            site = g.site_id()
            if method == "POST" and p == "/api/usecases":
                if not clean(b.get("n"), 200):
                    return self.send_json(400, {"error": "name_required"})
                if b.get("s") not in ("P", "Q") or b.get("dc", "Not recorded") not in DATACLASS:
                    return self.send_json(400, {"error": "bad_enum"})
                types = [t for t in (b.get("t") or []) if t in TYPES]
                fields = {"Title": clean(b["n"], 200), "Champions": clean(b.get("w"), 200), "Department": clean(b.get("d"), 100),
                          "BusinessUnit": clean(b.get("bu"), 100), "Status": "Plausible" if b["s"] == "P" else "Potential",
                          "Types": ",".join(types), "Tool": clean(b.get("tool"), 200), "Evidence": clean(b.get("v"), 1000),
                          "Risk": clean(b.get("r"), 100), "NextStep": clean(b.get("x"), 1000), "DataClass": b.get("dc", "Not recorded")}
                lid = g.list_id("usecases")
                if not lid:
                    return self.send_json(404, {"error": "list_not_provisioned"})
                c, j = g.graph("POST", "/sites/%s/lists/%s/items" % (site, lid), {"fields": fields})
                return self.send_json(201 if c in (200, 201) else 502, {"ok": c in (200, 201), "id": j.get("id")})
            if method == "POST" and p == "/api/followups":
                due = clean(b.get("due"), 10)
                if not clean(b.get("n"), 200) or (due and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", due)):
                    return self.send_json(400, {"error": "bad_input"})
                fields = {"Title": clean(b["n"], 200), "Owner": clean(b.get("o"), 100), "Status": "Open", "Related": clean(b.get("rel"), 200)}
                if due:
                    fields["Due"] = due + "T00:00:00Z"
                lid = g.list_id("followups")
                if not lid:
                    return self.send_json(404, {"error": "list_not_provisioned"})
                c, j = g.graph("POST", "/sites/%s/lists/%s/items" % (site, lid), {"fields": fields})
                return self.send_json(201 if c in (200, 201) else 502, {"ok": c in (200, 201), "id": j.get("id")})
            m = re.fullmatch(r"/api/(usecases|followups)/(\d{1,9})", p)
            if method == "PATCH" and m:
                key, iid = m.group(1), m.group(2)
                lid = g.list_id(key)
                if not lid:
                    return self.send_json(404, {"error": "list_not_provisioned"})
                allowed = {"followups": {"Status": {"Open", "Done"}}, "usecases": {"Status": {"Plausible", "Potential"}, "DataClass": DATACLASS}}[key]
                fields = {k: v for k, v in b.items() if k in allowed and v in allowed[k]}
                if not fields:
                    return self.send_json(400, {"error": "nothing_to_update"})
                c, _ = g.graph("PATCH", "/sites/%s/lists/%s/items/%s/fields" % (site, lid, iid), fields)
                return self.send_json(200 if c == 200 else 502, {"ok": c == 200})
            return self.send_json(404, {"error": "not_found"})
        except ValueError:
            return self.send_json(400, {"error": "bad_json"})
        except Exception as e:
            return self.send_json(502, {"error": "upstream_failed", "reason": str(e)[:120]})


if __name__ == "__main__":
    print("AI Champion Hub on http://%s:%d  (writes %s)" % (HOST, PORT, "ON" if ALLOW_WRITES else "off"))
    ThreadingHTTPServer((HOST, PORT), H).serve_forever()
