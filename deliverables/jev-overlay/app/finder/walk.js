"use strict";
// Direct filesystem index for the vault and Projects folders (Windows Search excludes them).
// Names, paths, mtimes, sizes only. No file contents are read here.
const fs = require("node:fs");
const path = require("node:path");
const cfg = require("../config");
const { norm } = require("./deny");

let index = [], builtAt = 0, building = null;

async function walkDir(dir, rootSource, out, seen, skip, counter) {
  let ents;
  try { ents = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return; }
  const files = [];
  const dirs = [];
  for (const e of ents) {
    if (e.isDirectory()) { if (!skip.has(e.name.toLowerCase())) dirs.push(e.name); }
    else if (e.isFile()) files.push(e.name);
  }
  await Promise.all(files.map(async (name) => {
    if (counter.n >= cfg.walkMaxFiles) return;
    const full = path.join(dir, name), key = norm(full);
    if (seen.has(key)) return;
    seen.add(key);
    let st; try { st = await fs.promises.stat(full); } catch { return; }
    counter.n++;
    out.push({ path: full, name, nl: name.toLowerCase(), dirl: norm(dir), source: rootSource, mtime: st.mtimeMs, size: st.size });
  }));
  await Promise.all(dirs.map((d) => walkDir(path.join(dir, d), rootSource, out, seen, skip, counter)));
}

async function build(roots = cfg.roots) {
  const t0 = Date.now(), out = [], seen = new Set(), skip = new Set(cfg.walkSkipDirs.map((s) => s.toLowerCase())), counter = { n: 0 };
  for (const r of roots) await walkDir(r.path, r.source, out, seen, skip, counter);
  index = out; builtAt = Date.now();
  return { files: out.length, ms: Date.now() - t0 };
}

// Returns the current index at once. Rebuilds in the background when stale, or builds now when empty.
async function ensure(roots) {
  if (roots) { await build(roots); return index; }          // test override: always fresh
  if (!index.length) { building = building || build().finally(() => { building = null; }); await building; }
  else if (Date.now() - builtAt > cfg.walkRefreshMs && !building) building = build().finally(() => { building = null; });
  return index;
}

function reset() { index = []; builtAt = 0; building = null; }

module.exports = { ensure, build, reset, size: () => index.length };
