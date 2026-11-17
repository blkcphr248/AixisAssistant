"use strict";
// File finder: parse the request in code, collect candidates from engines, drop denied paths,
// rank with code coverage plus Jev Score, return the top hits. Never reads file contents.
const path = require("node:path");
const cfg = require("../config");
const walk = require("./walk");
const win = require("./winsearch");
const { denyReason, norm } = require("./deny");
const { jevScores } = require("./rank");

const TYPE = {
  spreadsheet: ["xlsx", "xls", "xlsm", "csv"], sheet: ["xlsx", "xls", "xlsm", "csv"], excel: ["xlsx", "xls", "xlsm", "csv"], workbook: ["xlsx", "xls", "xlsm"],
  deck: ["pptx", "ppt"], slides: ["pptx", "ppt"], slide: ["pptx", "ppt"], presentation: ["pptx", "ppt"], powerpoint: ["pptx", "ppt"],
  doc: ["docx", "doc"], docs: ["docx", "doc"], document: ["docx", "doc"], word: ["docx", "doc"],
  pdf: ["pdf"], note: ["md", "txt"], notes: ["md", "txt"], markdown: ["md"], csv: ["csv"],
  script: ["ps1", "py", "js", "sh"], image: ["png", "jpg", "jpeg", "gif"], screenshot: ["png", "jpg"], picture: ["png", "jpg", "jpeg"], photo: ["jpg", "jpeg", "png"]
};
const STOP = new Set(("a an the and or of to in on at for from with by about into over up out my me i we you it its is are was were be been am do does did can could would should will please " +
  "find locate open pull show get fetch dig look looking where which what whats that this those these there here need want link send share forward email attach file files folder " +
  "last week yesterday today recent recently latest newest working worked have has had one thing stuff some any over").split(" "));

function parseRequest(request, { share = false } = {}) {
  let text = String(request || "");
  if (share) { const m = text.search(/\s(to|with|for)\s/i); if (m > 0) text = text.slice(0, m); }   // drop the recipient phrase
  const lower = text.toLowerCase();
  const exts = new Set(); const kws = [];
  for (const t of lower.replace(/[^a-z0-9\s_-]/g, " ").split(/[\s_-]+/)) {
    if (!t) continue;
    if (TYPE[t]) { TYPE[t].forEach((e) => exts.add(e)); continue; }
    if (STOP.has(t) || t.length < 2) continue;
    const k = t.length > 3 && t.endsWith("s") && !t.endsWith("ss") ? t.slice(0, -1) : t;
    if (!kws.includes(k)) kws.push(k);
  }
  let recencyDays = 0;
  if (/\b(today|yesterday)\b/.test(lower)) recencyDays = 3;
  else if (/\b(last|this) week\b/.test(lower)) recencyDays = 14;
  else if (/\b(last|this) month\b/.test(lower)) recencyDays = 45;
  else if (/\b(recent|recently|latest|newest)\b/.test(lower)) recencyDays = 30;
  return { keywords: kws.slice(0, 6), exts, recencyDays };
}

const extOf = (name) => (path.extname(name).slice(1) || "").toLowerCase();

// Coverage = share of keywords found in the file name or its folder path. Name hits weigh more.
function coverage(name, dir, kws) {
  const nl = name.toLowerCase(), dl = norm(dir);
  let nameHits = 0, any = 0;
  for (const k of kws) { if (nl.includes(k)) { nameHits++; any++; } else if (dl.includes(k)) any++; }
  return { nameHits, any, cov: kws.length ? any / kws.length : 0 };
}

const sourceOf = (p) => (/onedrive/i.test(p) ? "OneDrive" : "Disk");

