"use strict";
// Node side of the persistent Windows Search process. Falls back to "no results from this engine" on any failure.
const { spawn } = require("node:child_process");
const path = require("node:path");
const cfg = require("../config");

let child = null, ready = null, nextId = 1, buf = "";
const waiting = new Map();

function start() {
  if (child) return ready;
  ready = new Promise((resolve) => {
    try {
      child = spawn("powershell.exe", ["-NoProfile", "-NoLogo", "-ExecutionPolicy", "Bypass", "-File", path.join(__dirname, "winsearch.ps1")], { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    } catch { child = null; return resolve(false); }
    const to = setTimeout(() => resolve(false), 15000);
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (c) => {
      buf += c; let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        let m; try { m = JSON.parse(line); } catch { continue; }
        if (m.ready) { clearTimeout(to); resolve(true); continue; }
        const w = waiting.get(m.id);
        if (w) { waiting.delete(m.id); clearTimeout(w.timer); m.error ? w.reject(new Error(m.error)) : w.resolve(m.rows || []); }
      }
    });
    child.stderr.on("data", () => {});
    child.on("error", () => { child = null; resolve(false); });
    child.on("close", () => {
      child = null; ready = null;
      for (const [, w] of waiting) { clearTimeout(w.timer); w.reject(new Error("search process ended")); }
      waiting.clear();
    });
  });
  return ready;
}

async function query(sql) {
  if (!(await start())) throw new Error("Windows Search process did not start");
  return new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => { waiting.delete(id); reject(new Error("Windows Search timed out")); }, cfg.winSearchTimeoutMs);
    waiting.set(id, { resolve, reject, timer });
    child.stdin.write(JSON.stringify({ id, sql }) + "\n");
  });
}

// keywords are pre-sanitized to [a-z0-9]; still escape defensively. mode "and" | "or".
function buildSql(keywords, mode) {
  const esc = (s) => s.replace(/'/g, "''").replace(/[%\[\]_]/g, "");
  const cond = keywords.map((k) => `System.ItemName LIKE '%${esc(k)}%'`).join(mode === "or" ? " OR " : " AND ");
  return `SELECT TOP 150 System.ItemName, System.ItemPathDisplay, System.DateModified, System.Size FROM SystemIndex WHERE SCOPE='${cfg.winSearchScope}' AND System.ItemType <> 'Directory' AND (${cond}) ORDER BY System.DateModified DESC`;
}

async function search(allKeywords) {
  // Two-letter words ("ai", "q3") match too much in a substring query. They still count toward coverage in code.
  const keywords = allKeywords.filter((k) => k.length >= 3);
  if (!keywords.length) return [];
  let rows = await query(buildSql(keywords, "and"));
  if (rows.length < 5 && keywords.length > 1) rows = rows.concat(await query(buildSql(keywords, "or")));
  return rows.map(([name, p, iso, size]) => ({ name, path: p, mtime: iso ? Date.parse(iso) : 0, size: Number(size) || 0 }));
}

function stop() { try { child?.kill(); } catch {} child = null; ready = null; }

module.exports = { start, search, stop };
