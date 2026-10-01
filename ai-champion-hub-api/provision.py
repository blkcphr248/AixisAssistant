"""Create the two hub lists on the AIProject site and optionally seed them from seed.json.
Dry run by default: it only reports what it would do. Pass --apply to create, --seed to load rows.
  python provision.py            # report only
  python provision.py --apply    # create missing lists
  python provision.py --apply --seed   # also seed an empty use-case list and the follow-ups list"""
import json, os, sys
import graphclient as g

APPLY, SEED = "--apply" in sys.argv, "--seed" in sys.argv
HERE = g.HERE
SCHEMAS = g.SCHEMAS


def seed_rows(key):
    with open(os.path.join(HERE, "seed.json"), encoding="utf-8") as f:
        seed = json.load(f)
    if key == "usecases":
        return [{"Title": r["n"], "Champions": r["w"], "Department": r["d"], "BusinessUnit": r["bu"],
                 "Status": "Plausible" if r["s"] == "P" else "Potential", "Types": ",".join(r["t"]),
                 "Tool": r["tool"], "Evidence": r["v"], "Risk": r["r"], "NextStep": r["x"], "DataClass": "Not recorded"}
                for r in seed["usecases"]]
    rows = []
    for f in seed["followups"]:
        row = {"Title": f["n"], "Owner": f["o"], "Status": "Open", "Related": f["rel"]}
        if f["due"]:
            row["Due"] = f["due"] + "T00:00:00Z"
        rows.append(row)
    return rows


site = g.site_id()
print("site:", g.SITE_HOST + g.SITE_PATH)
for key, name in g.LIST_NAMES.items():
    lid = g.list_id(key, refresh=True)
    if lid:
        print(f"[exists] {name}")
    elif not APPLY:
        print(f"[would create] {name} with columns: {', '.join(c['name'] for c in SCHEMAS[key])}")
        continue
    else:
        code, j = g.graph("POST", f"/sites/{site}/lists", {"displayName": name, "columns": SCHEMAS[key], "list": {"template": "genericList"}})
        if code not in (200, 201):
            sys.exit(f"create failed for {name}: HTTP {code} {json.dumps(j)[:300]}")
        print(f"[created] {name}")
        lid = g.list_id(key, refresh=True)
    if SEED and APPLY:
        code, j = g.graph("GET", f"/sites/{site}/lists/{lid}/items?$top=1")
        if code == 200 and j.get("value"):
            print(f"  seed skipped: {name} already has rows")
            continue
        n = 0
        for row in seed_rows(key):
            c, _ = g.graph("POST", f"/sites/{site}/lists/{lid}/items", {"fields": row})
            if c not in (200, 201):
                sys.exit(f"  seed failed at row {n + 1}: HTTP {c}")
            n += 1
        print(f"  seeded {n} rows")
if not APPLY:
    print("\nDry run only. Re-run with --apply (and --seed) to make changes.")
