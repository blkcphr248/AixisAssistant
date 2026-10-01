"""Minimal Graph client for the AI Champion Hub. Stdlib only. Credentials come from .env or the process environment.
Nothing here prints or logs the token or secret."""
import json, os, threading, time, urllib.error, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
SITE_HOST = "11302018.sharepoint.com"
SITE_PATH = "/sites/AIProject"
LIST_NAMES = {"usecases": "Champion Use Cases", "followups": "Champion Follow-ups"}


def load_env():
    env = dict(os.environ)
    path = os.path.join(HERE, ".env")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    env.setdefault(k.strip(), v.strip())
    return env


_text = lambda n, multi=False: {"name": n, "text": {"allowMultipleLines": True} if multi else {}}
_choice = lambda n, opts: {"name": n, "choice": {"choices": opts, "displayAs": "dropDownMenu"}}
SCHEMAS = {
    "usecases": [
        _text("Champions"), _text("Department"), _text("BusinessUnit"),
        _choice("Status", ["Plausible", "Potential"]),
        _text("Types"), _text("Tool"), _text("Evidence", True), _text("Risk"), _text("NextStep", True),
        _choice("DataClass", ["Public", "Internal", "Confidential", "Restricted", "Not recorded"]),
    ],
    "followups": [
        _text("Owner"), {"name": "Due", "dateTime": {"format": "dateOnly"}},
        _choice("Status", ["Open", "Done"]), _text("Related"),
    ],
}

ENV = load_env()
_tok = {"v": None, "exp": 0}
_lock = threading.Lock()
_cache = {}


def token():
    with _lock:
        if _tok["v"] and time.time() < _tok["exp"] - 120:
            return _tok["v"]
        for k in ("M365_BRIDGE_CLIENT_ID", "M365_BRIDGE_TENANT_ID", "M365_BRIDGE_CLIENT_SECRET"):
            if not ENV.get(k):
                raise RuntimeError("missing " + k)
        body = urllib.parse.urlencode({
            "client_id": ENV["M365_BRIDGE_CLIENT_ID"],
            "client_secret": ENV["M365_BRIDGE_CLIENT_SECRET"],
            "scope": "https://graph.microsoft.com/.default",
            "grant_type": "client_credentials",
        }).encode()
        req = urllib.request.Request(
            "https://login.microsoftonline.com/%s/oauth2/v2.0/token" % ENV["M365_BRIDGE_TENANT_ID"], data=body)
        try:
            data = json.load(urllib.request.urlopen(req, timeout=30))
        except urllib.error.HTTPError as e:
            raise RuntimeError("token request failed: HTTP %s" % e.code)
        _tok["v"], _tok["exp"] = data["access_token"], time.time() + int(data.get("expires_in", 3600))
        return _tok["v"]


def graph(method, path, body=None):
    """path starts with '/', relative to https://graph.microsoft.com/v1.0. Returns (status, json_or_{})."""
    url = path if path.startswith("https://graph.microsoft.com/") else "https://graph.microsoft.com/v1.0" + path
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={
        "Authorization": "Bearer " + token(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
            return r.status, (json.loads(raw) if raw else {})
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {}


def site_id():
    if "site" not in _cache:
        code, j = graph("GET", "/sites/%s:%s" % (SITE_HOST, SITE_PATH))
        if code != 200:
            raise RuntimeError("site lookup failed: HTTP %s" % code)
        _cache["site"] = j["id"]
    return _cache["site"]


def list_id(key, refresh=False):
    """Returns the list id for a hub list, or None when it has not been provisioned."""
    if refresh:
        _cache.pop("list:" + key, None)
    if "list:" + key not in _cache:
        name = LIST_NAMES[key].replace("'", "''")
        q = urllib.parse.quote("displayName eq '%s'" % name)
        code, j = graph("GET", "/sites/%s/lists?$filter=%s&$select=id,displayName" % (site_id(), q))
        if code != 200:
            raise RuntimeError("list lookup failed: HTTP %s" % code)
        v = j.get("value", [])
        if not v:
            return None
        _cache["list:" + key] = v[0]["id"]
    return _cache["list:" + key]


def all_items(key):
    lid = list_id(key)
    if lid is None:
        return None
    items, url = [], "/sites/%s/lists/%s/items?$expand=fields&$top=200" % (site_id(), lid)
    while url:
        code, j = graph("GET", url)
        if code != 200:
            raise RuntimeError("items read failed: HTTP %s" % code)
        items += j.get("value", [])
        url = j.get("@odata.nextLink")
    return items
