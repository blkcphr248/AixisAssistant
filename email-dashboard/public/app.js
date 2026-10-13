const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
// Mid-saturation hues that read on both light and dark surfaces.
const PALETTE = ["#e8804a", "#d9a53a", "#4fb87a", "#5b8def", "#8e96a6", "#a98ad8", "#3aae9f", "#e0607c", "#c27bd4", "#86b04a"];
// Score levels ramp from neutral to amber to coral.
function scoreColor(i, n) {
  const t = n <= 1 ? 1 : i / (n - 1);
  if (t < 0.34) return "var(--dim)";
  if (t < 0.6) return "#d9a53a";
  if (t < 0.85) return "#e8804a";
  return "#e0607c";
}

let emails = [], settings = null, defaults = null, source = "", hasKey = true;
let results = {}, cursor = 0, state = { status: "idle" };
let draft = null, poll = null, filter = "", chip = null, selected = null;
const counts = {};

// Views: "board" (triage lanes) and "emails" both read the email data; "links" reads Outlook Notes links.
let mode = (() => { try { const m = localStorage.getItem("mode"); return ["board", "emails", "links"].includes(m) ? m : "board"; } catch { return "board"; } })();
const dataMode = () => (mode === "links" ? "links" : "emails");

async function api(path, opts) {
  const p = path + (path.includes("?") ? "&" : "?") + "mode=" + dataMode();
  const r = await fetch(p, opts && { ...opts, headers: { "content-type": "application/json" }, body: opts.body && JSON.stringify(opts.body) });
  return r.json();
}

async function load() {
  const [e, s] = await Promise.all([api("/api/emails"), api("/api/settings")]);
  emails = e.emails; source = e.source; hasKey = e.hasKey;
  settings = s.settings; defaults = s.defaults;
  counts[dataMode()] = emails.length;
  results = {}; cursor = 0; cardsSig = ""; headSig = ""; rowsSig = ""; chipsSig = ""; state = { status: "idle" };
  chip = null; selected = null; closeDetail();
  document.querySelectorAll(".nav-item[data-mode]").forEach((t) => t.classList.toggle("on", t.dataset.mode === mode));
  $("#title").textContent = mode === "links" ? "Links" : mode === "board" ? "Triage board" : "Emails";
  const onBoard = mode === "board";
  $("#cards").hidden = onBoard; $(".table-panel").hidden = onBoard; $("#board").hidden = !onBoard;
  if (onBoard && typeof loadBoard === "function") await loadBoard();
  $("#listTitle").textContent = mode === "links" ? "Saved links" : "Inbox";
  $("#search").placeholder = mode === "links" ? "Search link, site or note" : "Search subject or sender";
  $("#detailKicker").textContent = mode === "links" ? "Link" : "Email";
  render();
  tick();
}

async function init() {
  // Prime both nav counts once.
  const other = dataMode() === "emails" ? "links" : "emails";
  fetch(`/api/emails?mode=${other}`).then((r) => r.json()).then((j) => { counts[other] = j.emails.length; renderCounts(); }).catch(() => {});
  await load();
  poll = setInterval(tick, 500);
}

document.querySelectorAll(".nav-item[data-mode]").forEach((t) => (t.onclick = async () => {
  if (t.dataset.mode === mode) return;
  mode = t.dataset.mode;
  try { localStorage.setItem("mode", mode); } catch {}
  await load();
}));

async function tick() {
  const myMode = mode;
  const st = await api(`/api/state?since=${cursor}`);
  if (myMode !== mode) return;
  Object.assign(results, st.results);
  if (st.version < cursor) results = { ...st.results }; // a Clear resets the version counter
  cursor = st.version;
  state = st;
  renderHeader();
  renderView();
  if (selected && st.results[selected]) renderDetail();
}

