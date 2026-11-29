// IT Command Center data server. Read-only. Binds 127.0.0.1 only, serves the dashboard and GET /api/dashboard.
//   node server.mjs          live sources
//   node server.mjs --mock   synthetic data for every source (no connectors, no Outlook, no Graph)
// Each source refreshes on its own timer. A request never waits on a source: it gets whatever is ready,
// plus _sources saying which sections are live. Sections without a live source are left out, so the
// dashboard keeps its simulated values for them.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as snow from "./lib/servicenow.mjs";
import * as outlook from "./lib/outlook.mjs";
import * as agent365 from "./lib/agent365.mjs";
import * as planner from "./lib/planner.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8000;
const MOCK = process.argv.includes("--mock");
const cfg = JSON.parse(fs.readFileSync(path.join(HERE, "config.json"), "utf8"));
cfg.__dir = HERE;

const SOURCES = [
  { id: "servicenow", label: "ServiceNow", ttl: 5 * 60e3, run: snow.fetchSection },
  { id: "outlook", label: "Outlook mail + calendar", ttl: 2 * 60e3, run: outlook.fetchSection },
  { id: "agent365", label: "Agent 365 inventory", ttl: 10 * 60e3, run: agent365.fetchSection },
  { id: "planner", label: "Microsoft Planner", ttl: 5 * 60e3, run: planner.fetchSection },
];
const state = Object.fromEntries(SOURCES.map((s) => [s.id, { status: "loading", data: null, at: 0, error: null, running: false }]));

async function refresh(s) {
  const st = state[s.id];
  if (st.running) return;
  st.running = true;
  try {
    st.data = await s.run({ cfg, mock: MOCK });
    st.status = st.data ? "live" : "empty";
    st.error = null;
  } catch (e) {
    st.error = String(e.message || e).slice(0, 300);
    st.status = e.code === "NOT_CONFIGURED" ? "not_configured" : "error";
  } finally {
    st.at = Date.now();
    st.running = false;
  }
}
function tick() { for (const s of SOURCES) if (Date.now() - state[s.id].at >= s.ttl) refresh(s); }
SOURCES.forEach((s, i) => setTimeout(() => refresh(s), i * 1500)); // staggered first load
setInterval(tick, 15e3).unref();

function merge(a, b) {
  for (const [k, v] of Object.entries(b)) {
    a[k] = v && typeof v === "object" && !Array.isArray(v) && a[k] && typeof a[k] === "object" && !Array.isArray(a[k]) ? merge(a[k], v) : v;
  }
  return a;
}
function payload() {
  const out = {};
  for (const s of SOURCES) if (state[s.id].status === "live" && state[s.id].data) merge(out, structuredClone(state[s.id].data));
  out.timestamp = new Date().toISOString();
  out._sources = SOURCES.map((s) => ({ id: s.id, label: s.label, status: state[s.id].status, updated: state[s.id].at ? new Date(state[s.id].at).toISOString() : null, error: state[s.id].error }));
  return out;
}

const okHost = (h) => new RegExp(`^(localhost|127\\.0\\.0\\.1)(:${PORT})?$`, "i").test(h || "");
http.createServer((req, res) => {
  const send = (code, body, type = "application/json") => { res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store" }); res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
  if (!okHost(req.headers.host)) return send(403, { error: "bad host" });
  if (req.method !== "GET") return send(405, { error: "read-only server" });
  tick();
  const url = req.url.split("?")[0];
  if (url === "/api/dashboard") return send(200, payload());
  if (url === "/api/health") return send(200, payload()._sources);
  if (url === "/" || url === "/index.html") {
    try { return send(200, fs.readFileSync(path.join(HERE, "..", "index.html")), "text/html; charset=utf-8"); }
    catch (e) { return send(500, { error: "dashboard file not found" }); }
  }
  send(404, { error: "not found" });
}).listen(PORT, "127.0.0.1", () => console.log(`IT Command Center on http://localhost:${PORT}${MOCK ? " (MOCK data)" : ""}`));