async function search(request, { scope = null, share = false, roots = null, useWindowsSearch = true, now = Date.now() } = {}) {
  const t0 = Date.now();
  const q = parseRequest(request, { share });
  const out = { hits: [], hidden: 0, keywords: q.keywords, notes: [], jevUsed: false, ms: 0, counts: {} };
  if (!q.keywords.length) { out.notes.push("No searchable words in that request. Try a name or a topic."); return out; }
  if (scope === "sharepoint") out.notes.push("SharePoint search arrives in Phase 4. Showing local results.");

  const need = Math.ceil(q.keywords.length / 2);
  const matched = new Map();   // key -> candidate
  const add = (c) => {
    const key = norm(c.path);
    if (matched.has(key)) return;
    const dir = path.dirname(c.path), cv = coverage(c.name, dir, q.keywords);
    if (cv.any < need) return;
    matched.set(key, { ...c, ext: extOf(c.name), ...cv, typeMatch: q.exts.size && q.exts.has(extOf(c.name)) ? 1 : 0 });
  };

  // Engine 1: direct walk (vault, Projects). Vault scope limits it to the vault root.
  const index = await walk.ensure(roots || undefined);
  const vaultOnly = scope === "vault";
  for (const e of index) {
    if (vaultOnly && e.source !== "Vault") continue;
    const cv = coverage(e.name, e.dirl, q.keywords);
    if (cv.any >= need) add({ path: e.path, name: e.name, mtime: e.mtime, size: e.size, source: e.source });
  }
  out.counts.walk = matched.size;

  // Engine 2: Windows Search (Downloads, Documents, OneDrive, Pictures). Skipped for vault scope and in tests.
  if (useWindowsSearch && !vaultOnly) {
    try {
      const rows = await win.search(q.keywords);
      let n = 0;
      for (const r of rows) {
        if (/(node_modules|\.venv|site-packages|__pycache__)/i.test(r.path) || /[\\/]\.git[\\/]/.test(r.path)) continue;
        add({ path: r.path, name: r.name, mtime: r.mtime, size: r.size, source: sourceOf(r.path) }); n++;
      }
      out.counts.windows = n;
    } catch (e) { out.notes.push(`Windows Search unavailable (${String(e.message).slice(0, 60)}). Local folders only.`); }
  }

  // Deny list: applied to every candidate; only a count survives.
  const allowed = [];
  for (const c of matched.values()) { if (denyReason(c.path)) out.hidden++; else allowed.push(c); }
  if (!allowed.length) { out.ms = Date.now() - t0; if (!out.hidden) out.notes.push("Nothing matched those words."); return out; }

  // Collapse identical copies (same name and size, for example old-laptop backups) into one card.
  const PRI = { Vault: 0, Projects: 1, OneDrive: 2, Disk: 3 };
  const groups = new Map();
  for (const c of allowed) {
    const k = c.name.toLowerCase() + "|" + c.size;
    const g = groups.get(k);
    if (!g) { groups.set(k, c); continue; }
    const d = (PRI[c.source] ?? 9) - (PRI[g.source] ?? 9);
    const keep = (d !== 0 ? d < 0 : (c.mtime || 0) > (g.mtime || 0)) ? c : g;   // better source wins, then newer
    const other = keep === c ? g : c;
    keep.copies = (keep.copies || 0) + 1 + (other.copies || 0);
    groups.set(k, keep);
  }
  allowed.length = 0; allowed.push(...groups.values());

  // Code rank, then Jev scores the top N.
  const recent = (c) => (q.recencyDays && c.mtime && now - c.mtime <= q.recencyDays * 86400000 ? 1 : 0);
  const codeRank = (a, b) => b.cov - a.cov || b.nameHits - a.nameHits || b.typeMatch - a.typeMatch || (b.mtime || 0) - (a.mtime || 0);
  allowed.sort(codeRank);
  const top = allowed.slice(0, cfg.jevRankCandidates);
  const jev = await jevScores(request, top);
  out.jevUsed = jev.used;
  if (!jev.used && jev.error) out.notes.push(`Jev ranking unavailable (${jev.error}). Ranked by name match.`);
  for (const c of top) {
    const j = jev.scores.get(c.path);
    c.jev = j ?? null;
    c.score = j == null ? Math.min(1, c.cov * 0.7 + c.nameHits * 0.05 + c.typeMatch * 0.1 + recent(c) * 0.05)
                        : Math.min(1, j * 0.8 + c.cov * 0.15 + c.typeMatch * 0.05 + recent(c) * 0.05);
  }
  top.sort((a, b) => b.score - a.score || codeRank(a, b));
  out.hits = top.slice(0, cfg.maxHits);
  out.ms = Date.now() - t0;
  return out;
}

function warm() { walk.ensure().catch(() => {}); win.start().catch(() => {}); }

module.exports = { search, parseRequest, warm, stop: win.stop };