// ---------- helpers ----------
function fmtTime(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return esc(iso);
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
function scoreLevel(q, a) {
  const n = q.levels.length;
  return { idx: Math.max(0, Math.min(n - 1, Math.round(a.score))), n };
}
const okResults = () => Object.values(results).filter((r) => r && r.answers);
const firstOf = (kind) => settings.questions.find((q) => q.kind === kind);
const shortLevel = (t, i) => `${i + 1} · ${String(t).split(/[.;,—(]/)[0].trim().slice(0, 24)}`;

function renderCounts() {
  for (const m of ["emails", "links"]) { const el = $(`#count-${m}`); if (el) el.textContent = counts[m] ?? ""; }
  const b = $("#count-board"); if (b) b.textContent = counts.emails ?? "";
}

// ---------- header ----------
function renderHeader() {
  renderCounts();
  const n = emails.length, nq = settings.questions.length;
  $("#sub").innerHTML = `${n} ${mode === "links" ? "links from Outlook Notes" : "emails" + (source === "emails.json" ? "" : " (sample)")} · <code>${esc(settings.model)}</code> · ${nq} question${nq === 1 ? "" : "s"} · ${settings.workers} workers`;
  const pill = $("#pill");
  pill.className = "pill " + state.status;
  let label = { idle: "Idle", running: "Running", done: "Done", stopped: "Stopped" }[state.status] || "Idle";
  if (state.startedAt && state.status !== "idle") {
    const end = state.status === "running" ? state.now : state.endedAt || state.now;
    const s = Math.max(0, Math.round((end - state.startedAt) / 1000));
    label += ` ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
  $("#pillText").textContent = label;
  const run = $("#btnRun"), running = state.status === "running";
  run.textContent = running ? "Stop" : "Run";
  run.className = running ? "btn danger" : "btn primary";
  $("#btnRescan").disabled = running;
  syncPullButton();
  const b = $("#banner"), msgs = [];
  if (b.classList.contains("ok")) return; // a success notice is showing; let it time out
  if (!hasKey) msgs.push("No TYPESAFE_API_KEY found. Set it as an environment variable or in email-dashboard/.env, then restart the server.");
  if (state.errors) msgs.push(`${state.errors} request error${state.errors > 1 ? "s" : ""}. Last: ${esc(state.lastError)}`);
  b.hidden = !msgs.length;
  b.innerHTML = msgs.join("<br>");
}

// ---------- bento cards ----------
let cardsSig = "";
function renderCards() {
  const done = state.done || 0, total = state.total || emails.length;
  const ok = okResults();
  const pct = total ? (done / total) * 100 : 0;
  const elapsed = state.startedAt ? ((state.status === "running" ? state.now : state.endedAt) - state.startedAt) / 1000 : 0;
  const cached = state.cached || 0, errors = state.errors || 0;
  const rate = elapsed > 0 ? (done - cached) / elapsed : 0;
  const eta = rate > 0 && state.status === "running" ? Math.ceil((total - done) / rate) : 0;
  const fresh = total - cached;
  const cs = [];
  for (const a of ok) for (const v of Object.values(a.answers)) if (typeof v.confidence === "number") cs.push(v.confidence);
  const avgConf = cs.length ? Math.round((cs.reduce((x, y) => x + y, 0) / cs.length) * 100) + "%" : "--";
  const k = (v) => (v >= 10000 ? (v / 1000).toFixed(0) + "k" : v >= 1000 ? (v / 1000).toFixed(1) + "k" : String(v));

  const html = [];
  html.push(`<div class="card w4"><h3>Progress</h3>
    <div class="big">${done}<small> / ${total}</small></div>
    <div class="bar"><i style="width:${pct}%"></i></div>
    <div class="stats four">
      <div class="stat"><label>Rate</label><b>${rate.toFixed(1)}<small class="muted">/s</small></b></div>
      <div class="stat"><label>${state.status === "running" ? "ETA" : "Remaining"}</label><b>${state.status === "running" ? `0:${String(eta).padStart(2, "0")}` : total - done}</b></div>
      <div class="stat"><label>Cached</label><b>${cached}</b></div>
      <div class="stat"><label>Errors</label><b>${errors}</b></div>
    </div>
    <div class="stats four" style="margin-top:0;padding-top:14px;border-top:1px solid var(--line)">
      <div class="stat"><label>Confidence</label><b>${avgConf}</b></div>
      <div class="stat"><label>Latency</label><b>${state.avgLatency ? state.avgLatency + '<small class="muted">ms</small>' : "--"}</b></div>
      <div class="stat"><label>Tokens in</label><b>${k(state.tokensIn || 0)}</b></div>
      <div class="stat"><label>Tokens out</label><b>${k(state.tokensOut || 0)}</b></div>
    </div>
    <div class="foot-note">${cached ? `${cached} already scanned, skipped to save tokens${state.status !== "running" && fresh > 0 ? ` · ${fresh} new to scan` : ""}. ` : ""}Tokens count this run only.</div></div>`);

  // Choice cards get the wide tiles; noul/score fill the rest.
  for (const q of settings.questions) {
    const answers = ok.map((r) => r.answers[q.id]).filter(Boolean);
    const w = q.kind === "choice" ? "w5" : q.kind === "score" ? "w4" : "w3";
    html.push(`<div class="card ${w}"><h3><span class="tag ${q.kind}">${q.kind.toUpperCase()}</span>${esc(q.title)}</h3>${cardBody(q, answers)}</div>`);
  }

  const out = packRows(html).join("");
  if (out !== cardsSig) { $("#cards").innerHTML = out; cardsSig = out; }
}

// Bento packing: each row of the 12-column grid must sum to 12, so no ragged gaps.
// When the next card doesn't fit, the last card in the current row grows to fill it.
function packRows(cards) {
  const w = cards.map((c) => +(c.match(/class="card w(\d+)/)?.[1] || 4));
  let row = [], used = 0;
  const flush = () => {
    // Spread the leftover columns across the row, one at a time, so no single card balloons.
    for (let left = 12 - used, j = 0; left > 0; left--, j++) w[row[j % row.length]]++;
    row = []; used = 0;
  };
  w.forEach((x, i) => { if (used + x > 12) flush(); row.push(i); used += x; });
  if (row.length) flush();
  return cards.map((c, i) => c.replace(/class="card w\d+/, `class="card w${w[i]}`));
}

function cardBody(q, answers) {
  const n = answers.length;
  if (!n) return `<div class="empty">Nothing classified yet</div>`;
  if (q.kind === "choice") {
    const cnt = Object.fromEntries(q.options.map((o) => [o.key, 0]));
    for (const a of answers) if (a.choice in cnt) cnt[a.choice]++;
    const rows = q.options.map((o, i) => ({ k: o.key, c: cnt[o.key], col: PALETTE[i % PALETTE.length] }));
    const R = 58, C = 2 * Math.PI * R;
    let acc = 0;
    const arcs = rows.filter((r) => r.c).map((r) => {
      const len = (r.c / n) * C;
      const el = `<circle r="${R}" cx="70" cy="70" style="stroke:${r.col}" stroke-width="16" stroke-dasharray="${Math.max(0, len - 2)} ${C}" stroke-dashoffset="${-acc}" transform="rotate(-90 70 70)"/>`;
      acc += len;
      return el;
    }).join("");
    const on = (k) => chip && chip.q === q.id && chip.v === k;
    return `<div class="donut-row"><div class="donut"><svg viewBox="0 0 140 140"><circle r="${R}" cx="70" cy="70" style="stroke:var(--track)" stroke-width="16"/>${arcs}</svg>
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
  const L = q.levels.length;
  const buckets = Array(L).fill(0);
  let sum = 0;
  for (const a of answers) { buckets[scoreLevel(q, a).idx]++; sum += a.score + 1; }
  const max = Math.max(1, ...buckets);
  return `<div class="hist">${buckets.map((c, i) => `<div class="row"><span class="lbl" title="${esc(q.levels[i])}">${esc(shortLevel(q.levels[i], i))}</span><div class="track"><i style="width:${(c / max) * 100}%;background:${scoreColor(i, L)}"></i></div><span class="cnt">${c}</span></div>`).join("")}</div>
    <div class="foot-note">avg ${(sum / n).toFixed(1)} of ${L}</div>`;
}

$("#cards").addEventListener("click", (e) => {
  const b = e.target.closest("[data-chip-q]");
  if (!b) return;
  const next = { q: b.dataset.chipQ, v: b.dataset.chipV, kind: "choice" };
  chip = chip && chip.q === next.q && chip.v === next.v ? null : next;
  cardsSig = ""; renderCards(); renderRows();
});

// ---------- filter chips ----------
function chipDefs() {
  const defs = [{ id: "all", label: "All", test: () => true }];
  for (const q of settings.questions) {
    if (q.kind === "noul") defs.push({ id: `n:${q.id}`, label: q.title, test: (a) => a?.[q.id]?.noul > 0.5 });
    if (q.kind === "score") {
      const n = q.levels.length;
      defs.push({ id: `s:${q.id}`, label: `${q.title} ${n - 1}+`, test: (a) => a?.[q.id] && scoreLevel(q, a[q.id]).idx >= n - 2 });
    }
  }
  return defs;
}
let chipsSig = "";
function renderChips(defs, countFor) {
  const active = chip?.kind === "choice" ? null : chip?.id || "all";
  const extra = chip?.kind === "choice" ? `<button class="chip on" data-chip="clear">${esc(chip.v)} <b>×</b></button>` : "";
  const out = defs.map((d) => `<button class="chip ${active === d.id ? "on" : ""}" data-chip="${esc(d.id)}">${esc(d.label)} <b>${countFor(d)}</b></button>`).join("") + extra;
  if (out !== chipsSig) { $("#chips").innerHTML = out; chipsSig = out; }
}
$("#chips").addEventListener("click", (e) => {
  const b = e.target.closest("[data-chip]");
  if (!b) return;
  const id = b.dataset.chip;
  chip = id === "all" || id === "clear" ? null : { id, kind: "flag" };
  cardsSig = ""; renderCards(); renderRows();
});

// ---------- rows ----------
let headSig = "", rowsSig = "";
function cellFor(q, r) {
  if (!r) return `<span class="skel ${state.status === "running" ? "pulse" : ""}"></span>`;
  if (r.error) return `<span class="err">error</span>`;
  const a = r.answers?.[q.id];
  if (!a) return `<span class="skel"></span>`;
  if (q.kind === "noul") {
    const p = Math.round(a.noul * 100);
    return `<span class="mini"><span class="b"><i style="width:${p}%;background:${a.noul > 0.5 ? "var(--good)" : "var(--dim)"}"></i></span>${p}%</span>`;
  }
  if (q.kind === "choice") {
    const i = q.options.findIndex((o) => o.key === a.choice);
    const col = PALETTE[Math.max(0, i) % PALETTE.length];
    return `<span class="badge" style="color:${col};background:color-mix(in srgb,${col} 13%,transparent)"><i style="background:${col}"></i>${esc(a.choice)}</span>`;
  }
  const { idx, n } = scoreLevel(q, a);
  const col = scoreColor(idx, n);
  const ticks = Array.from({ length: n }, (_, j) => `<i class="${j <= idx ? "on" : ""}" style="${j <= idx ? `background:${col}` : ""}"></i>`).join("");
  return `<span class="ticks">${ticks}</span><span class="mini">${idx + 1}/${n}</span>`;
}

function rowFlags(r) {
  if (!r?.answers) return "";
  const sq = firstOf("score"), nq = firstOf("noul");
  if (sq && r.answers[sq.id] && scoreLevel(sq, r.answers[sq.id]).idx >= sq.levels.length - 2) return "hot";
  if (mode !== "links" && nq && r.answers[nq.id]?.noul > 0.5) return "warm";
  return "";
}

function renderRows() {
  const qs = settings.questions;
  const sig = JSON.stringify(qs.map((q) => q.id + q.title));
  if (sig !== headSig) {
    $("#table thead").innerHTML = `<tr><th>#</th><th>Received</th><th>${mode === "links" ? "Site" : "From"}</th><th>${mode === "links" ? "Link" : "Subject"}</th>${qs.map((q) => `<th>${esc(q.title)}</th>`).join("")}<th>Conf</th></tr>`;
    headSig = sig; rowsSig = "";
  }
  const f = filter.toLowerCase();
  const textMatch = (e) => !f || (e.subject + " " + e.from + " " + (e.url || "") + " " + e.preview).toLowerCase().includes(f);
  const defs = chipDefs();
  const base = emails.map((e, i) => ({ e, i })).filter(({ e }) => textMatch(e));
  renderChips(defs, (d) => (d.id === "all" ? base.length : base.filter(({ e }) => d.test(results[e.id]?.answers)).length));

  let list = base;
  if (chip?.kind === "choice") list = list.filter(({ e }) => results[e.id]?.answers?.[chip.q]?.choice === chip.v);
  else if (chip?.kind === "flag") { const d = defs.find((x) => x.id === chip.id); if (d) list = list.filter(({ e }) => d.test(results[e.id]?.answers)); }

  // Links: highest leverage first once scored.
  const rankQ = mode === "links" ? firstOf("score") : null;
  if (rankQ) {
    const s = (e) => results[e.id]?.answers?.[rankQ.id]?.score ?? -1;
    list = [...list].sort((a, b) => s(b.e) - s(a.e) || a.i - b.i);
  }
  $("#count").textContent = list.length === emails.length ? emails.length : `${list.length} of ${emails.length}`;

  const out = list.map(({ e, i }) => {
    const r = results[e.id];
    const subj = mode === "links"
      ? `<b><a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(r?.title || e.url)}</a></b><span>in note: ${esc(e.subject)}</span>`
      : `<b>${esc(e.subject)}</b><span>${e.folder && e.folder !== "Inbox" ? `<i class="folder-tag">${esc(e.folder)}</i>` : ""}${esc(e.preview)}</span>`;
    let conf = "";
    if (r?.answers) {
      const cs = Object.values(r.answers).map((a) => a.confidence).filter((c) => typeof c === "number");
      if (cs.length) conf = Math.round(Math.min(...cs) * 100) + "%";
    }
    const cls = [rowFlags(r), selected === e.id ? "sel" : ""].filter(Boolean).join(" ");
    return `<tr class="${cls}" data-id="${esc(e.id)}"><td class="idx">${i + 1}</td><td class="recv">${fmtTime(e.received)}</td><td class="from" title="${esc(e.from)}">${esc(e.from)}</td>
      <td class="subj">${subj}</td>${qs.map((q) => `<td>${cellFor(q, r)}</td>`).join("")}<td class="recv">${conf}</td></tr>`;
  }).join("") || `<tr><td colspan="${qs.length + 5}" class="empty" style="text-align:center;padding:40px">Nothing matches this filter.</td></tr>`;
  if (out !== rowsSig) { $("#table tbody").innerHTML = out; rowsSig = out; }
}

function renderView() { if (mode === "board") { if (typeof renderBoard === "function") renderBoard(); } else { renderCards(); renderRows(); } }
function render() { renderHeader(); renderView(); }

// ---------- detail panel ----------
$("#table tbody").addEventListener("click", (e) => {
  if (e.target.closest("a")) return; // let link clicks open the page
  const tr = e.target.closest("tr[data-id]");
  if (!tr) return;
  selected = selected === tr.dataset.id ? null : tr.dataset.id;
  selected ? renderDetail() : closeDetail();
  rowsSig = ""; renderRows();
});
function closeDetail() { $("#detail").hidden = true; }
$("#detailClose").onclick = () => { selected = null; closeDetail(); rowsSig = ""; renderView(); };
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!$("#pullDrawer").hidden) return closePull();
  if (!$("#drawer").hidden) return closeDrawer();
  if (selected) { selected = null; closeDetail(); rowsSig = ""; renderView(); }
});

