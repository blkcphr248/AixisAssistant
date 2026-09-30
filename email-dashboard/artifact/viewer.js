// Read-only viewer for a Jev results snapshot. Data is embedded by build-artifact.mjs.
(() => {
const D = JSON.parse(document.getElementById("snapshot").textContent);
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const unent = (s) => { const t = document.createElement("textarea"); t.innerHTML = String(s ?? ""); return t.value; };
const PALETTE = ["#e8804a", "#d9a53a", "#4fb87a", "#5b8def", "#8e96a6", "#a98ad8", "#3aae9f", "#e0607c", "#c27bd4", "#86b04a"];
function scoreColor(i, n) {
  const t = n <= 1 ? 1 : i / (n - 1);
  return t < 0.34 ? "var(--dim)" : t < 0.6 ? "#d9a53a" : t < 0.85 ? "#e8804a" : "#e0607c";
}

let mode = (() => { try { return localStorage.getItem("mode") === "links" ? "links" : "emails"; } catch { return "emails"; } })();
let filter = "", chip = null, selected = null;
const V = () => D[mode];
const qs = () => V().questions;
const res = (id) => V().results[id];
const firstOf = (kind) => qs().find((q) => q.kind === kind);
const scoreLevel = (q, a) => ({ idx: Math.max(0, Math.min(q.levels.length - 1, Math.round(a.score))), n: q.levels.length });
const shortLevel = (t, i) => `${i + 1} · ${String(t).split(/[.;,—(]/)[0].trim().slice(0, 24)}`;
function fmtTime(iso) {
  const d = new Date(iso);
  return isNaN(d) ? esc(iso) : d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

// ---------- header ----------
function renderHeader() {
  const v = V();
  $("#title").textContent = mode === "links" ? "Links" : "Emails";
  $("#listTitle").textContent = mode === "links" ? "Saved links" : "Inbox";
  $("#search").placeholder = mode === "links" ? "Search link, site or note" : "Search subject or sender";
  $("#detailKicker").textContent = mode === "links" ? "Link" : "Email";
  $("#sub").innerHTML = `${v.items.length} ${mode === "links" ? "links from Outlook Notes" : "most recent inbox emails"} · <code>${esc(v.model)}</code> · ${v.questions.length} questions`;
  document.querySelectorAll(".nav-item[data-mode]").forEach((t) => t.classList.toggle("on", t.dataset.mode === mode));
  $("#count-emails").textContent = D.emails.items.length;
  $("#count-links").textContent = D.links.items.length;
}

// ---------- bento ----------
function packRows(cards) {
  const w = cards.map((c) => +(c.match(/class="card w(\d+)/)?.[1] || 4));
  let row = [], used = 0;
  const flush = () => { for (let left = 12 - used, j = 0; left > 0; left--, j++) w[row[j % row.length]]++; row = []; used = 0; };
  w.forEach((x, i) => { if (used + x > 12) flush(); row.push(i); used += x; });
  if (row.length) flush();
  return cards.map((c, i) => c.replace(/class="card w\d+/, `class="card w${w[i]}`));
}
function renderCards() {
  const v = V();
  const ok = Object.values(v.results).filter((r) => r?.answers);
  const cs = [];
  for (const r of ok) for (const a of Object.values(r.answers)) if (typeof a.confidence === "number") cs.push(a.confidence);
  const avg = cs.length ? Math.round((cs.reduce((x, y) => x + y, 0) / cs.length) * 100) + "%" : "--";
  const html = [`<div class="card w4"><h3>Snapshot</h3>
    <div class="big">${ok.length}<small> / ${v.items.length}</small></div>
    <div class="bar"><i style="width:${v.items.length ? (ok.length / v.items.length) * 100 : 0}%"></i></div>
    <div class="stats four">
      <div class="stat"><label>Scored</label><b>${ok.length}</b></div>
      <div class="stat"><label>Confidence</label><b>${avg}</b></div>
      <div class="stat"><label>Questions</label><b>${v.questions.length}</b></div>
      <div class="stat"><label>Model</label><b style="font-size:13px">${esc(v.model)}</b></div>
    </div>
    <div class="foot-note">Scored ${esc(D.scoredOn)} by Jev (TypeSafe). Read-only: live scanning runs in the local dashboard.</div></div>`];
  for (const q of v.questions) {
    const answers = ok.map((r) => r.answers[q.id]).filter(Boolean);
    const w = q.kind === "choice" ? "w5" : q.kind === "score" ? "w4" : "w3";
    html.push(`<div class="card ${w}"><h3><span class="tag ${q.kind}">${q.kind.toUpperCase()}</span>${esc(q.title)}</h3>${cardBody(q, answers)}</div>`);
  }
  $("#cards").innerHTML = packRows(html).join("");
}
function cardBody(q, answers) {
  const n = answers.length;
  if (!n) return `<div class="empty">No results</div>`;
  if (q.kind === "choice") {
    const cnt = Object.fromEntries(q.options.map((o) => [o.key, 0]));
    for (const a of answers) if (a.choice in cnt) cnt[a.choice]++;
    const rows = q.options.map((o, i) => ({ k: o.key, c: cnt[o.key], col: PALETTE[i % PALETTE.length] }));
    const R = 58, C = 2 * Math.PI * R;
    let acc = 0;
    const arcs = rows.filter((r) => r.c).map((r) => {
      const len = (r.c / n) * C;
      const el = `<circle r="${R}" cx="70" cy="70" fill="none" style="stroke:${r.col}" stroke-width="16" stroke-dasharray="${Math.max(0, len - 2)} ${C}" stroke-dashoffset="${-acc}" transform="rotate(-90 70 70)"/>`;
      acc += len;
      return el;
    }).join("");
    const on = (k) => chip && chip.q === q.id && chip.v === k;
    return `<div class="donut-row"><div class="donut"><svg viewBox="0 0 140 140" role="img" aria-label="${esc(q.title)} breakdown"><circle r="${R}" cx="70" cy="70" fill="none" style="stroke:var(--track)" stroke-width="16"/>${arcs}</svg>
      <div class="mid"><b>${n}</b><span>classified</span></div></div>
      <div class="legend">${rows.map((r) => `<button class="${on(r.k) ? "on" : ""}" data-chip-q="${esc(q.id)}" data-chip-v="${esc(r.k)}" title="Filter the table to ${esc(r.k)}"><i class="sw" style="background:${r.col}"></i><span class="k">${esc(r.k)}</span><span class="n">${r.c}</span><span class="p">${Math.round((r.c / n) * 100)}%</span></button>`).join("")}</div></div>`;
  }
  if (q.kind === "noul") {
    const yes = answers.filter((a) => a.noul > 0.5).length;
    const avg = answers.reduce((s, a) => s + a.noul, 0) / n;
    return `<div class="noul-big">${yes}<small>yes · ${Math.round((yes / n) * 100)}%</small></div>
      <div class="bar"><i style="width:${(yes / n) * 100}%;background:var(--good)"></i></div>
      <div class="split"><span>yes ${yes}</span><span>no ${n - yes}</span><span>avg ${Math.round(avg * 100)}%</span></div>`;
  }
  const L = q.levels.length, buckets = Array(L).fill(0);
  let sum = 0;
  for (const a of answers) { buckets[scoreLevel(q, a).idx]++; sum += a.score + 1; }
  const max = Math.max(1, ...buckets);
  return `<div class="hist">${buckets.map((c, i) => `<div class="row"><span class="lbl" title="${esc(q.levels[i])}">${esc(shortLevel(q.levels[i], i))}</span><div class="track"><i style="width:${(c / max) * 100}%;background:${scoreColor(i, L)}"></i></div><span class="cnt">${c}</span></div>`).join("")}</div>
    <div class="foot-note">avg ${(sum / n).toFixed(1)} of ${L}</div>`;
}

// ---------- chips + table ----------
function chipDefs() {
  const defs = [{ id: "all", label: "All", test: () => true }];
  for (const q of qs()) {
    if (q.kind === "noul") defs.push({ id: `n:${q.id}`, label: q.title, test: (a) => a?.[q.id]?.noul > 0.5 });
    if (q.kind === "score") defs.push({ id: `s:${q.id}`, label: `${q.title} ${q.levels.length - 1}+`, test: (a) => a?.[q.id] && scoreLevel(q, a[q.id]).idx >= q.levels.length - 2 });
  }
  return defs;
}
function cellFor(q, r) {
  const a = r?.answers?.[q.id];
  if (!a) return `<span class="muted">–</span>`;
  if (q.kind === "noul") {
    const p = Math.round(a.noul * 100);
    return `<span class="mini"><span class="b"><i style="width:${p}%;background:${a.noul > 0.5 ? "var(--good)" : "var(--dim)"}"></i></span>${p}%</span>`;
  }
  if (q.kind === "choice") {
    const i = q.options.findIndex((o) => o.key === a.choice);
    const col = PALETTE[Math.max(0, i) % PALETTE.length];
    return `<span class="badge" style="color:${col};background:color-mix(in srgb,${col} 13%,transparent)"><i style="background:${col}"></i>${esc(a.choice)}</span>`;
  }
  const { idx, n } = scoreLevel(q, a), col = scoreColor(idx, n);
  return `<span class="ticks">${Array.from({ length: n }, (_, j) => `<i class="${j <= idx ? "on" : ""}" style="${j <= idx ? `background:${col}` : ""}"></i>`).join("")}</span><span class="mini">${idx + 1}/${n}</span>`;
}
function rowFlag(r) {
  if (!r?.answers) return "";
  const sq = firstOf("score"), nq = firstOf("noul");
  if (sq && r.answers[sq.id] && scoreLevel(sq, r.answers[sq.id]).idx >= sq.levels.length - 2) return "hot";
  if (mode === "emails" && nq && r.answers[nq.id]?.noul > 0.5) return "warm";
  return "";
}
function renderRows() {
  const v = V(), q = qs();
  $("#table thead").innerHTML = `<tr><th>#</th><th>Received</th><th>${mode === "links" ? "Site" : "From"}</th><th>${mode === "links" ? "Link" : "Subject"}</th>${q.map((x) => `<th>${esc(x.title)}</th>`).join("")}</tr>`;
  const f = filter.toLowerCase();
  const base = v.items.map((e, i) => ({ e, i })).filter(({ e }) => !f || `${e.subject} ${e.from} ${e.url || ""} ${e.preview}`.toLowerCase().includes(f));
  const defs = chipDefs();
  const active = chip?.kind === "flag" ? chip.id : chip ? null : "all";
  $("#chips").innerHTML = defs.map((d) => `<button class="chip ${active === d.id ? "on" : ""}" data-chip="${esc(d.id)}">${esc(d.label)} <b>${d.id === "all" ? base.length : base.filter(({ e }) => d.test(res(e.id)?.answers)).length}</b></button>`).join("")
    + (chip?.kind === "choice" ? `<button class="chip on" data-chip="all">${esc(chip.v)} <b>×</b></button>` : "");
  let list = base;
  if (chip?.kind === "choice") list = list.filter(({ e }) => res(e.id)?.answers?.[chip.q]?.choice === chip.v);
  else if (chip?.kind === "flag") { const d = defs.find((x) => x.id === chip.id); if (d) list = list.filter(({ e }) => d.test(res(e.id)?.answers)); }
  const rankQ = mode === "links" ? firstOf("score") : null;
  if (rankQ) { const s = (e) => res(e.id)?.answers?.[rankQ.id]?.score ?? -1; list = [...list].sort((a, b) => s(b.e) - s(a.e) || a.i - b.i); }
  $("#count").textContent = list.length === v.items.length ? v.items.length : `${list.length} of ${v.items.length}`;
  $("#table tbody").innerHTML = list.map(({ e, i }) => {
    const r = res(e.id);
    const subj = mode === "links"
      ? `<b><a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(unent(r?.title) || e.url)}</a></b><span>in note: ${esc(e.subject)}</span>`
      : `<b>${esc(e.subject)}</b><span>${esc(e.preview)}</span>`;
    const cls = [rowFlag(r), selected === e.id ? "sel" : ""].filter(Boolean).join(" ");
    return `<tr class="${cls}" data-id="${esc(e.id)}" tabindex="0"><td class="idx">${i + 1}</td><td class="recv">${fmtTime(e.received)}</td><td class="from" title="${esc(e.from)}">${esc(e.from)}</td><td class="subj">${subj}</td>${q.map((x) => `<td>${cellFor(x, r)}</td>`).join("")}</tr>`;
  }).join("") || `<tr><td colspan="${q.length + 4}" class="empty" style="text-align:center;padding:40px">Nothing matches this filter.</td></tr>`;
}

// ---------- detail ----------
function distRows(entries, topKey) {
  return `<div class="dist">${entries.map(([k, p]) => `<div class="row ${k === topKey ? "top" : ""}"><span title="${esc(k)}">${esc(k)}</span><div class="track"><i style="width:${Math.round(p * 100)}%"></i></div><span class="pc">${Math.round(p * 100)}%</span></div>`).join("")}</div>`;
}
function renderDetail() {
  const e = V().items.find((x) => x.id === selected);
  if (!e) { $("#detail").hidden = true; return; }
  const r = res(e.id);
  let html = mode === "links"
    ? `<h3>${esc(unent(r?.title) || e.url)}</h3><div class="meta"><a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(e.url)}</a><br>Saved in note “${esc(e.subject)}” · ${fmtTime(e.received)}</div>${r?.description ? `<div class="preview">${esc(unent(r.description))}</div>` : ""}<div class="preview">${esc(e.preview)}</div>`
    : `<h3>${esc(e.subject)}</h3><div class="meta">${esc(e.from)} · ${fmtTime(e.received)}</div><div class="preview">${esc(e.preview)}</div>`;
  if (!r?.answers) html += `<div class="empty" style="padding:20px 0">Not scored in this snapshot.</div>`;
  else for (const q of qs()) {
    const a = r.answers[q.id];
    if (!a) continue;
    let val, dist;
    if (q.kind === "noul") { val = `${Math.round(a.noul * 100)}% yes`; dist = distRows([["Yes", a.noul], ["No", 1 - a.noul]], a.noul > 0.5 ? "Yes" : "No"); }
    else if (q.kind === "choice") { val = esc(a.choice); dist = distRows(Object.entries(a.probabilities || {}).sort((x, y) => y[1] - x[1]), a.choice); }
    else {
      const { idx, n } = scoreLevel(q, a);
      val = `${(a.score + 1).toFixed(1)} of ${n}`;
      dist = distRows(q.levels.map((l, i) => [shortLevel(l, i), a.probabilities?.[i] ?? a.probabilities?.[String(i)] ?? 0]), shortLevel(q.levels[idx], idx));
    }
    const conf = typeof a.confidence === "number" ? ` · ${Math.round(a.confidence * 100)}% conf` : "";
    html += `<div class="ans"><div class="ans-head"><span><span class="tag ${q.kind}">${q.kind.toUpperCase()}</span>${esc(q.title)}</span><b>${val}<span class="muted" style="font-size:11.5px">${conf}</span></b></div>${dist}</div>`;
  }
  $("#detailBody").innerHTML = html;
  $("#detail").hidden = false;
}

// ---------- events ----------
function renderAll() { renderHeader(); renderCards(); renderRows(); if (selected) renderDetail(); else $("#detail").hidden = true; }
document.querySelectorAll(".nav-item[data-mode]").forEach((b) => (b.onclick = () => {
  if (b.dataset.mode === mode) return;
  mode = b.dataset.mode; chip = null; selected = null; filter = ""; $("#search").value = "";
  try { localStorage.setItem("mode", mode); } catch {}
  renderAll();
}));
$("#cards").addEventListener("click", (e) => {
  const b = e.target.closest("[data-chip-q]");
  if (!b) return;
  chip = chip && chip.q === b.dataset.chipQ && chip.v === b.dataset.chipV ? null : { kind: "choice", q: b.dataset.chipQ, v: b.dataset.chipV };
  renderCards(); renderRows();
});
$("#chips").addEventListener("click", (e) => {
  const b = e.target.closest("[data-chip]");
  if (!b) return;
  chip = b.dataset.chip === "all" ? null : { kind: "flag", id: b.dataset.chip };
  renderCards(); renderRows();
});
$("#search").addEventListener("input", (e) => { filter = e.target.value; renderRows(); });
function pick(tr) { selected = selected === tr.dataset.id ? null : tr.dataset.id; renderRows(); selected ? renderDetail() : ($("#detail").hidden = true); }
$("#table tbody").addEventListener("click", (e) => { if (e.target.closest("a")) return; const tr = e.target.closest("tr[data-id]"); if (tr) pick(tr); });
$("#table tbody").addEventListener("keydown", (e) => { if (e.key === "Enter") { const tr = e.target.closest("tr[data-id]"); if (tr) pick(tr); } });
$("#detailClose").onclick = () => { selected = null; $("#detail").hidden = true; renderRows(); };
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && selected) { selected = null; $("#detail").hidden = true; renderRows(); } });

renderAll();
})();
