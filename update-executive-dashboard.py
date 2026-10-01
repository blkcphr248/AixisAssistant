#!/usr/bin/env python3
"""
update-executive-dashboard.py

Regenerates the "verified data" block of executive-dashboard.html (DEPTS,
SURFACES, WK_LABELS, WK_ACTIVE, COHORTS, plus the new AGENTS block) and a
fresh ValueLens-Real-Data/per-user.js, from whichever of the 4 canonical
ValueLens CSVs currently exist:

  ValueLens-Real-Data/purview_audit.csv
  ValueLens-Real-Data/entra_users.csv
  ValueLens-Real-Data/agent365_inventory.csv
  ValueLens-Real-Data/copilot_dashboard_metrics.csv

Every source is optional. Missing files are logged and skipped -- a partial
refresh is better than none. Uses only the standard library (no pandas/
openpyxl) so it runs with the bare python.exe already on this machine.

---------------------------------------------------------------------------
SCHEMA NOTES (reverse-engineered from the live executive-dashboard.html and
ValueLens-Real-Data/per-user.js this session, then verified against the real
export at C:\\Users\\awashington\\Downloads\\Copilot_dashboard_metric_Sep17_2026_0825Hours.csv):

PersonId pseudonymization: the existing per-user.js uses the first 8 hex
characters of the metrics export's PersonId GUID as the pseudonym (e.g. real
PersonId "00a69327-9936-30bf-a125-b8ab8d1231e2" -> pseudonym "00a69327",
confirmed against the live file: that exact 8-char id appears in per-user.js
with dept "Office (1320-00)" and chatPromptsUnlicensed=45, which matches the
sum of "Copilot Chat prompts submitted (without Copilot license)" across
that PersonId's 16 weekly rows in the real export). Reusing this scheme
keeps the same real person hashing to the same pseudonym run over run.

Per-row column semantics (confirmed empirically, not just from column
names -- verified against two real PersonIds, one heavy licensed user and
one light unlicensed user):
  - "Total Copilot actions taken" is INCREMENTAL per week (a per-week action
    count), NOT cumulative -- summing it across a person's 27 weekly rows
    reproduces the existing USERS[*].actions value exactly (verified: one
    user's 27-week sum = 5108, matching their existing per-user.js row).
  - "Copilot Chat prompts submitted" (licensed) and "...( without Copilot
    license)" are likewise incremental per week -- summed across weeks they
    reproduce chatPromptsLicensed / chatPromptsUnlicensed exactly.
  - "Copilot active weeks" is NOT what the dashboard's weeksActive uses --
    that Microsoft column plateaus (observed capping at 12 for a user who
    was active all 27 weeks), i.e. it looks like a trailing/rolling count,
    not a whole-window cumulative count. The dashboard's weeksActive is
    instead a plain count of weekly rows where "Total Copilot actions
    taken" > 0 across the export window (verified: 27 weeks all with
    actions > 0 -> weeksActive 27, matching the existing row exactly; an
    unlicensed chat-only user with 0 actions every week -> weeksActive 0,
    also matching, even though they had unlicensed chat prompts in 6 of
    those weeks -- weeksActive counts licensed *actions* weeks only, not
    chat-prompt weeks).
  - Weekly active-user counts (WK_ACTIVE) reproduce the existing hardcoded
    values exactly as: for each MetricDate, count distinct PersonId with
    "Total Copilot actions taken" > 0 that week (verified against the first
    5 weeks of the existing WK_ACTIVE array: 84, 83, 83, 77, 75 -- all
    matched exactly with no license-flag filtering needed, since inactive
    weeks never have actions > 0 without the flag anyway).
  - topSurface is the argmax, across a fixed set of 7 "Copilot actions
    taken in <surface>" columns (Copilot app / Outlook / Teams / Word /
    Excel / Edge / PowerPoint), of that person's all-weeks sum for each
    surface -- "Copilot actions taken in Copilot Chat" and "...in OneNote"
    are deliberately excluded from this race (confirmed: "Copilot Chat" and
    "OneNote" never appear as a topSurface value anywhere in the existing
    708-row per-user.js, only Copilot app / Outlook / Teams / Word / "-"
    are observed, consistent with Excel/Edge/PowerPoint being legal but
    rare candidates given their much smaller aggregate volumes in
    SURFACES). "-" means all candidate surfaces summed to 0.
  - SURFACES peopleCount/promptCount are aggregated independently per
    surface across the whole export (not derived from the per-user
    topSurface field, which would undercount): peopleCount = number of
    distinct PersonId with a nonzero all-weeks sum for that surface's raw
    column, promptCount = the all-people all-weeks sum of that column.
    "Copilot Chat (licensed)" uses the "Copilot Chat prompts submitted"
    column (not "Copilot actions taken in Copilot Chat") -- this is the
    same column USERS.chatPromptsLicensed sums, so SURFACES' promptCount
    for that row is exactly sum(USERS[*].chatPromptsLicensed).

DEPARTMENT NORMALIZATION (documented, not just coded -- required by the
task spec): copilot_dashboard_metrics.csv's "Organization" column and
entra_users.csv's "Department" column are both raw HR/export strings and do
NOT reliably match on some canonical cleaned label -- the live dashboard's
own DEPTS array already treats things like "IT", "IT Department", and
"Information Technology" as three DISTINCT buckets, so there is no attempt
here to fuzzy-merge those into one "IT". The join key used to line up the
two sources for one DEPTS row is: normalize(s) = s.strip().casefold() with
internal whitespace collapsed to a single space. Two department strings
that normalize to the same key are treated as the same department; nothing
fuzzier than that (no manual synonym table) is attempted, so near-duplicates
stay as separate rows exactly like the current data does. Any normalized
key present in one source's aggregation but not the other's is logged as a
mismatch in last-run-summary.md rather than silently dropped -- entra-only
departments are kept with active/actions/unlicensedNoSeat = 0 (headcount
exists, just no usage yet); metrics-only departments are kept with seats = 0
and headcount = the count of distinct PersonId observed for that department
in the metrics export (no entra roster to size it against).

IMPORTANT: per the existing dashboard's own explicit design (see
openPerson()'s note in executive-dashboard.html), the Copilot usage export's
PersonId is Microsoft's pseudonymous identifier and CANNOT be joined to a
real UPN/name/email at the per-person level -- there is no key. Department
cross-referencing therefore only ever happens at the aggregate (string-name)
level, never per-person. USERS[*].dept is always the raw metrics
Organization string for that PersonId; it is never replaced with an entra
Department value, because there is no valid per-person join to do that with.
---------------------------------------------------------------------------
"""