function distRows(entries, topKey) {
  return `<div class="dist">${entries.map(([k, p]) => `<div class="row ${k === topKey ? "top" : ""}"><span title="${esc(k)}">${esc(k)}</span><div class="track"><i style="width:${Math.round(p * 100)}%"></i></div><span class="pc">${Math.round(p * 100)}%</span></div>`).join("")}</div>`;
}
// Page descriptions can carry HTML entities (e.g. &mdash;); decode to plain text before escaping.
const unent = (s) => { const t = document.createElement("textarea"); t.innerHTML = String(s ?? ""); return t.value; };
function renderDetail() {
  const e = emails.find((x) => x.id === selected);
  if (!e) return closeDetail();
  const r = results[e.id];
  const head = mode === "links"
    ? `<h3>${esc(r?.title || e.url)}</h3><div class="meta"><a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(e.url)}</a><br>Saved in note “${esc(e.subject)}” · ${fmtTime(e.received)}</div>
       ${r?.description ? `<div class="preview">${esc(unent(r.description))}</div>` : ""}<div class="preview">${esc(e.preview)}</div>`
    : `<h3>${esc(e.subject)}</h3><div class="meta">${esc(e.from)} · ${fmtTime(e.received)}${e.folder ? ` · ${esc(e.folder)}` : ""}</div><div class="preview">${esc(e.preview)}</div>`;
  let body = "";
  if (!r) body = `<div class="empty" style="padding:20px 0">Not scanned yet. Press Run.</div>`;
  else if (r.error) body = `<div class="err">${esc(r.error)}</div>`;
  else for (const q of settings.questions) {
    const a = r.answers[q.id];
    if (!a) continue;
    let val = "", dist = "";
    if (q.kind === "noul") {
      val = `${Math.round(a.noul * 100)}% yes`;
      dist = distRows([["Yes", a.noul], ["No", 1 - a.noul]], a.noul > 0.5 ? "Yes" : "No");
    } else if (q.kind === "choice") {
      val = esc(a.choice);
      dist = distRows(Object.entries(a.probabilities || {}).sort((x, y) => y[1] - x[1]), a.choice);
    } else {
      const { idx, n } = scoreLevel(q, a);
      val = `${(a.score + 1).toFixed(1)} of ${n}`;
      dist = distRows(q.levels.map((l, i) => [shortLevel(l, i), a.probabilities?.[i] ?? a.probabilities?.[String(i)] ?? 0]), shortLevel(q.levels[idx], idx));
    }
    const conf = typeof a.confidence === "number" ? ` · ${Math.round(a.confidence * 100)}% conf` : "";
    body += `<div class="ans"><div class="ans-head"><span><span class="tag ${q.kind}">${q.kind.toUpperCase()}</span>${esc(q.title)}</span><b>${val}<span class="muted" style="font-size:11.5px">${conf}</span></b></div>${dist}</div>`;
  }
  $("#detailBody").innerHTML = head + body;
  if (mode === "board" && typeof boardDetailExtras === "function") boardDetailExtras(e);
  $("#detail").hidden = false;
}

