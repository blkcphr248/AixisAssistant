// Agent 365 source. Reads the inventory CSV the ValueLens collector drops (XLSX -> CSV). No credentials involved.
// Column names are matched loosely because no real export has been seen yet (the file was missing on 2026-11-27).
import fs from "node:fs";
import path from "node:path";

const COLS = {
  name: ["agent name", "name", "displayname", "display name", "agent"],
  owner: ["owner", "owner name", "owner upn", "owners", "created by", "sponsor"],
  risk: ["risk tier", "risk level", "risk", "risk rating"],
  caPolicy: ["conditional access", "ca policy", "capolicy", "conditional access status"],
  mtdCost: ["mtd cost", "cost", "month to date cost", "monthly cost"],
  status: ["status", "state", "lifecycle"],
  platform: ["platform", "type", "source", "agent type"],
  id: ["agent id", "id", "objectid", "object id"],
};

export function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((x) => x !== "")) rows.push(row); row = []; }
    else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

export function mapRows(rows) {
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const idx = Object.fromEntries(Object.entries(COLS).map(([k, names]) => [k, names.map((n) => head.indexOf(n)).find((i) => i >= 0) ?? -1]));
  if (idx.name < 0) throw new Error("agent365 CSV has no recognizable agent name column. Headers: " + head.join(", ").slice(0, 200));
  const get = (r, k) => (idx[k] >= 0 ? (r[idx[k]] || "").trim() : "");
  const tier = (v) => ({ low: "Low", medium: "Medium", med: "Medium", high: "High", critical: "Critical" })[v.toLowerCase()] || (v ? v : "Medium");
  return rows.slice(1).filter((r) => get(r, "name")).map((r, i) => ({
    id: get(r, "id") || "a365-" + i, name: get(r, "name"), platform: get(r, "platform") || "Agent 365",
    owner: get(r, "owner") || "Unassigned", risk: tier(get(r, "risk")), caPolicy: get(r, "caPolicy") || "Not covered",
    mtdCost: Number(String(get(r, "mtdCost")).replace(/[^0-9.\-]/g, "")) || 0,
    status: /quarantin|block|disabled|suspend/i.test(get(r, "status")) ? "Quarantined" : "Active",
  }));
}

export async function fetchSection({ cfg, mock }) {
  if (mock) return { microsoftStack: { agent365: mapRows(parseCsv("Agent Name,Owner,Risk,Conditional Access,MTD Cost,Status\nMock Triage Agent,Mock Owner,Medium,Enforced,640,Active\nMock Unowned Agent,,High,Not covered,120,Active")) } };
  const file = path.resolve(cfg.__dir, cfg.agent365.csv);
  if (!fs.existsSync(file)) { const e = new Error("agent365_inventory.csv is missing. Run the valuelens-agent365-collector first."); e.code = "NOT_CONFIGURED"; throw e; }
  const ageDays = (Date.now() - fs.statSync(file).mtimeMs) / 864e5;
  if (ageDays > (cfg.agent365.staleDays || 7)) throw new Error(`agent365_inventory.csv is ${Math.floor(ageDays)} days old. Refresh the export.`);
  const agents = mapRows(parseCsv(fs.readFileSync(file, "utf8")));
  return agents.length ? { microsoftStack: { agent365: agents } } : null;
}
