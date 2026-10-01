"""Read-only probe: which Graph app roles does the bridge app hold, and can it see the AIProject site?
Reads credentials from .env next to this file. Prints roles and HTTP status codes only. Never prints the token or secret."""
import base64, json, os, sys, urllib.error, urllib.parse, urllib.request

here = os.path.dirname(os.path.abspath(__file__))
env = {}
with open(os.path.join(here, ".env"), encoding="utf-8") as f:
    for line in f:
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip()

for k in ("M365_BRIDGE_CLIENT_ID", "M365_BRIDGE_TENANT_ID", "M365_BRIDGE_CLIENT_SECRET"):
    if not env.get(k):
        sys.exit(f"missing {k}")

body = urllib.parse.urlencode({
    "client_id": env["M365_BRIDGE_CLIENT_ID"],
    "client_secret": env["M365_BRIDGE_CLIENT_SECRET"],
    "scope": "https://graph.microsoft.com/.default",
    "grant_type": "client_credentials",
}).encode()
req = urllib.request.Request(
    f"https://login.microsoftonline.com/{env['M365_BRIDGE_TENANT_ID']}/oauth2/v2.0/token", data=body)
try:
    tok = json.load(urllib.request.urlopen(req, timeout=30))["access_token"]
except urllib.error.HTTPError as e:
    err = json.loads(e.read().decode() or "{}")
    sys.exit(f"token request failed: HTTP {e.code} {err.get('error')} {str(err.get('error_description',''))[:200]}")

payload = tok.split(".")[1]
claims = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
print("app:", claims.get("app_displayname"), "| tenant matches:", claims.get("tid") == env["M365_BRIDGE_TENANT_ID"])
print("roles:", sorted(claims.get("roles", [])))
print("exp (utc epoch):", claims.get("exp"))

def get(url):
    r = urllib.request.Request(url, headers={"Authorization": "Bearer " + tok})
    try:
        with urllib.request.urlopen(r, timeout=30) as resp:
            return resp.status, json.load(resp)
    except urllib.error.HTTPError as e:
        return e.code, {}

code, site = get("https://graph.microsoft.com/v1.0/sites/11302018.sharepoint.com:/sites/AIProject")
print("AIProject site lookup:", code, site.get("id", "")[:60] if code == 200 else "")
if code == 200:
    sid = site["id"]
    c2, lists = get(f"https://graph.microsoft.com/v1.0/sites/{sid}/lists?$select=displayName,id&$top=50")
    print("lists:", c2, [l["displayName"] for l in lists.get("value", [])] if c2 == 200 else "")