import csv
import io
import re
import sys
from collections import defaultdict, Counter
from datetime import datetime
from pathlib import Path

BASE = Path(r"C:\Users\awashington\my-agent")
DATA_DIR = BASE / "ValueLens-Real-Data"
DASHBOARD_HTML = BASE / "executive-dashboard.html"
PER_USER_JS = DATA_DIR / "per-user.js"
SUMMARY_MD = DATA_DIR / "last-run-summary.md"

PURVIEW_CSV = DATA_DIR / "purview_audit.csv"
ENTRA_CSV = DATA_DIR / "entra_users.csv"
AGENT365_CSV = DATA_DIR / "agent365_inventory.csv"
METRICS_CSV = DATA_DIR / "copilot_dashboard_metrics.csv"

# Reused from the existing dashboard's :root palette -- do not invent new colors.
COLOR_ACCENT = "#EE4924"
COLOR_POS = "#1A9E5C"
COLOR_SLATE = "#677A99"
COLOR_TEAL = "#2C514A"
COLOR_FAINT = "#BCB2AD"

# The 7 "Copilot actions taken in <X>" columns that compete for topSurface,
# and that SURFACES' M365-app-family rows are built from. "Copilot Chat" and
# "OneNote" action columns are deliberately excluded (see module docstring).
SURFACE_ACTION_COLUMNS = [
    ("Copilot app", "Copilot actions taken in Microsoft 365 Copilot app", COLOR_ACCENT),
    # ^ display name used for topSurface (matches per-user.js's existing values);
    # SURFACES itself relabels this row to "M365 Copilot app" below to match the
    # existing dashboard's SURFACES display string exactly.
    ("Outlook", "Copilot actions taken in Outlook", COLOR_SLATE),
    ("Teams", "Copilot actions taken in Teams", COLOR_TEAL),
    ("Word", "Copilot actions taken in Word", COLOR_FAINT),
    ("Edge", "Copilot actions taken in Edge", COLOR_FAINT),
    ("PowerPoint", "Copilot actions taken in Powerpoint", COLOR_FAINT),
    ("Excel", "Copilot actions taken in Excel", COLOR_FAINT),
]
CHAT_LICENSED_COLUMN = "Copilot Chat prompts submitted"
CHAT_UNLICENSED_COLUMN = "Copilot Chat prompts submitted (without Copilot license)"
TOTAL_ACTIONS_COLUMN = "Total Copilot actions taken"
ENABLED_FLAG_COLUMN = "Copilot Enabled User"
ORG_COLUMN = "Organization"

