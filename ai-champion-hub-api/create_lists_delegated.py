"""Create the two hub lists on the AIProject site, signed in as YOU (device code, delegated, MFA).
The bridge app cannot create lists. This uses your own sign-in and your own rights, then discards the token.
Uses the public Microsoft Graph Command Line Tools client, the same one Connect-MgGraph uses.
  python create_lists_delegated.py
Safe to re-run: it skips lists that already exist and never deletes anything."""
import json, sys, time, urllib.error, urllib.parse, urllib.request
import graphclient as g

CLIENT = "14d82eec-204b-4c2f-b7e8-296a70dab67e"  # Microsoft Graph Command Line Tools (public client)
TENANT = g.ENV["M365_BRIDGE_TENANT_ID"]
SCOPE = "https://graph.microsoft.com/Sites.Manage.All offline_access"


def post(url, data):
    req = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode())
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


code, dc = post(f"https://login.microsoftonline.com/{TENANT}/oauth2/v2.0/devicecode", {"client_id": CLIENT, "scope": SCOPE})
if code != 200:
    sys.exit(f"device code request failed: {dc.get('error')} {str(dc.get('error_description', ''))[:200]}")
print(f"\nSIGN IN: open {dc['verification_uri']} and enter code {dc['user_code']}\n", flush=True)

deadline = time.time() + int(dc.get("expires_in", 900))
token = None
while time.time() < deadline:
    time.sleep(int(dc.get("interval", 5)))
    c, t = post(f"https://login.microsoftonline.com/{TENANT}/oauth2/v2.0/token", {
        "grant_type": "urn:ietf:params:oauth:grant-type:device_code", "client_id": CLIENT, "device_code": dc["device_code"]})
    if c == 200:
        token = t["access_token"]
        break
    if t.get("error") != "authorization_pending":
        sys.exit(f"sign-in failed: {t.get('error')} {str(t.get('error_description', ''))[:300]}")
if not token:
    sys.exit("sign-in timed out")
import base64
_claims = json.loads(base64.urlsafe_b64decode(token.split(".")[1] + "=" * (-len(token.split(".")[1]) % 4)))
print("Signed in as:", _claims.get("upn") or _claims.get("unique_name") or _claims.get("preferred_username"), flush=True)
print("Scopes:", _claims.get("scp"), flush=True)


def graph(method, path, body=None):
    req = urllib.request.Request("https://graph.microsoft.com/v1.0" + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read())
        except Exception:
            return e.code, {}


c, site = graph("GET", f"/sites/{g.SITE_HOST}:{g.SITE_PATH}")
if c != 200:
    sys.exit(f"site lookup failed: HTTP {c}")
print("Site:", site.get("webUrl"))
for key, name in g.LIST_NAMES.items():
    q = urllib.parse.quote(f"displayName eq '{name}'")
    c, found = graph("GET", f"/sites/{site['id']}/lists?$filter={q}&$select=id,displayName")
    if c == 200 and found.get("value"):
        print(f"[exists]  {name}")
        continue
    c, j = graph("POST", f"/sites/{site['id']}/lists", {"displayName": name, "columns": g.SCHEMAS[key], "list": {"template": "genericList"}})
    if c not in (200, 201):
        sys.exit(f"create failed for {name}: HTTP {c} {json.dumps(j)[:300]}")
    print(f"[created] {name}")
print("Done. Next: python provision.py --apply --seed")
