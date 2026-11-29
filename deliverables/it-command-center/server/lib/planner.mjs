// Planner source. Microsoft Graph, GET only, app-only token from environment variables (never stored in this repo).
// Needs an app registration with Tasks.Read.All (and User.Read.All to show assignee names) and the plan ids to watch.
//   GRAPH_TENANT_ID, GRAPH_CLIENT_ID, GRAPH_CLIENT_SECRET, PLANNER_PLAN_IDS=<id>,<id>
// Planner has no "blocked" status, so blocked = open task past its due date; days blocked = days overdue.
const need = ["GRAPH_TENANT_ID", "GRAPH_CLIENT_ID", "GRAPH_CLIENT_SECRET", "PLANNER_PLAN_IDS"];
let tok = { v: null, exp: 0 };

async function token() {
  if (tok.v && Date.now() < tok.exp) return tok.v;
  const body = new URLSearchParams({ client_id: process.env.GRAPH_CLIENT_ID, client_secret: process.env.GRAPH_CLIENT_SECRET, scope: "https://graph.microsoft.com/.default", grant_type: "client_credentials" });
  const r = await fetch(`https://login.microsoftonline.com/${process.env.GRAPH_TENANT_ID}/oauth2/v2.0/token`, { method: "POST", body });
  const j = await r.json();
  if (!r.ok) throw new Error("Graph token failed: " + (j.error_description || j.error || r.status).toString().split("\n")[0].slice(0, 160));
  tok = { v: j.access_token, exp: Date.now() + (j.expires_in - 120) * 1000 };
  return tok.v;
}
async function get(p) {
  const r = await fetch("https://graph.microsoft.com/v1.0" + p, { method: "GET", headers: { Authorization: "Bearer " + (await token()) } });
  if (!r.ok) throw new Error(`Graph ${r.status} on ${p.split("?")[0]}`);
  return r.json();
}

export async function fetchSection({ cfg, mock }) {
  if (mock) return compute([{ title: "Mock plan", tasks: [
    { id: "m1", title: "Mock: rollout wave 4", percentComplete: 40, dueDateTime: new Date(Date.now() - 4 * 864e5).toISOString(), assignees: ["Mock Engineer"] },
    { id: "m2", title: "Mock: baseline v3", percentComplete: 0, dueDateTime: new Date(Date.now() + 5 * 864e5).toISOString(), assignees: [] },
    { id: "m3", title: "Mock: done item", percentComplete: 100, dueDateTime: null, assignees: [] }] }], cfg, Date.now());
  const missing = need.filter((k) => !process.env[k]);
  if (missing.length) { const e = new Error("Not configured. Set: " + missing.join(", ")); e.code = "NOT_CONFIGURED"; throw e; }
  const names = new Map();
  const who = async (id) => { if (!names.has(id)) { try { names.set(id, (await get(`/users/${id}?$select=displayName`)).displayName); } catch { names.set(id, null); } } return names.get(id); };
  const plans = [];
  for (const id of process.env.PLANNER_PLAN_IDS.split(",").map((s) => s.trim()).filter(Boolean)) {
    const [plan, tasks] = await Promise.all([get(`/planner/plans/${id}?$select=title`), get(`/planner/plans/${id}/tasks?$select=id,title,percentComplete,dueDateTime,assignments`)]);
    const list = [];
    for (const t of tasks.value) list.push({ id: t.id, title: t.title, percentComplete: t.percentComplete, dueDateTime: t.dueDateTime, assignees: t.percentComplete < 100 && t.dueDateTime && new Date(t.dueDateTime) < new Date() ? (await Promise.all(Object.keys(t.assignments || {}).map(who))).filter(Boolean) : [] });
    plans.push({ title: plan.title, tasks: list });
  }
  return compute(plans, cfg, Date.now());
}

export function compute(plans, cfg, now) {
  const open = plans.flatMap((p) => p.tasks.map((t) => ({ ...t, plan: p.title }))).filter((t) => t.percentComplete < 100);
  const overdue = open.filter((t) => t.dueDateTime && Date.parse(t.dueDateTime) < now);
  const blocked = cfg.planner?.overdueIsBlocked === false ? [] : overdue;
  const onTrackPct = open.length ? Math.round(100 * (1 - blocked.length / open.length)) : 100;
  return { projectManagement: {
    platformSummary: [{ platform: "Planner", activeUnits: `${plans.length} plan${plans.length === 1 ? "" : "s"}`, blockedItems: blocked.length, onTrackPct }],
    blockers: blocked.sort((a, b) => Date.parse(a.dueDateTime) - Date.parse(b.dueDateTime)).slice(0, 12).map((t) => ({ id: "PL-" + String(t.id).slice(0, 6), platform: "Planner", title: t.title, owner: t.assignees.length ? t.assignees.join(", ") : "Unassigned", daysBlocked: Math.max(1, Math.floor((now - Date.parse(t.dueDateTime)) / 864e5)) })),
  } };
}
