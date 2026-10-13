// Triage board: email lanes built from Jev scores, re-sorted by hand. Local only; nothing is written to Outlook.
// Shares globals with app.js (emails, results, settings, selected, esc, fmtTime, scoreLevel, renderDetail...).
const LANES = [
  { id: "act", title: "Act now", hint: "Urgent and needs you" },
  { id: "reply", title: "Reply", hint: "Someone is waiting on an answer" },
  { id: "waiting", title: "Waiting on others", hint: "Ball is in their court" },
  { id: "later", title: "Read later", hint: "Newsletters, vendors, long reads" },
  { id: "fyi", title: "FYI / done", hint: "Notifications and info" },
];
const LANE_PAGE = 40;
let board = {}, boardSearch = "", hideDone = true, dragging = false, boardSig = "";
const laneShown = {};

async function loadBoard() {
  const r = await fetch("/api/board").then((x) => x.json()).catch(() => ({ cards: {} }));
  board = r.cards || {};
  boardSig = "";
}
async function saveCard(e, patch) {
  board[e.key] = { ...(board[e.key] || {}), ...patch };
  if (patch.lane === null) delete board[e.key].lane;
  boardSig = "";
  renderBoard();
  if (selected === e.id) renderDetail();
  const r = await fetch("/api/board", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: e.key, from: e.from, ...patch }) })
    .then((x) => x.json()).catch((err) => ({ ok: false, error: String(err) }));
  if (!r.ok) { const b = $("#banner"); b.hidden = false; b.textContent = `Couldn't save that change: ${r.error}`; return; }
  if (r.card) board[e.key] = r.card; else delete board[e.key];
}

// ---------- lane logic ----------
const q = (id, kind) => settings.questions.find((x) => x.id === id) || settings.questions.find((x) => x.kind === kind);
function isSelf(from) {
  const mine = String(settings.myAddresses || "").toLowerCase().split(/[,;\s]+/).filter(Boolean);
  return !!from && mine.includes(String(from).toLowerCase());
}
function urgency(a) {
  const uq = q("urgency", "score");
  if (!uq || !a?.[uq.id]) return null;
  return scoreLevel(uq, a[uq.id]);
}
function autoLane(e, r) {
  if (isSelf(e.from)) return { lane: "waiting", why: "You sent it" };
  const a = r?.answers;
  if (!a) return { lane: "fyi", why: "Not scored yet", unscored: true };
  const cq = q("category", "choice"), nq = q("needs_reply", "noul");
  const cat = cq && a[cq.id]?.choice;
  const reply = (nq && a[nq.id]?.noul) || 0;
  const u = urgency(a);
  const wantsAnswer = reply > 0.5 || cat === "Needs Response";
  if (u && u.idx === u.n - 1) return { lane: "act", why: "Top urgency" };
  if (u && u.idx >= u.n - 2 && wantsAnswer) return { lane: "act", why: "High urgency and needs a reply" };
  if (wantsAnswer) return { lane: "reply", why: `${Math.round(reply * 100)}% likely needs a reply` };
  if (cat === "Newsletter / Marketing" || cat === "Vendor / Sales") return { lane: "later", why: cat };
  return { lane: "fyi", why: cat || "Informational" };
}
// Senders you've moved to the same lane at least twice keep landing there.
function learnedRules() {
  const tally = {};
  for (const c of Object.values(board)) {
    if (!c.lane || !c.from) continue;
    (tally[c.from] ||= {})[c.lane] = (tally[c.from][c.lane] || 0) + 1;
  }
  const rules = {};
  for (const [from, lanes] of Object.entries(tally)) {
    const [lane, n] = Object.entries(lanes).sort((x, y) => y[1] - x[1])[0];
    const total = Object.values(lanes).reduce((s, x) => s + x, 0);
    if (n >= 2 && n / total > 0.5) rules[from] = { lane, n };
  }
  return rules;
}
function placeCard(e, rules) {
  const c = board[e.key];
  if (c?.lane) return { lane: c.lane, why: "Moved by you", manual: true };
  const auto = autoLane(e, results[e.id]);
  const rule = rules[String(e.from || "").toLowerCase()];
  if (rule && !auto.unscored) return { lane: rule.lane, why: `Learned: you moved ${rule.n} from this sender`, learned: true };
  return auto;
}