// ---------- actions ----------
function showError(msg) { const b = $("#banner"); b.hidden = false; b.textContent = msg; }
$("#btnRun").onclick = async () => {
  if (state.status === "running") { await api("/api/stop", { method: "POST", body: {} }); return; }
  const r = await api("/api/run", { method: "POST", body: {} });
  if (!r.ok) return showError(r.error);
  results = {}; cursor = 0; cardsSig = ""; rowsSig = ""; tick();
};
$("#btnRescan").onclick = async () => {
  if (state.status === "running") return;
  if (!confirm("Rescan everything? This re-sends every item to Jev and spends tokens.")) return;
  const r = await api("/api/run?force=1", { method: "POST", body: {} });
  if (!r.ok) return showError(r.error);
  results = {}; cursor = 0; cardsSig = ""; rowsSig = ""; tick();
};
$("#btnClear").onclick = async () => {
  const r = await api("/api/clear", { method: "POST", body: {} });
  if (r.ok) { results = {}; cursor = 0; cardsSig = ""; rowsSig = ""; tick(); }
};
$("#search").oninput = (e) => { filter = e.target.value; renderRows(); };

// ---------- pull from Outlook ----------
let pullFolders = [], pullSel = new Set(), pullDays = 30;
function syncPullButton() {
  $("#btnPull").hidden = mode === "links";
  const n = Math.max(1, Math.min(20000, Math.round(+$("#pullCount").value || 0)));
  $("#pullGo").textContent = pullDays ? `Pull last ${pullDays} days` : `Pull newest ${n.toLocaleString()}`;
  $("#pullGo").disabled = !pullSel.size;
  document.querySelectorAll("#pullDays .chip").forEach((c) => c.classList.toggle("on", +c.dataset.days === pullDays));
  $("#pullCountLabel").textContent = pullDays ? "Max emails" : "How many";
  $("#pullHint").textContent = pullDays
    ? "Every email received in the window, newest first, up to the max. Already-scored emails are not sent to Jev again."
    : "Newest first, across all selected folders combined. Already-scored emails are not sent to Jev again.";
  // Run button: say how many unscored emails it would send.
  const run = $("#btnRun");
  if (state.status !== "running" && mode !== "links") {
    const fresh = Math.max(0, (state.total || 0) - (state.cached || 0) - (state.done > state.cached ? state.done - state.cached : 0));
    run.textContent = fresh ? `Run · ${fresh.toLocaleString()} new` : "Run";
    run.title = fresh ? `Score ${fresh.toLocaleString()} emails that haven't been scored before` : "Everything loaded is already scored";
  }
}
function renderPullFolders() {
  if (!pullFolders.length) { $("#pullFolders").innerHTML = `<div class="empty">No mail folders found.</div>`; return; }
  const byStore = new Map();
  for (const f of pullFolders) { if (!byStore.has(f.store)) byStore.set(f.store, []); byStore.get(f.store).push(f); }
  $("#pullFolders").innerHTML = [...byStore].map(([store, list]) => `<div><div class="store-name">${esc(store)}</div>${list.map((f) => `
    <label class="folder ${f.count ? "" : "empty-f"}" style="padding-left:${10 + f.depth * 18}px">
      <input type="checkbox" data-fid="${esc(f.id)}" ${pullSel.has(f.id) ? "checked" : ""}>
      <span class="fname">${esc(f.name)}</span><span class="fcount">${f.count.toLocaleString()}${f.unread ? ` · ${f.unread} unread` : ""}</span>
    </label>`).join("")}</div>`).join("");
}
async function loadPullFolders(refresh) {
  $("#pullRefresh").disabled = true;
  $("#pullStatus").textContent = refresh || !pullFolders.length ? "Reading folders from Outlook…" : "";
  const r = await fetch(`/api/outlook/folders${refresh ? "?refresh=1" : ""}`).then((x) => x.json()).catch((e) => ({ ok: false, error: String(e) }));
  $("#pullRefresh").disabled = false;
  if (!r.ok) { $("#pullStatus").textContent = r.error; $("#pullFolders").innerHTML = `<div class="err">${esc(r.error)}</div>`; return; }
  pullFolders = r.folders;
  // Drop selections for folders that no longer exist.
  pullSel = new Set([...pullSel].filter((id) => pullFolders.some((f) => f.id === id)));
  $("#pullStatus").textContent = r.fetchedAt ? `Folder list from ${new Date(r.fetchedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : "";
  renderPullFolders(); syncPullButton();
}
async function openPull() {
  $("#pullDrawer").hidden = false;
  const sel = await fetch("/api/outlook/selection").then((x) => x.json()).catch(() => ({}));
  if (typeof sel.days === "number") pullDays = sel.days;
  if (sel.count) $("#pullCount").value = sel.count;
  if (Array.isArray(sel.folderIds) && !pullSel.size) pullSel = new Set(sel.folderIds);
  syncPullButton();
  await loadPullFolders(false);
  // First time: default to the main Inbox.
  if (!pullSel.size) { const inbox = pullFolders.find((f) => f.name === "Inbox" && f.depth === 0); if (inbox) pullSel.add(inbox.id); renderPullFolders(); syncPullButton(); }
}
function closePull() { $("#pullDrawer").hidden = true; }
$("#btnPull").onclick = openPull;
$("#pullScrim").onclick = closePull; $("#pullCloseX").onclick = closePull; $("#pullCancel").onclick = closePull;
$("#pullRefresh").onclick = () => loadPullFolders(true);
$("#pullCount").addEventListener("input", syncPullButton);
$("#pullDays").addEventListener("click", (e) => {
  const c = e.target.closest("[data-days]");
  if (!c) return;
  const before = pullDays;
  pullDays = +c.dataset.days;
  // Swap sensible defaults when switching between a date window and newest-N.
  if (!before !== !pullDays) $("#pullCount").value = pullDays ? 5000 : 100;
  syncPullButton();
});
$("#pullFolders").addEventListener("change", (e) => {
  const cb = e.target.closest("input[data-fid]");
  if (!cb) return;
  cb.checked ? pullSel.add(cb.dataset.fid) : pullSel.delete(cb.dataset.fid);
  syncPullButton();
});
$("#pullGo").onclick = async () => {
  const count = Math.max(1, Math.min(20000, Math.round(+$("#pullCount").value || 100)));
  const go = $("#pullGo");
  go.disabled = true; go.textContent = "Pulling…";
  $("#pullStatus").textContent = "Reading emails from Outlook…";
  const r = await fetch("/api/outlook/pull", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ folderIds: [...pullSel], count, days: pullDays }) })
    .then((x) => x.json()).catch((e) => ({ ok: false, error: String(e) }));
  syncPullButton();
  if (!r.ok) { $("#pullStatus").textContent = r.error; return; }
  closePull();
  await load();
  const cached = state.cached || 0;
  const range = r.days ? ` from the last ${r.days} days` : "";
  const cap = r.capped ? ` Hit the ${count.toLocaleString()} max, so older emails in the window were left out.` : "";
  showNotice(`Pulled ${r.pulled.toLocaleString()} emails${range}. ${cached.toLocaleString()} already scored, ${(r.pulled - cached).toLocaleString()} new. Press Run to score the new ones.${cap}`);
};
function showNotice(msg) {
  const b = $("#banner");
  b.hidden = false; b.classList.add("ok"); b.textContent = msg;
  clearTimeout(showNotice.t); showNotice.t = setTimeout(() => { b.classList.remove("ok"); renderHeader(); }, 9000);
}

// ---------- theme ----------
function currentTheme() {
  return document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
}
function syncThemeLabel() { $("#themeLabel").textContent = currentTheme() === "dark" ? "Light mode" : "Dark mode"; }
$("#btnTheme").onclick = () => {
  const next = currentTheme() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch {}
  syncThemeLabel();
};
syncThemeLabel();

// ---------- settings drawer ----------
const clone = (o) => JSON.parse(JSON.stringify(o));
function openDrawer() { draft = clone(settings); renderDrawer(); $("#drawer").hidden = false; setDirty(false); }
function closeDrawer() { $("#drawer").hidden = true; }
function setDirty(d) { $("#dirty").textContent = d ? "Unsaved changes." : ""; }
$("#btnSettings").onclick = openDrawer;
$("#scrim").onclick = closeDrawer; $("#btnClose").onclick = closeDrawer; $("#btnCloseX").onclick = closeDrawer;
$("#btnSave").onclick = async () => {
  const r = await api("/api/settings", { method: "PUT", body: draft });
  settings = r.settings; cardsSig = ""; headSig = ""; rowsSig = ""; chipsSig = ""; chip = null; setDirty(false);
  results = {}; cursor = 0; render(); tick();
};
$("#btnReset").onclick = () => { draft = clone(defaults); renderDrawer(); setDirty(true); };

const uid = () => "q" + Math.random().toString(36).slice(2, 7);
const TEMPLATES = {
  choice: () => ({ id: uid(), kind: "choice", title: "New choice", prompt: "Which best describes `email`?", options: [{ key: "Option A", desc: "" }, { key: "Option B", desc: "" }] }),
  score: () => ({ id: uid(), kind: "score", title: "New score", prompt: "How important is `email` to the recipient?", levels: ["Ignore.", "Low importance.", "Medium importance.", "High importance.", "Critical."] }),
  noul: () => ({ id: uid(), kind: "noul", title: "New yes/no", prompt: "Does `email` mention a specific dollar amount, payment, or deadline?", yes: "", no: "" }),
};

function renderDrawer() {
  const d = draft;
  const qhtml = d.questions.map((q, i) => {
    let body = `<label class="f">Question for the model</label><textarea data-q="${i}" data-f="prompt">${esc(q.prompt)}</textarea>`;
    if (q.kind === "choice") {
      body += `<label class="f">Options (name + what it means)</label>` + q.options.map((o, j) =>
        `<div class="opt"><input data-q="${i}" data-o="${j}" data-f="key" value="${esc(o.key)}"><textarea data-q="${i}" data-o="${j}" data-f="desc">${esc(o.desc)}</textarea><button class="icon" data-act="delopt" data-q="${i}" data-o="${j}" aria-label="Remove option">×</button></div>`).join("") +
        `<button class="small-btn" data-act="addopt" data-q="${i}">+ option</button>`;
    } else if (q.kind === "score") {
      body += `<label class="f">Levels, low to high (2–10)</label>` + q.levels.map((l, j) =>
        `<div class="lvl"><b>${j + 1}</b><textarea data-q="${i}" data-l="${j}">${esc(l)}</textarea><button class="icon" data-act="dellvl" data-q="${i}" data-l="${j}" aria-label="Remove level">×</button></div>`).join("") +
        `<button class="small-btn" data-act="addlvl" data-q="${i}">+ level</button>`;
    } else {
      body += `<div class="two"><div><label class="f">Yes means (optional)</label><textarea data-q="${i}" data-f="yes">${esc(q.yes || "")}</textarea></div><div><label class="f">No means (optional)</label><textarea data-q="${i}" data-f="no">${esc(q.no || "")}</textarea></div></div><div class="hint">Answer is a probability of yes. Above 50% counts as yes.</div>`;
    }
    return `<div class="qcard ${q.kind}"><div class="qhead"><span class="tag ${q.kind}">${q.kind.toUpperCase()}</span><input data-q="${i}" data-f="title" value="${esc(q.title)}">
      <button class="icon" data-act="up" data-q="${i}" aria-label="Move up">↑</button><button class="icon" data-act="down" data-q="${i}" aria-label="Move down">↓</button><button class="icon" data-act="del" data-q="${i}" aria-label="Delete question">×</button></div>${body}</div>`;
  }).join("") || `<div class="muted">No questions. Add one above.</div>`;

  $("#drawerBody").innerHTML = `
    <div class="sec">Questions</div>
    <div class="kinds"><span class="tag choice">CHOICE</span><span>Picks one option from a list you define. Good for categories and routing.</span>
      <span class="tag score">SCORE</span><span>Places the item on an ordered scale. Good for urgency, importance, quality.</span>
      <span class="tag noul">NOUL</span><span>A yes/no question. The answer is the probability of yes.</span></div>
    <div class="add"><button class="c" data-add="choice">+ Choice</button><button class="s" data-add="score">+ Score</button><button class="n" data-add="noul">+ Noul</button><button class="clear" data-act="clearq">Clear all questions</button></div>
    ${qhtml}
    <div class="sec">Engine</div>
    <div class="two"><div><label class="f">Model id</label><input data-s="model" value="${esc(d.model)}"></div><div><label class="f">Workers</label><input type="number" min="1" max="50" data-s="workers" value="${d.workers}"><div class="hint">Parallel requests.</div></div>
    <div><label class="f">Retry attempts</label><input type="number" min="0" max="10" data-s="retries" value="${d.retries}"></div><div><label class="f">Delay between items (ms)</label><input type="number" min="0" data-s="delayMs" value="${d.delayMs}"><div class="hint">Per worker. Add a pause to slow the animation.</div></div></div>
    <div class="sec">Profile</div>
    <label class="f">${mode === "links" ? "About the company" : "About you"}</label><textarea data-s="about" rows="4" placeholder="Role, company, priorities, who matters.">${esc(d.about)}</textarea><div class="hint">Sent with every item as <code>about_recipient</code>. Questions can reference it with backticks.</div>
    ${mode !== "links" ? `<label class="f">My addresses</label><input data-s="myAddresses" value="${esc(d.myAddresses || "")}" placeholder="you@company.com, you@other.com"><div class="hint">Comma-separated. Emails from these addresses land in Waiting on others on the board. Not sent to Jev.</div>
    <label class="f">Inbox guide</label><textarea data-s="inboxGuide" rows="3" placeholder="Which of your addresses or folders means what.">${esc(d.inboxGuide)}</textarea><div class="hint">Sent as <code>inbox_guide</code>.</div>` : ""}
    <div class="hint" style="margin-top:14px">Changing questions, model or profile invalidates cached results for this view; the next Run rescans everything.</div>`;
}

$("#drawerBody").addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.s) draft[t.dataset.s] = t.type === "number" ? Number(t.value) : t.value;
  else if (t.dataset.q !== undefined) {
    const q = draft.questions[+t.dataset.q];
    if (t.dataset.o !== undefined) q.options[+t.dataset.o][t.dataset.f] = t.value;
    else if (t.dataset.l !== undefined) q.levels[+t.dataset.l] = t.value;
    else q[t.dataset.f] = t.value;
  } else return;
  setDirty(true);
});
$("#drawerBody").addEventListener("click", (e) => {
  const t = e.target.closest("button"); if (!t) return;
  const qs = draft.questions, i = +t.dataset.q;
  if (t.dataset.add) qs.push(TEMPLATES[t.dataset.add]());
  else switch (t.dataset.act) {
    case "clearq": draft.questions = []; break;
    case "del": qs.splice(i, 1); break;
    case "up": if (i > 0) [qs[i - 1], qs[i]] = [qs[i], qs[i - 1]]; break;
    case "down": if (i < qs.length - 1) [qs[i + 1], qs[i]] = [qs[i], qs[i + 1]]; break;
    case "addopt": qs[i].options.push({ key: "New option", desc: "" }); break;
    case "delopt": if (qs[i].options.length > 2) qs[i].options.splice(+t.dataset.o, 1); break;
    case "addlvl": if (qs[i].levels.length < 10) qs[i].levels.push(""); break;
    case "dellvl": if (qs[i].levels.length > 2) qs[i].levels.splice(+t.dataset.l, 1); break;
    default: return;
  }
  renderDrawer(); setDirty(true);
});

init();
