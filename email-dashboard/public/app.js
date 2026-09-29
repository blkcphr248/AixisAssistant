const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const PALETTE = ["#ff7a45", "#f3b52f", "#4fd06a", "#5b93f5", "#7a8396", "#a78bfa", "#2dd4bf", "#ff5a7a", "#e879f9", "#84cc16"];
const SCORE_COLORS = ["#4b5568", "#5b6478", "#f3b52f", "#ff8a3d", "#ff5a7a", "#ff2d55", "#d61c4e", "#b3123f", "#8a0d33", "#6b0a28"];

let emails = [], settings = null, defaults = null, source = "", hasKey = true;
let results = {}, cursor = 0, state = { status: "idle" };
let draft = null, poll = null, filter = "";

let mode = (() => { try { return localStorage.getItem("mode") === "links" ? "links" : "emails"; } catch { return "emails"; } })();

async function api(path, opts) {
  const p = path + (path.includes("?") ? "&" : "?") + "mode=" + mode;
  const r = await fetch(p, opts && { ...opts, headers: { "content-type": "application/json" }, body: opts.body && JSON.stringify(opts.body) });
  return r.json();
}

async function load() {
  const [e, s] = await Promise.all([api("/api/emails"), api("/api/settings")]);
  emails = e.emails; source = e.source; hasKey = e.hasKey;
  settings = s.settings; defaults = s.defaults;
  results = {}; cursor = 0; cardsSig = ""; headSig = ""; state = { status: "idle" };
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("on", t.dataset.mode === mode));
  $("#search").placeholder = mode === "links" ? "Search link, site or note" : "Search subject or sender";
  render();
  tick();
}

async function init() {
  await load();
  poll = setInterval(tick, 500);
}