// ---------- render ----------
function cardHtml(e, p) {
  const r = results[e.id], c = board[e.key] || {};
  const a = r?.answers, u = urgency(a);
  const nq = q("needs_reply", "noul");
  const reply = nq && a?.[nq.id]?.noul;
  const ticks = u ? `<span class="bticks" title="Urgency ${u.idx + 1} of ${u.n}">${Array.from({ length: u.n }, (_, j) => `<i class="${j <= u.idx ? "on" : ""}" style="${j <= u.idx ? `background:${scoreColor(u.idx, u.n)}` : ""}"></i>`).join("")}</span>` : "";
  const tags = [
    reply > 0.5 ? `<span class="btag reply">Reply ${Math.round(reply * 100)}%</span>` : "",
    e.folder && e.folder !== "Inbox" ? `<span class="btag">${esc(e.folder)}</span>` : "",
    p.learned ? `<span class="btag learned" title="${esc(p.why)}">learned</span>` : "",
    p.unscored ? `<span class="btag">not scored</span>` : "",
    c.note ? `<span class="btag note" title="${esc(c.note)}">note</span>` : "",
  ].join("");
  return `<article class="bcard ${c.done ? "done" : ""} ${selected === e.id ? "sel" : ""}" draggable="true" tabindex="0" data-id="${esc(e.id)}" data-key="${esc(e.key)}" aria-label="${esc(e.subject)}">
    <div class="bc-top"><span class="bc-from" title="${esc(e.from)}">${esc(e.from)}</span><span class="bc-time">${fmtTime(e.received)}</span></div>
    <div class="bc-subj">${esc(e.subject || "(no subject)")}</div>
    <div class="bc-foot">${ticks}${tags}<button class="bc-done" data-done="${esc(e.key)}" aria-label="${c.done ? "Mark not done" : "Mark done"}" title="${c.done ? "Done" : "Mark done"}">${c.done ? "✓" : ""}</button></div>
  </article>`;
}

function renderBoard() {
  if (dragging || mode !== "board") return;
  const rules = learnedRules();
  const f = boardSearch.toLowerCase();
  const lanes = Object.fromEntries(LANES.map((l) => [l.id, []]));
  let doneCount = 0, unscored = 0;
  for (const e of emails) {
    if (f && !`${e.subject} ${e.from} ${e.preview}`.toLowerCase().includes(f)) continue;
    const c = board[e.key];
    if (c?.done) { doneCount++; if (hideDone) continue; }
    const p = placeCard(e, rules);
    if (p.unscored) unscored++;
    lanes[p.lane].push({ e, p, u: urgency(results[e.id]?.answers) });
  }
  const byUrgency = (x, y) => (y.u?.idx ?? -1) - (x.u?.idx ?? -1) || String(y.e.received).localeCompare(String(x.e.received));
  const byTime = (x, y) => String(y.e.received).localeCompare(String(x.e.received));
  const html = LANES.map((l) => {
    const list = lanes[l.id].sort(l.id === "act" || l.id === "reply" ? byUrgency : byTime);
    const shown = laneShown[l.id] || LANE_PAGE;
    const more = list.length - shown;
    return `<section class="lane" data-lane="${l.id}" aria-label="${esc(l.title)}">
      <header class="lane-head"><div><h3>${esc(l.title)}</h3><p>${esc(l.hint)}</p></div><span class="lane-count">${list.length}</span></header>
      <div class="lane-body">${list.slice(0, shown).map((x) => cardHtml(x.e, x.p)).join("") || `<div class="lane-empty">Drop emails here</div>`}
      ${more > 0 ? `<button class="lane-more" data-more="${l.id}">Show ${Math.min(more, LANE_PAGE)} more of ${more}</button>` : ""}</div>
    </section>`;
  }).join("");
  const nRules = Object.keys(rules).length;
  const bar = `<span>${doneCount} done${hideDone ? " (hidden)" : ""}</span>${unscored ? `<span>${unscored} not scored yet. Press Run.</span>` : ""}${nRules ? `<span>${nRules} sender rule${nRules > 1 ? "s" : ""} learned from your moves</span>` : ""}`;
  const sig = html + bar;
  if (sig === boardSig) return;
  boardSig = sig;
  $("#lanes").innerHTML = html;
  $("#boardStats").innerHTML = bar;
  $("#hideDone").checked = hideDone;
}