WEEK_LABEL_FMT = "%b %-d" if sys.platform != "win32" else None  # win32 strftime has no '-d'


def week_label(date_str):
    """'2026-03-08' -> 'Mar 8' (matches the existing WK_LABELS style)."""
    dt = datetime.strptime(date_str, "%Y-%m-%d")
    return f"{dt.strftime('%b')} {dt.day}"


def normalize_dept(s):
    """Join key only -- see module docstring's DEPARTMENT NORMALIZATION note.
    Trim + casefold + collapse internal whitespace. No synonym table."""
    if s is None:
        return ""
    return re.sub(r"\s+", " ", s.strip()).casefold()


def read_csv_dicts(path):
    """Returns (rows, error) -- rows is None if the file is missing."""
    if not path.exists():
        return None, "missing"
    try:
        with open(path, encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            rows = list(reader)
        return rows, None
    except Exception as e:  # pragma: no cover - defensive, logged not raised
        return None, f"error reading file: {e}"


def to_int(v, default=0):
    try:
        if v is None or v == "":
            return default
        return int(float(v))
    except (ValueError, TypeError):
        return default


def truthy(v):
    if v is None:
        return False
    return str(v).strip().lower() in ("1", "true", "yes", "y")


# ---------------------------------------------------------------------------
# Load sources
# ---------------------------------------------------------------------------

log = []  # human-readable lines for last-run-summary.md
def note(msg):
    log.append(msg)
    print(msg)


note("=" * 70)
note("update-executive-dashboard.py run @ " + datetime.now().strftime("%Y-%m-%d %H:%M:%S"))
note("=" * 70)

metrics_rows, metrics_err = read_csv_dicts(METRICS_CSV)
entra_rows, entra_err = read_csv_dicts(ENTRA_CSV)
agent365_rows, agent365_err = read_csv_dicts(AGENT365_CSV)
purview_rows, purview_err = read_csv_dicts(PURVIEW_CSV)

sources_present = []
sources_missing = []
for name, rows, err in [
    ("copilot_dashboard_metrics.csv", metrics_rows, metrics_err),
    ("entra_users.csv", entra_rows, entra_err),
    ("agent365_inventory.csv", agent365_rows, agent365_err),
    ("purview_audit.csv", purview_rows, purview_err),
]:
    if rows is None:
        sources_missing.append((name, err))
        note(f"[SKIP] {name}: {err}")
    else:
        sources_present.append((name, len(rows)))
        note(f"[OK]   {name}: {len(rows)} rows")

if not metrics_rows:
    note("No copilot_dashboard_metrics.csv -- USERS/DEPTS/SURFACES/WK_*/COHORTS "
         "cannot be recomputed this run. per-user.js and executive-dashboard.html "
         "will be left untouched.")


# ---------------------------------------------------------------------------
# Build USERS rows from copilot_dashboard_metrics.csv
# ---------------------------------------------------------------------------

USERS = []          # [PersonId8, dept, licensed(0/1), weeksActive, actions, chatLic, chatUnlic, topSurface]
WK_LABELS = []
WK_ACTIVE = []
SURFACES = []

if metrics_rows:
    by_person = defaultdict(list)
    dates_seen = set()
    for r in metrics_rows:
        pid = (r.get("PersonId") or "").strip()
        if not pid:
            continue
        by_person[pid].append(r)
        d = (r.get("MetricDate") or "").strip()
        if d:
            dates_seen.add(d)

    # ---- WK_LABELS / WK_ACTIVE ----
    dates_sorted = sorted(dates_seen)
    WK_LABELS = [week_label(d) for d in dates_sorted]
    rows_by_date = defaultdict(list)
    for r in metrics_rows:
        d = (r.get("MetricDate") or "").strip()
        if d:
            rows_by_date[d].append(r)
    for d in dates_sorted:
        active = sum(1 for r in rows_by_date[d] if to_int(r.get(TOTAL_ACTIONS_COLUMN)) > 0)
        WK_ACTIVE.append(active)

    # ---- per-person aggregation ----
    surface_people = {name: set() for name, _, _ in SURFACE_ACTION_COLUMNS}
    surface_totals = {name: 0 for name, _, _ in SURFACE_ACTION_COLUMNS}
    chat_lic_people = set()
    chat_lic_total = 0

    dept_mismatch_probe = Counter()  # normalized org -> raw label, for cross-ref logging later

    for pid, rows in by_person.items():
        pseudo = pid[:8] if len(pid) >= 8 else pid
        rows_sorted = sorted(rows, key=lambda r: r.get("MetricDate") or "")
        # dept: most common raw Organization string across this person's rows
        orgs = Counter((r.get(ORG_COLUMN) or "").strip() for r in rows_sorted if (r.get(ORG_COLUMN) or "").strip())
        dept = orgs.most_common(1)[0][0] if orgs else "(unassigned)"

        weeks_active = sum(1 for r in rows_sorted if to_int(r.get(TOTAL_ACTIONS_COLUMN)) > 0)
        actions_total = sum(to_int(r.get(TOTAL_ACTIONS_COLUMN)) for r in rows_sorted)
        chat_lic = sum(to_int(r.get(CHAT_LICENSED_COLUMN)) for r in rows_sorted)
        chat_unlic = sum(to_int(r.get(CHAT_UNLICENSED_COLUMN)) for r in rows_sorted)
        licensed = 1 if any(truthy(r.get(ENABLED_FLAG_COLUMN)) for r in rows_sorted) else 0

        # topSurface
        best_name, best_val = "-", 0
        for name, col, _color in SURFACE_ACTION_COLUMNS:
            total = sum(to_int(r.get(col)) for r in rows_sorted)
            surface_totals[name] += total
            if total > 0:
                surface_people[name].add(pid)
            if total > best_val:
                best_name, best_val = name, total
        top_surface = best_name if best_val > 0 else "-"

        if chat_lic > 0:
            chat_lic_people.add(pid)
        chat_lic_total += chat_lic

        USERS.append([pseudo, dept, licensed, weeks_active, actions_total, chat_lic, chat_unlic, top_surface])

    # sort like the original file roughly does (highest actions first) -- cosmetic only,
    # the page re-sorts client-side anyway.
    USERS.sort(key=lambda u: -(u[4] + u[6]))

    for name, _col, color in SURFACE_ACTION_COLUMNS:
        display_name = "M365 Copilot app" if name == "Copilot app" else name
        SURFACES.append([display_name, len(surface_people[name]), surface_totals[name], color])
    SURFACES.append(["Copilot Chat (licensed)", len(chat_lic_people), chat_lic_total, COLOR_POS])
    # Re-order to match the existing display order (Copilot app, Copilot Chat, Outlook, Teams, Word, Edge, PowerPoint, Excel)
    order = ["M365 Copilot app", "Copilot Chat (licensed)", "Outlook", "Teams", "Word", "Edge", "PowerPoint", "Excel"]
    SURFACES.sort(key=lambda s: order.index(s[0]) if s[0] in order else 99)

    note(f"Built USERS: {len(USERS)} people from {len(by_person)} distinct PersonIds "
         f"across {len(dates_sorted)} weekly snapshots ({dates_sorted[0] if dates_sorted else '?'} "
         f"to {dates_sorted[-1] if dates_sorted else '?'}).")


# ---------------------------------------------------------------------------
# DEPTS -- cross-reference USERS (metrics-derived) with entra_users.csv
# ---------------------------------------------------------------------------

DEPTS = []
if metrics_rows:
    # metrics-side aggregation, keyed by normalized dept
    metrics_dept = defaultdict(lambda: {"label": None, "people": set(), "seats_lic": 0,
                                         "active": 0, "unlic_nolic": 0, "actions": 0})
    for u in USERS:
        pseudo, dept, licensed, weeks_active, actions, chat_lic, chat_unlic, top = u
        key = normalize_dept(dept)
        bucket = metrics_dept[key]
        if bucket["label"] is None:
            bucket["label"] = dept
        bucket["people"].add(pseudo)
        if licensed:
            bucket["seats_lic"] += 1
            if weeks_active > 0:
                bucket["active"] += 1
        else:
            if chat_unlic > 0:
                bucket["unlic_nolic"] += 1
        bucket["actions"] += actions

    entra_dept = defaultdict(lambda: {"label": None, "headcount": 0, "seats": 0})
    if entra_rows:
        for r in entra_rows:
            d = (r.get("Department") or "").strip() or "(unassigned)"
            key = normalize_dept(d)
            bucket = entra_dept[key]
            if bucket["label"] is None:
                bucket["label"] = d
            bucket["headcount"] += 1
            if truthy(r.get("HasCopilotLicense")):
                bucket["seats"] += 1

    all_keys = set(metrics_dept.keys()) | set(entra_dept.keys())
    entra_only = sorted(entra_dept.keys() - metrics_dept.keys())
    metrics_only = sorted(metrics_dept.keys() - entra_dept.keys())

    if entra_rows:
        if entra_only:
            note(f"[WARN] {len(entra_only)} department(s) in entra_users.csv have no matching "
                 f"department in copilot_dashboard_metrics.csv (normalized): "
                 + ", ".join(entra_dept[k]['label'] for k in entra_only[:15])
                 + (" ..." if len(entra_only) > 15 else ""))
        if metrics_only:
            note(f"[WARN] {len(metrics_only)} department(s) in copilot_dashboard_metrics.csv have no "
                 f"matching department in entra_users.csv (normalized): "
                 + ", ".join(metrics_dept[k]['label'] for k in metrics_only[:15])
                 + (" ..." if len(metrics_only) > 15 else ""))
    else:
        note("[WARN] entra_users.csv missing -- DEPTS headcount/seats fall back to metrics-derived "
             "counts (distinct PersonId per department, licensed-flag count) for every row.")

    for key in all_keys:
        m = metrics_dept.get(key)
        e = entra_dept.get(key)
        label = (e["label"] if e else None) or (m["label"] if m else None) or key
        if e:
            headcount = e["headcount"]
            seats = e["seats"]
        else:
            headcount = len(m["people"]) if m else 0
            seats = m["seats_lic"] if m else 0
        active = m["active"] if m else 0
        unlicensedNoSeat = m["unlic_nolic"] if m else 0
        actions = m["actions"] if m else 0
        DEPTS.append([label, headcount, seats, active, unlicensedNoSeat, actions])

    DEPTS.sort(key=lambda d: -d[2])  # by seats desc, matching current file's rough order
    note(f"Built DEPTS: {len(DEPTS)} department buckets.")


# ---------------------------------------------------------------------------
# COHORTS -- 12+/4-11/1-3 active weeks (of 27, or whatever the window length is)
# ---------------------------------------------------------------------------

COHORTS = []
if metrics_rows:
    n_weeks = len(WK_LABELS)
    sustained = sum(1 for u in USERS if u[3] >= 12)
    intermittent = sum(1 for u in USERS if 4 <= u[3] <= 11)
    trial = sum(1 for u in USERS if 1 <= u[3] <= 3)
    COHORTS = [
        ["Sustained", sustained, f"12+ of {n_weeks} weeks", COLOR_POS],
        ["Intermittent", intermittent, "4-11 weeks", COLOR_ACCENT],
        ["Trial only", trial, "1-3 weeks", COLOR_SLATE],
    ]
    note(f"Built COHORTS: sustained={sustained}, intermittent={intermittent}, trial={trial} "
         f"(of {len(USERS)} total people, window={n_weeks} weeks).")


# ---------------------------------------------------------------------------
# AGENTS -- from agent365_inventory.csv, adoption count cross-referenced
# against purview_audit.csv (AgentId/AgentName)
# ---------------------------------------------------------------------------

AGENTS = []
if agent365_rows:
    purview_agent_counts = Counter()
    if purview_rows:
        for r in purview_rows:
            aid = (r.get("AgentId") or "").strip()
            aname = (r.get("AgentName") or "").strip()
            if aid:
                purview_agent_counts[("id", aid.casefold())] += 1
            if aname:
                purview_agent_counts[("name", aname.casefold())] += 1

    zero_match = 0
    for r in agent365_rows:
        name = (r.get("Name") or "").strip()
        host = (r.get("Host Products") or "").strip()
        status = (r.get("Status") or "").strip()
        version = (r.get("Version") or "").strip()
        created = (r.get("Created Date") or "").strip()
        adoption = 0
        if purview_rows:
            adoption = purview_agent_counts.get(("name", name.casefold()), 0)
        if adoption == 0:
            zero_match += 1
        AGENTS.append([name, host, status, version, created, adoption])

    AGENTS.sort(key=lambda a: -a[5])
    note(f"Built AGENTS: {len(AGENTS)} agents from agent365_inventory.csv.")
    if purview_rows:
        note(f"[WARN] {zero_match} of {len(AGENTS)} agents had 0 matching purview_audit.csv rows "
             f"by AgentName -- if this is most/all of them, the join key may be wrong "
             f"(agent365 inventory's 'Name' vs Purview's 'AgentName' may not share values 1:1; "
             f"consider whether AgentId is a better key once its provenance is confirmed).")
    else:
        note("[WARN] purview_audit.csv missing -- all AGENTS adoption counts are 0 (not computed).")
else:
    note("[SKIP] agent365_inventory.csv missing or empty -- AGENTS block left unchanged / empty.")


# ---------------------------------------------------------------------------
# Write per-user.js (full overwrite)
# ---------------------------------------------------------------------------

def js_string(s):
    return '"' + str(s).replace("\\", "\\\\").replace('"', '\\"') + '"'


def js_row(row):
    parts = []
    for v in row:
        if isinstance(v, str):
            parts.append(js_string(v))
        else:
            parts.append(str(v))
    return "[" + ",".join(parts) + "]"


if metrics_rows:
    users_js = "var USERS=[" + ",".join(js_row(u) for u in USERS) + "];"
    PER_USER_JS.write_text(users_js, encoding="utf-8")
    note(f"Wrote {PER_USER_JS} ({len(USERS)} rows, {len(users_js):,} bytes).")
else:
    note(f"[SKIP] per-user.js left untouched (no copilot_dashboard_metrics.csv this run).")


# ---------------------------------------------------------------------------
# Backup + targeted regex replacement of executive-dashboard.html
# ---------------------------------------------------------------------------

def make_backup_path():
    today = datetime.now().strftime("%Y-%m-%d")
    base = DASHBOARD_HTML.with_name(DASHBOARD_HTML.name + f".bak-{today}")
    if not base.exists():
        return base
    n = 2
    while True:
        candidate = DASHBOARD_HTML.with_name(DASHBOARD_HTML.name + f".bak-{today}-{n}")
        if not candidate.exists():
            return candidate
        n += 1


def js_array_literal(rows):
    return "[" + ",".join(js_row(r) for r in rows) + "]"


def js_number_array(vals):
    return "[" + ",".join(str(v) for v in vals) + "]"


def js_str_array(vals):
    return "[" + ",".join(js_string(v) for v in vals) + "]"


def balanced_brackets(js_snippet):
    """Cheap syntax sanity check: brackets/braces/parens balance and the
    snippet parses as a JS array literal via a minimal bracket-depth scan."""
    depth = 0
    in_str = False
    quote = None
    escape = False
    for ch in js_snippet:
        if escape:
            escape = False
            continue
        if in_str:
            if ch == "\\":
                escape = True
            elif ch == quote:
                in_str = False
            continue
        if ch in ('"', "'"):
            in_str = True
            quote = ch
            continue
        if ch in "[{(":
            depth += 1
        elif ch in "]})":
            depth -= 1
            if depth < 0:
                return False
    return depth == 0 and not in_str


REPLACEMENTS_MADE = []

if any([metrics_rows]):
    html = DASHBOARD_HTML.read_text(encoding="utf-8")
    original_html = html

    backup_path = make_backup_path()
    backup_path.write_text(original_html, encoding="utf-8")
    note(f"Backed up executive-dashboard.html -> {backup_path}")

    def replace_var(html_text, varname, new_literal):
        pattern = re.compile(r"var " + re.escape(varname) + r"=\[.*?\];", re.DOTALL)
        new_stmt = f"var {varname}={new_literal};"
        if not balanced_brackets(new_literal):
            note(f"[ABORT] Newly built {varname} literal failed bracket-balance check -- "
                 f"not writing this block.")
            return html_text, False
        new_text, count = pattern.subn(new_stmt, html_text, count=1)
        if count == 0:
            note(f"[WARN] Could not find existing 'var {varname}=[...]' block to replace -- skipped.")
            return html_text, False
        REPLACEMENTS_MADE.append(varname)
        return new_text, True

    if DEPTS:
        html, _ = replace_var(html, "DEPTS", js_array_literal(DEPTS))
    if SURFACES:
        html, _ = replace_var(html, "SURFACES", js_array_literal(SURFACES))
    if WK_LABELS:
        html, _ = replace_var(html, "WK_LABELS", js_str_array(WK_LABELS))
    if WK_ACTIVE:
        html, _ = replace_var(html, "WK_ACTIVE", js_number_array(WK_ACTIVE))
    if COHORTS:
        html, _ = replace_var(html, "COHORTS", js_array_literal(COHORTS))

    # ---- AGENTS: insert or update ----
    if AGENTS:
        agents_literal = js_array_literal(AGENTS)
        agents_stmt = f"var AGENTS={agents_literal};"
        if not balanced_brackets(agents_literal):
            note("[ABORT] Newly built AGENTS literal failed bracket-balance check -- not writing it.")
        elif re.search(r"var AGENTS=\[.*?\];", html, re.DOTALL):
            html = re.sub(r"var AGENTS=\[.*?\];", agents_stmt, html, count=1, flags=re.DOTALL)
            REPLACEMENTS_MADE.append("AGENTS")
        else:
            # first run: insert right after the COHORTS line
            marker = re.search(r"var COHORTS=\[.*?\];\n", html, re.DOTALL)
            if marker:
                insert_at = marker.end()
                html = html[:insert_at] + agents_stmt + "\n" + html[insert_at:]
                REPLACEMENTS_MADE.append("AGENTS (inserted)")
            else:
                note("[WARN] Could not find COHORTS anchor to insert AGENTS after -- AGENTS not written.")

    # ---- New Agent 365 Inventory card markup + renderer (idempotent insert) ----
    AGENT_CARD_MARKER = "agent365-inventory-card"
    if AGENTS and AGENT_CARD_MARKER not in html:
        card_html = '''
    <div class="card pad0 tablecard" id="agent365-inventory-card">
      <div class="thead-bar">
        <h3>Agent 365 Inventory</h3>
        <span style="font-size:10px;color:var(--faint);margin-right:auto">AGENTS &middot; ADOPTION VIA PURVIEW</span>
        <span id="agentCount" style="font-size:12px;color:var(--muted)"></span>
      </div>
      <table>
        <thead><tr>
          <th style="text-align:left;padding-left:18px">Agent</th>
          <th>Host products</th>
          <th>Status</th>
          <th>Version</th>
          <th>Created</th>
          <th>Adoption</th>
        </tr></thead>
        <tbody id="agentsTbody"></tbody>
      </table>
      <div class="empty" id="agentsEmpty" style="display:none">No Agent 365 inventory data yet.</div>
    </div>
'''
        # Insert right before the .flag disclaimer div, inside .grid, so it
        # keeps the single-screen fintech layout intent as its own full-width row.
        flag_idx = html.find('<div class="flag">')
        if flag_idx != -1:
            html = html[:flag_idx] + card_html.lstrip("\n") + "\n    " + html[flag_idx:]
        else:
            note("[WARN] Could not find .flag anchor to insert Agent 365 card before -- card not inserted.")

        agents_js_block = '''
function renderAgents(){
  var el=document.getElementById("agentsTbody");
  if(!el)return;
  var rows=(typeof AGENTS!=="undefined")?AGENTS:[];
  document.getElementById("agentsEmpty").style.display=rows.length?"none":"block";
  document.getElementById("agentCount").textContent=rows.length?rows.length+" agents":"";
  el.innerHTML=rows.map(function(a){
    var statusClass=/enabled|active/i.test(a[2])?"up":(/disabled|blocked/i.test(a[2])?"down":"neutral");
    var adoptCell=a[5]>0?'<span class="pill up">'+fmt(a[5])+'</span>':'<span style="color:var(--faint)">0</span>';
    return '<tr><td style="text-align:left"><div class="asset"><div class="coin" style="background:rgba(238,73,36,.12);color:var(--accent);width:28px;height:28px;font-size:10px;font-weight:600">'+
      (a[0]||"--").replace(/[^A-Za-z0-9]/g,"").slice(0,2).toUpperCase()+'</div><div><div class="nm">'+(a[0]||"(unnamed)")+'</div></div></div></td>'+
      '<td style="text-align:left;color:var(--muted)">'+(a[1]||"—")+'</td>'+
      '<td><span class="pill '+statusClass+'">'+(a[2]||"—")+'</span></td>'+
      '<td>'+(a[3]||"—")+'</td><td>'+(a[4]||"—")+'</td>'+
      '<td style="font-weight:600">'+adoptCell+'</td></tr>';
  }).join("");
}
renderAgents();
'''
        # Append the renderer + call right before the closing </script> of the
        # main data script block (the last </script> before </body>).
        last_script_close = html.rfind("</script>")
        if last_script_close != -1:
            html = html[:last_script_close] + agents_js_block + html[last_script_close:]
        note("Inserted new Agent 365 Inventory card (markup + renderAgents()).")

    if html != original_html:
        DASHBOARD_HTML.write_text(html, encoding="utf-8")
        note(f"Wrote executive-dashboard.html. Blocks replaced: {', '.join(REPLACEMENTS_MADE) or '(none)'}")
    else:
        note("executive-dashboard.html unchanged (nothing to replace) -- no write performed; "
             "backup above is still on disk but harmless.")
else:
    note("[SKIP] executive-dashboard.html left untouched (no copilot_dashboard_metrics.csv this run).")


# ---------------------------------------------------------------------------
# last-run-summary.md
# ---------------------------------------------------------------------------

summary_lines = []
summary_lines.append(f"# ValueLens dashboard refresh -- {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
summary_lines.append("")
summary_lines.append("## Sources")
for name, count in sources_present:
    summary_lines.append(f"- **{name}**: present, {count} rows")
for name, err in sources_missing:
    summary_lines.append(f"- **{name}**: MISSING ({err})")
summary_lines.append("")
summary_lines.append("## What was computed")
summary_lines.append(f"- USERS: {len(USERS)} rows")
summary_lines.append(f"- DEPTS: {len(DEPTS)} department buckets")
summary_lines.append(f"- SURFACES: {len(SURFACES)} rows")
summary_lines.append(f"- WK_LABELS/WK_ACTIVE: {len(WK_LABELS)} weeks")
summary_lines.append(f"- COHORTS: {len(COHORTS)} rows")
summary_lines.append(f"- AGENTS: {len(AGENTS)} rows")
summary_lines.append("")
summary_lines.append("## Log")
for line in log:
    summary_lines.append(f"- {line}")
summary_lines.append("")
summary_lines.append("## Known manual-refresh item (out of scope for this script)")
summary_lines.append(
    "- The on-page disclaimer's Claude Console spend figure ($3,137, its own date window) "
    "comes from Anthropic Console, not any M365 source this pipeline touches. It was left "
    "untouched in executive-dashboard.html. **It still needs a manual refresh** -- this "
    "script cannot compute or update it."
)

SUMMARY_MD.write_text("\n".join(summary_lines) + "\n", encoding="utf-8")
note(f"Wrote {SUMMARY_MD}")

note("Done.")