document.querySelectorAll(".tab").forEach((t) => (t.onclick = async () => {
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
  // a Clear on the server resets the version counter
  if (st.version < cursor) { results = { ...st.results }; }
  cursor = st.version;
  state = st;
  renderHeader();
  renderCards();
  renderRows();
}

// ---------- helpers ----------
function fmtTime(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return esc(iso);
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
function scoreLevel(q, a) {
  const n = q.levels.length;
  const idx = Math.max(0, Math.min(n - 1, Math.round(a.score)));
  return { idx, n };
}
const okResults = () => Object.values(results).filter((r) => r && r.answers);

// ---------- header ----------
function renderHeader() {
  const n = emails.length, nq = settings.questions.length;
  $("#sub").innerHTML = `${n} ${mode === "links" ? "links found" : "emails loaded"} <span class="muted">(${esc(source)})</span> · model <code>${esc(settings.model)}</code> · ${nq} question${nq === 1 ? "" : "s"} · ${settings.workers} workers`;
  const pill = $("#pill");
  pill.className = "pill " + state.status;
  let label = { idle: "Idle", running: "Running", done: "Done", stopped: "Stopped" }[state.status] || "Idle";
  if (state.startedAt && state.status !== "idle") {
    const end = state.status === "running" ? state.now : state.endedAt || state.now;
    const s = Math.max(0, Math.round((end - state.startedAt) / 1000));
    label += ` ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
  $("#pillText").textContent = label;
  const run = $("#btnRun");
  if (state.status === "running") { run.textContent = "Stop"; run.className = "btn danger"; }
  else { run.textContent = "Run"; run.className = "btn primary"; }
  const b = $("#banner");
  const msgs = [];
  if (!hasKey) msgs.push("No TYPESAFE_API_KEY found. Set it as an environment variable or in email-dashboard/.env, then restart the server.");
  if (state.errors) msgs.push(`${state.errors} request error${state.errors > 1 ? "s" : ""}. Last: ${esc(state.lastError)}`);
  b.hidden = !msgs.length;
  b.innerHTML = msgs.join("<br>");
}

// ---------- cards ----------
let cardsSig = "";
function renderCards() {
  const done = state.done || 0, total = state.total || emails.length;
  const ok = okResults();
  const html = [];
  const pct = total ? (done / total) * 100 : 0;
  const elapsed = state.startedAt ? ((state.status === "running" ? state.now : state.endedAt) - state.startedAt) / 1000 : 0;
  const cached = state.cached || 0;
  const rate = elapsed > 0 ? (done - cached) / elapsed : 0;
  const eta = rate > 0 && state.status === "running" ? Math.ceil((total - done) / rate) : 0;
  html.push(`<div class="card"><h3>Progress</h3>
    <div class="big">${done}<small> / ${total}</small></div>
    <div class="bar"><i style="width:${pct}%"></i></div>
    <div class="stats">
      <div class="stat"><label>Rate</label><b>${rate.toFixed(1)}<small class="muted">/s</small></b></div>
      <div class="stat"><label>${state.status === "running" ? "ETA" : "Remaining"}</label><b>${state.status === "running" ? `0:${String(eta).padStart(2, "0")}` : total - done}</b></div>
      <div class="stat"><label>Cached</label><b>${cached}</b></div>
      <div class="stat"><label>Errors</label><b>${state.errors || 0}</b></div>
    </div>
    ${cached ? `<div class="foot-note">${cached} already scanned, skipped to save tokens. ${total - cached - (state.errors || 0) > 0 && state.status !== "running" ? `${total - done} new since last run.` : ""}</div>` : ""}</div>`);

  for (const q of settings.questions) {
    const answers = ok.map((r) => r.answers[q.id]).filter(Boolean);
    html.push(`<div class="card"><h3><span class="tag ${q.kind}">${q.kind.toUpperCase()}</span>${esc(q.title)}</h3>${cardBody(q, answers)}</div>`);
  }

  const avgConf = (() => {
    const cs = [];
    for (const a of ok) for (const v of Object.values(a.answers)) if (typeof v.confidence === "number") cs.push(v.confidence);
    return cs.length ? Math.round((cs.reduce((x, y) => x + y, 0) / cs.length) * 100) + "%" : "--";
  })();
  html.push(`<div class="card"><h3>Model</h3>
    <div class="stats" style="margin-top:0">
      <div class="stat"><label>Avg confidence</label><b>${avgConf}</b></div>
      <div class="stat"><label>Avg latency</label><b>${state.avgLatency ? state.avgLatency + '<small class="muted"> ms</small>' : "--"}</b></div>
      <div class="stat"><label>Tokens in</label><b>${(state.tokensIn || 0).toLocaleString()}</b></div>
      <div class="stat"><label>Tokens out</label><b>${(state.tokensOut || 0).toLocaleString()}</b></div>
    </div>
    <div class="foot-note">All questions for one email go in a single request.</div></div>`);
  const out = html.join("");
  if (out !== cardsSig) { $("#cards").innerHTML = out; cardsSig = out; }
}

function cardBody(q, answers) {
  const n = answers.length;
  if (q.kind === "choice") {
    if (!n) return `<div class="muted" style="margin:auto">Nothing classified yet</div>`;
    const counts = Object.fromEntries(q.options.map((o) => [o.key, 0]));
    for (const a of answers) if (a.choice in counts) counts[a.choice]++;
    const rows = q.options.map((o, i) => ({ k: o.key, c: counts[o.key], col: PALETTE[i % PALETTE.length] }));
    let acc = 0;
    const R = 62, C = 2 * Math.PI * R;
    const arcs = rows.filter((r) => r.c).map((r) => {
      const len = (r.c / n) * C;
      const el = `<circle r="${R}" cx="75" cy="75" fill="none" stroke="${r.col}" stroke-width="20" stroke-dasharray="${Math.max(0, len - 1.5)} ${C}" stroke-dashoffset="${-acc}" transform="rotate(-90 75 75)"/>`;
      acc += len;
      return el;
    }).join("");
    return `<div class="donut-row"><div class="donut"><svg viewBox="0 0 150 150" width="150" height="150"><circle r="${R}" cx="75" cy="75" fill="none" stroke="#151922" stroke-width="20"/>${arcs}</svg>
      <div class="mid"><b>${n}</b><span>classified</span></div></div>
      <div class="legend">${rows.map((r) => `<div class="row"><i class="sw" style="background:${r.col}"></i><span>${esc(r.k)}</span><span class="n">${r.c}</span><span class="p">${Math.round((r.c / n) * 100)}%</span></div>`).join("")}</div></div>`;
  }
  if (q.kind === "noul") {
    if (!n) return `<div class="muted" style="margin:auto">Nothing classified yet</div>`;
    const yes = answers.filter((a) => a.noul > 0.5).length;
    const avg = answers.reduce((s, a) => s + a.noul, 0) / n;
    return `<div class="noul-big">${yes}<small>yes · ${Math.round((yes / n) * 100)}% of classified</small></div>
      <div class="bar"><i style="width:${(yes / n) * 100}%;background:${"linear-gradient(90deg,#2a8f45,#4fd06a)"}"></i></div>
      <div class="split"><span>yes ${yes}</span><span>no ${n - yes}</span><span>avg ${Math.round(avg * 100)}%</span></div>`;
  }
  // score
  const L = q.levels.length;
  if (!n) return `<div class="muted" style="margin:auto">Nothing classified yet</div>`;
  const buckets = Array(L).fill(0);
  let sum = 0;
  for (const a of answers) { buckets[scoreLevel(q, a).idx]++; sum += a.score + 1; }
  const max = Math.max(1, ...buckets);
  return `<div class="hist">${buckets.map((c, i) => `<div class="row"><span>${esc(shortLevel(q.levels[i], i))}</span><div class="track"><i style="width:${(c / max) * 100}%;background:${SCORE_COLORS[i]}"></i></div><span class="cnt">${c}</span></div>`).join("")}</div>
    <div class="foot-note">avg ${(sum / n).toFixed(1)} of ${L}</div>`;
}
const shortLevel = (t, i) => `${i + 1} · ${String(t).split(/[.;,—-]/)[0].slice(0, 22)}`;

// ---------- rows ----------
let rowsBuilt = false, headSig = "";
function cellFor(q, r) {
  if (!r) return `<span class="skel ${state.status === "running" ? "pulse" : ""}"></span>`;
  if (r.error) return `<span class="err">error</span>`;
  const a = r.answers?.[q.id];
  if (!a) return `<span class="skel"></span>`;
  if (q.kind === "noul") {
    const p = Math.round(a.noul * 100);
    const col = a.noul > 0.5 ? "var(--green)" : "var(--red)";
    return `<span class="mini"><span class="b"><i style="width:${p}%;background:${col}"></i></span>${p}%</span>`;
  }
  if (q.kind === "choice") {
    const i = q.options.findIndex((o) => o.key === a.choice);
    const col = PALETTE[Math.max(0, i) % PALETTE.length];
    const dots = q.options.slice(0, 6).map((_, j) => `<i class="${j === i ? "on" : ""}" style="${j === i ? `background:${col}` : ""}"></i>`).join("");
    return `<span class="dots">${dots}</span><span style="color:${col}">${esc(a.choice)}</span>`;
  }
  const { idx, n } = scoreLevel(q, a);
  const ticks = Array.from({ length: n }, (_, j) => `<i class="${j === idx ? "on" : ""}"></i>`).join("");
  return `<span class="ticks">${ticks}</span><span class="mini">${idx + 1} of ${n}</span>`;
}

function renderRows() {
  const qs = settings.questions;
  const sig = JSON.stringify(qs.map((q) => q.id + q.title));
  if (sig !== headSig) {
    $("#table thead").innerHTML = `<tr><th>#</th><th>Received</th><th>From</th><th>Subject</th>${qs.map((q) => `<th>${esc(q.title)}</th>`).join("")}<th>Conf</th></tr>`;
    headSig = sig; rowsBuilt = false;
  }
  const f = filter.toLowerCase();
  const list = emails.map((e, i) => ({ e, i })).filter(({ e }) => !f || (e.subject + " " + e.from + " " + (e.url || "") + " " + e.preview).toLowerCase().includes(f));
  // links mode: rank by the first score question (highest leverage first) once results exist
  const rankQ = mode === "links" ? qs.find((q) => q.kind === "score") : null;
  if (rankQ) {
    const s = (e) => results[e.id]?.answers?.[rankQ.id]?.score ?? -1;
    list.sort((a, b) => s(b.e) - s(a.e) || a.i - b.i);
  }
  $("#count").textContent = f ? `${list.length} of ${emails.length}` : emails.length;
  $("#table tbody").innerHTML = list.map(({ e, i }) => {
    const r = results[e.id];
    const subj = mode === "links"
      ? `<b><a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(r?.title || e.url)}</a></b><span>${esc(e.from)} · in note: ${esc(e.subject)}</span>`
      : `<b>${esc(e.subject)}</b><span>${esc(e.preview)}</span>`;
    let conf = "";
    if (r?.answers) {
      const cs = Object.values(r.answers).map((a) => a.confidence).filter((c) => typeof c === "number");
      if (cs.length) conf = Math.round((Math.min(...cs)) * 100) + "%";
    }
    return `<tr><td class="idx">${i + 1}</td><td class="recv">${fmtTime(e.received)}</td><td class="from" title="${esc(e.from)}">${esc(e.from)}</td>
      <td class="subj">${subj}</td>
      ${qs.map((q) => `<td>${cellFor(q, r)}</td>`).join("")}<td class="recv">${conf}</td></tr>`;
  }).join("");
}

function render() { renderHeader(); renderCards(); renderRows(); }

// ---------- actions ----------
$("#btnRun").onclick = async () => {
  if (state.status === "running") { await api("/api/stop", { method: "POST", body: {} }); return; }
  const r = await api("/api/run", { method: "POST", body: {} });
  if (!r.ok) { const b = $("#banner"); b.hidden = false; b.textContent = r.error; return; }
  results = {}; cursor = 0; cardsSig = "";
  tick();
};
$("#btnRescan").onclick = async () => {
  if (state.status === "running") return;
  if (!confirm("Rescan everything? This re-sends every item to Jev and spends tokens.")) return;
  const r = await api("/api/run?force=1", { method: "POST", body: {} });
  if (!r.ok) { const b = $("#banner"); b.hidden = false; b.textContent = r.error; return; }
  results = {}; cursor = 0; cardsSig = ""; tick();
};
$("#btnClear").onclick = async () => {
  const r = await api("/api/clear", { method: "POST", body: {} });
  if (r.ok) { results = {}; cursor = 0; cardsSig = ""; tick(); }
};
$("#search").oninput = (e) => { filter = e.target.value; renderRows(); };

// ---------- settings drawer ----------
const clone = (o) => JSON.parse(JSON.stringify(o));
function openDrawer() { draft = clone(settings); renderDrawer(); $("#drawer").hidden = false; setDirty(false); }
function closeDrawer() { $("#drawer").hidden = true; }
function setDirty(d) { $("#dirty").textContent = d ? "Unsaved changes." : ""; }
$("#btnSettings").onclick = openDrawer;
$("#scrim").onclick = closeDrawer; $("#btnClose").onclick = closeDrawer; $("#btnCloseX").onclick = closeDrawer;
$("#btnSave").onclick = async () => {
  const r = await api("/api/settings", { method: "PUT", body: draft });
  settings = r.settings; cardsSig = ""; headSig = ""; setDirty(false); render();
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
        `<div class="opt"><input data-q="${i}" data-o="${j}" data-f="key" value="${esc(o.key)}"><textarea data-q="${i}" data-o="${j}" data-f="desc">${esc(o.desc)}</textarea><button class="icon" data-act="delopt" data-q="${i}" data-o="${j}">×</button></div>`).join("") +
        `<button class="small-btn" data-act="addopt" data-q="${i}">+ option</button>`;
    } else if (q.kind === "score") {
      body += `<label class="f">Levels, low to high (2–10)</label>` + q.levels.map((l, j) =>
        `<div class="lvl"><b>${j + 1}</b><textarea data-q="${i}" data-l="${j}">${esc(l)}</textarea><button class="icon" data-act="dellvl" data-q="${i}" data-l="${j}">×</button></div>`).join("") +
        `<button class="small-btn" data-act="addlvl" data-q="${i}">+ level</button>`;
    } else {
      body += `<div class="two"><div><label class="f">Yes means (optional)</label><textarea data-q="${i}" data-f="yes">${esc(q.yes || "")}</textarea></div><div><label class="f">No means (optional)</label><textarea data-q="${i}" data-f="no">${esc(q.no || "")}</textarea></div></div><div class="hint">Answer is a probability of yes. Above 50% counts as yes.</div>`;
    }
    return `<div class="qcard ${q.kind}"><div class="qhead"><span class="tag ${q.kind}">${q.kind.toUpperCase()}</span><input data-q="${i}" data-f="title" value="${esc(q.title)}">
      <button class="icon" data-act="up" data-q="${i}">↑</button><button class="icon" data-act="down" data-q="${i}">↓</button><button class="icon" data-act="del" data-q="${i}">×</button></div>${body}</div>`;
  }).join("") || `<div class="muted">No questions. Add one above.</div>`;

  $("#drawerBody").innerHTML = `
    <div class="sec">Questions</div>
    <div class="kinds"><span class="tag choice">CHOICE</span><span>Picks one option from a list you define. Good for categories and routing.</span>
      <span class="tag score">SCORE</span><span>Places the email on an ordered scale. Good for urgency, importance, quality.</span>
      <span class="tag noul">NOUL</span><span>A yes/no question. The answer is the probability of yes.</span></div>
    <div class="add"><button class="c" data-add="choice">+ Choice</button><button class="s" data-add="score">+ Score</button><button class="n" data-add="noul">+ Noul</button><button class="clear" data-act="clearq">Clear all questions</button></div>
    ${qhtml}
    <div class="sec">Engine</div>
    <div class="two"><div><label class="f">Model id</label><input data-s="model" value="${esc(d.model)}"></div><div><label class="f">Workers</label><input type="number" min="1" max="50" data-s="workers" value="${d.workers}"><div class="hint">Parallel requests.</div></div>
    <div><label class="f">Retry attempts</label><input type="number" min="0" max="10" data-s="retries" value="${d.retries}"></div><div><label class="f">Delay between emails (ms)</label><input type="number" min="0" data-s="delayMs" value="${d.delayMs}"><div class="hint">Per worker. Add a pause to slow the animation.</div></div></div>
    <div class="sec">Profile</div>
    <label class="f">About you</label><textarea data-s="about" rows="4" placeholder="Role, company, what your emails are typically about, who matters to you.">${esc(d.about)}</textarea><div class="hint">Sent with every email as <code>about_recipient</code>. Questions can reference it with backticks.</div>
    <label class="f">Inbox guide</label><textarea data-s="inboxGuide" rows="3" placeholder="Which of your addresses or folders means what.">${esc(d.inboxGuide)}</textarea><div class="hint">Sent as <code>inbox_guide</code>.</div>`;
}

$("#drawerBody").addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.s) { draft[t.dataset.s] = t.type === "number" ? Number(t.value) : t.value; }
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