// ---------- detail extras ----------
function boardDetailExtras(e) {
  const c = board[e.key] || {};
  const p = placeCard(e, learnedRules());
  $("#detailBody").insertAdjacentHTML("afterbegin", `<div class="bdetail">
    <div class="eyebrow" style="margin-bottom:8px">Lane · ${esc(p.why)}</div>
    <div class="lane-pick" role="group" aria-label="Move to lane">${LANES.map((l) => `<button class="${p.lane === l.id ? "on" : ""}" data-pick="${l.id}">${esc(l.title)}</button>`).join("")}</div>
    <div class="bd-row">
      <label class="bd-done"><input type="checkbox" id="bdDone" ${c.done ? "checked" : ""}> Done</label>
      ${c.lane ? `<button class="linkbtn" id="bdReset">Back to automatic lane</button>` : ""}
    </div>
    <label class="f" for="bdNote">Note</label>
    <textarea id="bdNote" rows="3" placeholder="Context, next step, who you're waiting on…">${esc(c.note || "")}</textarea>
    <div class="hint" id="bdNoteState">Saved on this PC only.</div>
  </div>`);
  const find = () => emails.find((x) => x.id === selected);
  $("#detailBody").querySelectorAll("[data-pick]").forEach((b) => (b.onclick = () => { const x = find(); if (x) saveCard(x, { lane: b.dataset.pick }); }));
  $("#bdDone").onchange = (ev) => { const x = find(); if (x) saveCard(x, { done: ev.target.checked }); };
  if ($("#bdReset")) $("#bdReset").onclick = () => { const x = find(); if (x) saveCard(x, { lane: null }); };
  let t;
  $("#bdNote").oninput = (ev) => {
    clearTimeout(t);
    $("#bdNoteState").textContent = "Saving…";
    t = setTimeout(async () => {
      const x = find(); if (!x) return;
      board[x.key] = { ...(board[x.key] || {}), note: ev.target.value };
      boardSig = ""; renderBoard();
      await fetch("/api/board", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: x.key, from: x.from, note: ev.target.value }) });
      const s = $("#bdNoteState"); if (s) s.textContent = "Saved on this PC only.";
    }, 500);
  };
}

// ---------- events ----------
const lanesEl = $("#lanes");
const emailByKey = (k) => emails.find((x) => x.key === k);
lanesEl.addEventListener("click", (ev) => {
  const more = ev.target.closest("[data-more]");
  if (more) { laneShown[more.dataset.more] = (laneShown[more.dataset.more] || LANE_PAGE) + LANE_PAGE; boardSig = ""; renderBoard(); return; }
  const done = ev.target.closest("[data-done]");
  if (done) { const e = emailByKey(done.dataset.done); if (e) saveCard(e, { done: !(board[e.key]?.done) }); return; }
  const card = ev.target.closest(".bcard");
  if (!card) return;
  selected = selected === card.dataset.id ? null : card.dataset.id;
  boardSig = ""; renderBoard();
  selected ? renderDetail() : closeDetail();
});
lanesEl.addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" && ev.target.classList.contains("bcard")) ev.target.click();
});
lanesEl.addEventListener("dragstart", (ev) => {
  const card = ev.target.closest(".bcard");
  if (!card) return;
  dragging = true;
  ev.dataTransfer.setData("text/plain", card.dataset.key);
  ev.dataTransfer.effectAllowed = "move";
  card.classList.add("dragging");
});
lanesEl.addEventListener("dragend", () => { dragging = false; document.querySelectorAll(".lane.over").forEach((l) => l.classList.remove("over")); boardSig = ""; renderBoard(); });
lanesEl.addEventListener("dragover", (ev) => {
  const lane = ev.target.closest(".lane");
  if (!lane) return;
  ev.preventDefault();
  document.querySelectorAll(".lane.over").forEach((l) => l !== lane && l.classList.remove("over"));
  lane.classList.add("over");
});
lanesEl.addEventListener("drop", (ev) => {
  const lane = ev.target.closest(".lane");
  if (!lane) return;
  ev.preventDefault();
  dragging = false;
  lane.classList.remove("over");
  const e = emailByKey(ev.dataTransfer.getData("text/plain"));
  if (e) saveCard(e, { lane: lane.dataset.lane });
});
$("#boardSearch").addEventListener("input", (ev) => { boardSearch = ev.target.value; boardSig = ""; renderBoard(); });
$("#hideDone").addEventListener("change", (ev) => { hideDone = ev.target.checked; try { localStorage.setItem("hideDone", hideDone ? "1" : "0"); } catch {} boardSig = ""; renderBoard(); });
try { hideDone = localStorage.getItem("hideDone") !== "0"; } catch {}
