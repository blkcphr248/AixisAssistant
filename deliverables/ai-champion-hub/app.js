/* AI Champion Hub: single-page app, hash routed, no dependencies. Data lives in data.js. */
(() => {
"use strict";

/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
// Motion: "on" or "off" set here in the hub wins; otherwise follow the OS setting
const osReduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const reduced = () => { const m = store.get("hub.motion", ""); return m === "off" ? true : m === "on" ? false : osReduced(); };
document.documentElement.dataset.motion = store.get("hub.motion", "") || "system";
const TYPE_LABEL = { Skill: "Skill", Connector: "Connector", App: "App", AI: "AI opportunity" };
const TYPES = ["Skill", "Connector", "App", "AI"];
const RISK_ORDER = ["High", "Medium-High", "Medium", "Low", "Not rated"];
const RISK_COLOR = { "High": "#d92d3a", "Medium-High": "#f07a2a", "Medium": "#eda91b", "Low": "#12a150", "Not rated": "#8d9ab3" };
const riskBucket = r => /^High/.test(r) ? "High" : /Med-High|Medium-High|Low-High/.test(r) ? "Medium-High" : /^Medium/.test(r) ? "Medium" : /^Low/.test(r) ? "Low" : "Not rated";

let overrides = store.get("hub.moves", {});
let checks = store.get("hub.checks", {});
const status = r => overrides[r.n] || r.s;
const byName = n => DATA.find(r => r.n === n);

/* ---------- data source: live SharePoint via the local proxy, else the bundled snapshot ---------- */
const SRC = { live: false, writes: false, proxy: false, snow: null };
const DATACLASS = ["Public", "Internal", "Confidential", "Restricted", "Not recorded"];
async function api(method, path, body) {
  const r = await fetch(path, { method, headers: { "Content-Type": "application/json", "X-Hub": "1" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error || "HTTP " + r.status) + (j.reason ? ": " + j.reason : ""));
  return j;
}
async function loadRemote() {
  try { const h = await fetch("/api/health"); if (h.ok) { const hj = await h.json(); SRC.proxy = true; SRC.snow = hj.snow; } } catch (e) { SRC.proxy = false; }
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
    const [u, f] = await Promise.all([fetch("/api/usecases", { signal: ctl.signal }), fetch("/api/followups", { signal: ctl.signal })]);
    clearTimeout(t);
    if (!u.ok) throw new Error("no list");
    const uj = await u.json();
    DATA.splice(0, DATA.length, ...uj.items);
    SRC.writes = !!uj.writes;
    if (f.ok) { const fj = await f.json(); FOLLOWUPS.splice(0, FOLLOWUPS.length, ...fj.items); }
    SRC.live = true;
  } catch (e) { SRC.live = false; SRC.writes = false; }
  DATA.forEach(r => { r.dc = r.dc || "Not recorded"; });
  paintSrc();
}
function paintSrc() {
  const el = $("#src"); if (!el) return;
  el.textContent = SRC.live ? (SRC.writes ? "Live · SharePoint · writes on" : "Live · SharePoint · read-only") : "Snapshot · not connected";
  el.className = "src " + (SRC.live ? "live" : "snap");
  el.title = SRC.live ? "Reading the Champion Use Cases and Champion Follow-ups lists on the AIProject site" : "Showing the bundled snapshot. Run the proxy and provision the lists to go live.";
}
const fuDone = f => (f.id ? f.st === "Done" : !!checks["fu:" + f.n]) || f.st === "Done";
const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const overdue = f => !fuDone(f) && f.due && new Date(f.due + "T00:00") < today0();

const CHAMPIONS = [
  { name: "Brent Ferguson", key: "Brent Ferguson", dept: "Aftermarket", bu: "GFX", date: "2026-09-22", ready: "support", hl: "About 70% less effort on content creation. Unsure how to prompt on big spreadsheets." },
  { name: "Darcy Joudrey", key: "Darcy Joudrey", dept: "Engineering", bu: "GFX", date: "2026-09-22", ready: "ready", hl: "Four-year-old quote found in seconds. Also the clearest failure story on engineering calculations." },
  { name: "Lenar Markous", key: "Lenar Markous", dept: "Quality", bu: "GFX", date: "2026-09-22", ready: "ready", hl: "Excel and defect charts today. Epicor scrap report is the big next target." },
  { name: "Brandon Schachowskoy", key: "Brandon Schachowskoy", dept: "HR", bu: "GFX", date: "2026-09-14", ready: "ready", hl: "Mature, repeatable job-evaluation workflow in Claude. Risk tier needs a Governance check." },
  { name: "Sean O'Connor", key: "Sean O'Connor", dept: "Process Engineering", bu: "GFX", date: "2026-09-11", ready: "ready", hl: "Most advanced seat. Process-maps first, then automates and validates against history." },
  { name: "Nate Shopbell", key: "Nate Shopbell", dept: "Engineering", bu: "GFX", date: null, ready: "ready", hl: "Week of engineering documentation down to about 20 minutes, with strong review habits." },
  { name: "Matt Walther", key: "Matt Walther", dept: "LINE-X", bu: "LINE-X", date: "2026-09-14", ready: "ready", hl: "Uses AI to pressure-test OKRs and plan his day. Waiting on usage reporting." },
  { name: "Dave Smith & Rodney VanDyke", key: "Dave Smith", dept: "Maintenance", bu: "GFX", date: "2026-09-21", ready: "blocked", hl: "Zero usage so far. A premium license gates a 10 to 14 hour/week target." },
  { name: "Ben Dollar", key: "Ben Dollar", dept: "Business Development", bu: "GFX", date: "2026-09-21", ready: "ready", hl: "Broadest user. Compares Copilot against Claude and wants standard prompts." },
  { name: "Thomas Drawbaugh", key: "Thomas Drawbaugh", dept: "IT", bu: "GFX", date: "2026-09-11", ready: "ready", hl: "Concepts Tableau dashboards in Claude before any build. One month in role." },
  { name: "Andrew Allison", key: "Andrew Allison", dept: "PMO", bu: "GFX", date: "2026-09-15", ready: "ready", hl: "AI as a knowledge-management and productivity layer for reports and meetings." },
  { name: "Sarah Goulet", key: "Sarah Goulet", dept: "PMO", bu: "GFX", date: "2026-09-15", ready: "ready", hl: "Copilot to gather, Claude to refine. Executive decks with better structure." },
  { name: "Silvestre Lopez", key: "Silvestre Lopez", dept: "Mexico", bu: "GFX", date: null, ready: "ready", hl: "Import-restriction research cut from days to minutes. Trust is about 50/50, so he reviews twice." },
  { name: "Theo Kyprianides", key: "Theo Kyprianides", dept: "Finance", bu: "GFX", date: "2026-09-24", ready: "support", hl: "1.5 days of budgeting down to 1 hour 45. Wants help on Claude Projects and the Board deck." },
  { name: "Dominic Martin & Sujeevan Pulenthiran", key: "Dominic Martin", dept: "Health & Safety", bu: "GFX", date: "2026-09-15", ready: "support", hl: "Seven hours per training cycle in admin. They check everything because errors are not an option." },
  { name: "Jason Chen", key: "Jason Chen", dept: "Supply Chain", bu: "GFX", date: "2026-09-23", ready: "ready", hl: "Built a FedEx invoice tool with Copilot-written VBA. Two hours a week down to five minutes." },
  { name: "Darren Hull & Regina Salmon", key: "Darren Hull", dept: "Sales & Marketing", bu: "Ultimate Linings", date: "2026-09-14", ready: "ready", hl: "Site builds cut from 2 to 3 weeks to about 1. Eight more ideas in the pipe." }
];
const READY = { ready: ["Ready to launch", "s-ready"], support: ["Needs support", "s-support"], blocked: ["Blocked on license", "s-blocked"] };

const EVENTS = [
  { d: "2026-09-11", t: "Sessions: Sean O'Connor, Thomas Drawbaugh", k: "ss" },
  { d: "2026-09-14", t: "Sessions: Brandon S., Matt Walther, Darren & Regina", k: "ss" },
  { d: "2026-09-15", t: "Sessions: PMO, Health & Safety", k: "ss" },
  { d: "2026-09-21", t: "Sessions: Dave Smith, Ben Dollar", k: "ss" },
  { d: "2026-09-22", t: "Sessions: Brent, Darcy, Lenar", k: "ss" },
  { d: "2026-09-23", t: "Session: Jason Chen", k: "ss" },
  { d: "2026-09-24", t: "Session: Theo Kyprianides", k: "ss" },
  { d: "2026-09-30", t: "Deadline: four confirmations per seat", k: "dl", s: "Manager sign-off, Teams channel, Oct 13 on calendar, workflow logged or experiment booked" },
  { d: "2026-10-01", t: "Program launch", k: "ln", s: "Seats that missed a confirmation do not launch" },
  { d: "2026-10-13", t: "All-Champions meeting", k: "mt", s: "10:00 to 10:45 AM ET" }
];

const FLAGS = [
  ["f1", "HR job evaluation is rated Medium by the champion. Program policy treats HR as High by default. Confirm the tier with Governance."],
  ["f2", "Sean's session cites ChatGPT next to Claude. Approved tools are Copilot and Claude Enterprise only. Confirm which was used."],
  ["f3", "Ben cites Adobe AI for scanned PDFs and says approval is unclear. Get a ruling."],
  ["f4", "Data classification is missing on most workflows. Add it to each log."],
  ["f5", "Nate's Ford suspension package is High risk with one reviewer. Add a second."],
  ["f6", "Silvestre sends Copilot-assisted import findings to Stellantis. Define a compliance check beyond his own review."],
  ["f7", "Sean raised what access agents get as an open question. Needs a written position."]
];
const BLOCKERS = [
  ["b1", "Maintenance: premium license for Dave Smith. Gates 10 to 14 hours/week."],
  ["b2", "Supply Chain: Jason has Copilot only and asked about Claude. Resend the correct manager sign-off form."],
  ["b3", "Finance: 1:1 for Theo on Claude Projects, then a Board deck brainstorm."],
  ["b4", "Shared prompt and skill library. Ben, Sean, and Darren all report inconsistent output across users."],
  ["b5", "Per-user usage reporting for Matt. Lunch and Learn invites need 2+ weeks notice."],
  ["b6", "Prompting training on large spreadsheets for Brent."]
];
const LESSONS = [
  ["Darcy, load study", "Pattern held at the start and end of the data and broke in the middle. He sampled the ends, sent it, then resent a fix. Check the middle rows."],
  ["Nate, Ford kit docs", "Copilot added hub and dust cap steps that were out of scope. He caught them and regenerated."],
  ["Theo, year-zero analysis", "Claude dropped a lease-exit expense because it read the category as capital spend."],
  ["Silvestre, compliance", "Wrong import restrictions now and then. Tracker progress logic did not tie together."],
  ["Jason, FedEx macro", "First VBA pass failed. 2 to 3 hours of debugging before he trusted it."],
  ["Brandon, job evals", "Over-weights job titles. Misreads direct versus indirect reports."],
  ["Matt, strategy", "Misses business meaning: revenue versus profit, franchise versus corporate."]
];
const BA = [
  { who: "Silvestre Lopez", task: "Import-restriction review, 100 to 200 parts", before: "2 to 3 days", after: "minutes (first pass)", pct: 1.5 },
  { who: "Nate Shopbell", task: "Ford kit engineering documentation", before: "a week or more", after: "about 20 min", pct: 1.5 },
  { who: "Jason Chen", task: "FedEx invoice validation", before: "about 2 h/week", after: "about 5 min/week", pct: 4 },
  { who: "Theo Kyprianides", task: "20 to 30 tab budget workbook", before: "about 1.5 days", after: "1 h 45 min", pct: 15 },
  { who: "Darren Hull", task: "Website work", before: "2 to 3 weeks", after: "about 1 week", pct: 40 },
  { who: "Brent Ferguson", task: "One content creation process", before: "baseline", after: "about 70% less effort", pct: 30 }
];
const WINS_DECK = [
  { uc: "Engineering documentation from customer spec", dept: "Engineering", who: "Nate Shopbell", title: "Ford kit documentation", was: "A week or more", now: "About 20 minutes" },
  { uc: "Customs, HS-code & import-restriction analysis", dept: "Mexico", who: "Silvestre Lopez", title: "Import restriction review", was: "2 to 3 days", now: "Minutes, first pass" },
  { uc: "FedEx freight invoice allocation tool", dept: "Supply Chain", who: "Jason Chen", title: "FedEx invoice check", was: "2 hours a week", now: "5 minutes a week" },
  { uc: "Financial workbook build & variance analysis", dept: "Finance", who: "Theo Kyprianides", title: "Budget workbook build", was: "About 1.5 days", now: "1 hour 45 minutes" },
  { uc: "Website migration & build (WordPress to Cloudflare static)", dept: "Ultimate Linings", who: "Darren Hull", title: "Website rebuild", was: "2 to 3 weeks", now: "About 1 week" },
  { uc: "Marketing content & script drafting", dept: "Aftermarket", who: "Brent Ferguson", title: "Marketing scripts", was: "Drafted from scratch", now: "About 70% less effort" }
];
let deckTimer = 0;
const OPPS = [
  { n: 14, u: "h/week", l: "Maintenance EOS reporting", s: "Gate: premium license" },
  { n: 50, u: "to 5 person-hours/month", l: "Board of Directors deck", s: "Gate: Claude Projects 1:1" },
  { n: 7, u: "h per training cycle", l: "Health & Safety training and tracking", s: "4.5 training + 2.5 tracking" },
  { n: 1000, u: "configs repriced yearly", l: "Aftermarket pricing", s: "Gate: discovery" }
];

/* ---------- router ---------- */
const routes = { dashboard, "use-cases": useCases, champions, calendar, "follow-ups": followupsPage, intake: intakePage, value, governance };
let current = "dashboard";
function parseHash() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [path, qs] = raw.split("?");
  return { page: routes[path] ? path : "dashboard", params: Object.fromEntries(new URLSearchParams(qs || "")) };
}
function go(page, params) {
  const qs = params && Object.keys(params).length ? "?" + new URLSearchParams(params) : "";
  location.hash = "#/" + page + qs;
}
const ORDER = ["dashboard", "use-cases", "champions", "calendar", "follow-ups", "intake", "value", "governance"];
let navTok = 0;
function render() {
  const { page, params } = parseHash();
  if (tourAt >= 0) tour(-1);
  clearInterval(deckTimer);
  closeMenu();
  const dir = ORDER.indexOf(page) >= ORDER.indexOf(current) ? 1 : -1, changed = current !== page;
  document.documentElement.dataset.dir = dir > 0 ? "fwd" : "back";
  // the frame responds right away: nav pill and title move before the page does
  $$("#nav a, #menu a").forEach(a => { if (a.dataset.r === page) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  movePill();
  document.title = "AI Champion Hub · " + ({ dashboard: "Dashboard", "use-cases": "Use Cases", champions: "Champions", calendar: "Calendar", "follow-ups": "Follow-ups", intake: "Intake", value: "Value", governance: "Governance" }[page]);
  const tok = ++navTok;
  const paint = () => {
    if (tok !== navTok) return; // a newer navigation took over while the old page was leaving
    const app = $("#app");
    app.innerHTML = "";
    const v = document.createElement("div");
    v.className = "view";
    app.appendChild(v);
    routes[page](v, params);
    current = page;
    window.scrollTo({ top: 0, behavior: "auto" });
    syncSegs(v);
    if (reduced()) countUps(v);
    else { choreograph(v, changed ? dir : 0); setTimeout(() => countUps(v), 260); }
    motionNote();
  };
  const old = $("#app .view");
  if (old && changed && !reduced()) exitView(old, dir).then(paint); else paint();
}
function movePill() {
  const a = $('#nav a[aria-current="page"]'), p = $("#pillbg");
  if (!a || !p) return;
  p.style.width = a.offsetWidth + "px";
  p.style.transform = `translateX(${a.offsetLeft}px)`;
}
window.addEventListener("hashchange", render);
window.addEventListener("resize", movePill);

/* ---------- shared bits ---------- */
function countUps(root) {
  $$("[data-count]:not([data-counted])", root).forEach(el => {
    el.dataset.counted = "1";
    const n = +el.dataset.count, suffix = el.dataset.suffix || "";
    if (reduced()) { el.textContent = n.toLocaleString() + suffix; return; }
    const t0 = performance.now(), dur = 900;
    const step = t => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(n * e).toLocaleString() + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    setTimeout(() => { el.textContent = n.toLocaleString() + suffix; }, dur + 80); // lands on the final value even in a throttled background tab
  });
}
function toast(msg, action) {
  const t = $("#toast"), dur = action ? 5000 : 2600;
  t.innerHTML = `<span>${esc(msg)}</span>` + (action ? `<button type="button" class="tbtn">${esc(action.label)}</button>` : "") + `<i class="tbar"></i>`;
  t.style.setProperty("--dur", dur + "ms");
  t.classList.toggle("act", !!action);
  t.classList.remove("on"); void t.offsetWidth; t.classList.add("on");
  if (!reduced()) t.animate([{ opacity: 0, transform: "translate(-50%,48px) scale(.86)" }, { opacity: 1, transform: "translate(-50%,-6px) scale(1.03)", offset: .62 }, { opacity: 1, transform: "translate(-50%,0) scale(1)" }], { duration: 620, easing: "cubic-bezier(.22,.8,.24,1)" });
  if (action) $(".tbtn", t).onclick = () => { t.classList.remove("on"); action.fn(); };
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), dur);
}
function tags(r) { return r.t.map(t => `<span class="tag ${t}">${TYPE_LABEL[t]}</span>`).join(""); }
function riskEl(r) { const b = riskBucket(r.r); return `<span class="rpill r-${b.toLowerCase().replace(/\s+/g, "-")}" title="Risk: ${esc(r.r)}">${esc(b === "Not rated" ? "Not rated" : b + " risk")}</span>`; }
function pageHead(title, serif, sub, extra = "") {
  return `<div class="ph"><div><h1>${esc(title)} <span class="serif">${esc(serif)}</span></h1><p>${esc(sub)}</p></div>${extra}</div>`;
}
function initials(n) { return n.replace(/&.*/, "").trim().split(/\s+/).map(w => w[0]).slice(0, 2).join(""); }
function grad(n) {
  let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `linear-gradient(135deg,hsl(${(h % 60) + 205} 85% 55%),hsl(${(h % 60) + 175} 80% 55%))`;
}
/* ---------- motion & effects (WAAPI + View Transitions, no libraries; all skipped under reduced motion) ---------- */
const fine = () => matchMedia("(pointer: fine)").matches;
const EASE = "cubic-bezier(.22,.8,.24,1)";
const SPRING = "cubic-bezier(.34,1.56,.64,1)";
// The page sinks back while a drawer or palette is open, scaled around what's on screen
function recede() {
  const on = $("#drawer").classList.contains("on") || $("#pal").classList.contains("on") || $("#tk").classList.contains("on");
  const sh = $(".shell");
  if (on && !reduced()) sh.style.transformOrigin = `50% ${scrollY + innerHeight / 2}px`;
  document.documentElement.classList.toggle("modal", on && !reduced());
}
// 3D tilt. The element's box is measured once, flat, when the pointer arrives; measuring it while rotated
// fed the rotation back into itself and made cards wobble. Updates are batched to one per frame.
let tiltEl = null, tiltBox = null, tiltPt = null, tiltRaf = 0;
function tiltReset() {
  if (!tiltEl) return;
  const el = tiltEl; tiltEl = tiltBox = null;
  el.classList.remove("tilting");
  ["--rx", "--ry", "--gx", "--gy"].forEach(p => el.style.removeProperty(p));
}
function tiltFrame() {
  tiltRaf = 0;
  if (!tiltEl || !tiltPt) return;
  const k = +tiltEl.dataset.tilt || 6;
  const x = Math.min(1, Math.max(0, (tiltPt[0] - tiltBox.left) / tiltBox.width));
  const y = Math.min(1, Math.max(0, (tiltPt[1] - tiltBox.top) / tiltBox.height));
  tiltEl.style.setProperty("--ry", ((x - .5) * k).toFixed(2) + "deg");
  tiltEl.style.setProperty("--rx", ((.5 - y) * k).toFixed(2) + "deg");
  tiltEl.style.setProperty("--gx", (x * 100).toFixed(1) + "%");
  tiltEl.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
}
document.addEventListener("pointermove", e => {
  if (!e.target.closest) return;
  const c = e.target.closest(".card.hover");
  if (c) { const r = c.getBoundingClientRect(); c.style.setProperty("--mx", e.clientX - r.left + "px"); c.style.setProperty("--my", e.clientY - r.top + "px"); }
  if (reduced() || !fine()) { tiltReset(); return; }
  const m = e.target.closest(".btn:not(:disabled)");
  $$(".btn.mag").forEach(x => { if (x !== m) { x.classList.remove("mag"); x.style.translate = ""; } });
  if (m) { const r = m.getBoundingClientRect(); m.classList.add("mag"); m.style.translate = `${(((e.clientX - r.left) / r.width) - .5) * 6}px ${(((e.clientY - r.top) / r.height) - .5) * 6}px`; }
  const t = e.target.closest("[data-tilt]");
  if (t !== tiltEl) {
    tiltReset();
    if (!t) return;
    tiltEl = t;
    const saved = t.style.transform; t.style.transform = "none"; // flat measurement, not the hover-lifted or rotated box
    tiltBox = t.getBoundingClientRect();
    t.style.transform = saved;
    t.classList.add("tilting");
  }
  tiltPt = [e.clientX, e.clientY];
  if (!tiltRaf) tiltRaf = requestAnimationFrame(tiltFrame);
}, { passive: true });
document.addEventListener("pointerleave", tiltReset);
window.addEventListener("blur", tiltReset);
document.addEventListener("pointerdown", e => { if (tiltEl && !tiltEl.contains(e.target)) tiltReset(); });
// a box measured before a scroll is stale: settle the card, the next move re-measures
addEventListener("scroll", () => { if (tiltEl) tiltReset(); }, { passive: true });
// Ripple on press
document.addEventListener("pointerdown", e => {
  const b = e.target.closest && e.target.closest(".btn,.chip,.glass,.seg button,.ibtn");
  if (!b || reduced()) return;
  const r = b.getBoundingClientRect(), sz = Math.max(r.width, r.height) * 2.2, dot = document.createElement("span");
  dot.className = "rip";
  dot.style.cssText = `width:${sz}px;height:${sz}px;left:${e.clientX - r.left - sz / 2}px;top:${e.clientY - r.top - sz / 2}px`;
  b.appendChild(dot);
  dot.animate([{ transform: "scale(0)", opacity: .32 }, { transform: "scale(1)", opacity: 0 }], { duration: 650, easing: EASE }).onfinish = () => dot.remove();
});
// FLIP: elements glide from where they were to where they land after mutate()
function flip(container, sel, mutate) {
  if (reduced() || !container) { mutate(); return; }
  const before = new Map($$(sel, container).map(el => [el.dataset.n, el.getBoundingClientRect()]));
  mutate();
  $$(sel, container).forEach((el, i) => {
    const b = before.get(el.dataset.n), a = el.getBoundingClientRect();
    if (b) {
      const dx = b.left - a.left, dy = b.top - a.top;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 480, easing: EASE });
    } else el.animate([{ opacity: 0, transform: "translateY(12px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: Math.min(i, 12) * 22, easing: EASE, fill: "backwards" });
  });
}
// Choreographed build: top-level blocks arrive in reading order, then the rows inside each block follow.
// Each kind of element has its own entrance so pages read differently: champion cards swing in,
// board cards drop like flipped tiles, calendar days ripple out diagonally, list rows slide from the left.
const BLOCKS = ".hero, .ph, .toolbar, .card, .col";
const ROWS = ".uc, .mt, .pill-row, .ev, .res, .list-table tbody tr, ul.clean li, .ba > div, .day, .person .hl, .kpi .row, .dl-leg > button, .mt-names .chip, .stepper li, .step:not([hidden]) > *, .wiz-nav, .pv > *";
const END = { opacity: 1, transform: "none", filter: "blur(0px)" };
function blockFx(el, dir) {
  if (el.matches(".person")) return [{ opacity: 0, transform: "perspective(900px) rotateY(-34deg) translate3d(48px,26px,-80px)", filter: "blur(6px)" }, END];
  if (el.matches(".col")) return [{ opacity: 0, transform: "translateY(70px) scale(.93)", filter: "blur(6px)" }, END];
  if (el.matches(".ph")) return [{ opacity: 0, transform: "translateX(-40px)", filter: "blur(6px)" }, END];
  if (el.matches(".hero")) return [{ opacity: 0, transform: "translateY(30px) scale(.965)", filter: "blur(8px)" }, END];
  return [{ opacity: 0, transform: `translate(${dir * 30}px, 46px) scale(.94)`, filter: "blur(8px)" }, END];
}
function rowFx(el) {
  if (el.matches(".uc")) return { k: [{ opacity: 0, transform: "perspective(800px) rotateX(-58deg) translateY(-10px)", transformOrigin: "50% 0" }, { opacity: 1, transform: "none", transformOrigin: "50% 0" }], d: 620 };
  if (el.matches(".day")) return { k: [{ opacity: 0, transform: "scale(.45) rotate(-8deg)" }, { opacity: 1, transform: "none" }], d: 520 };
  if (el.matches(".stepper li, .dl-leg > button, .mt-names .chip")) return { k: [{ opacity: 0, transform: "scale(.6) translateY(12px)" }, { opacity: 1, transform: "none" }], d: 500 };
  if (el.matches("tr, li, .ev, .res, .mt, .ba > div, .pill-row")) return { k: [{ opacity: 0, transform: "translateX(-36px)", filter: "blur(3px)" }, END], d: 560 };
  return { k: [{ opacity: 0, transform: "translateY(20px)", filter: "blur(3px)" }, END], d: 520 };
}
const topBlocks = root => $$(BLOCKS, root).filter(el => !el.parentElement.closest(BLOCKS) || el.matches(".col"));
const readingOrder = (a, b) => (Math.round(a.r.top / 40) - Math.round(b.r.top / 40)) || (a.r.left - b.r.left);
function buildBlock(el, base, dir) {
  el.animate(blockFx(el, dir), { duration: 760, delay: base, easing: EASE, fill: "backwards" });
  const box = el.getBoundingClientRect();
  const rows = $$(ROWS, el), cut = innerHeight + 160;
  // rows further down a long card (board columns, tables) build as they scroll in
  if (revealIO) rows.filter(r => r.getBoundingClientRect().top >= cut).forEach(r => { r.classList.add("rv"); revealIO.observe(r); });
  rows.filter(r => r.getBoundingClientRect().top < cut).slice(0, 42).forEach((row, j) => {
    const f = rowFx(row);
    let delay = base + 200 + Math.min(j, 24) * 48;
    if (row.matches(".day")) { const rr = row.getBoundingClientRect(); delay = base + 200 + (Math.round((rr.top - box.top) / rr.height) + Math.round((rr.left - box.left) / rr.width)) * 42; }
    row.animate(f.k, { duration: f.d, delay, easing: EASE, fill: "backwards" });
  });
  // charts, bars, sparklines and rings draw once their card has landed; numbers count up then too
  $$(".spark .sl, .ring .rf", el).forEach(x => { x.style.animationDelay = (base + 320) + "ms"; });
  $$(".bar .stk", el).forEach((x, i) => { x.style.animationDelay = (base + 300 + i * 55) + "ms"; });
  $$(".ba .tr i", el).forEach((x, i) => { x.style.animationDelay = (base + 360 + i * 110) + "ms"; });
  setTimeout(() => countUps(el), base + 220);
}
let revealIO = null;
function choreograph(root, dir) {
  if (revealIO) { revealIO.disconnect(); revealIO = null; }
  if (reduced() || !root) return;
  const vh = innerHeight + 80;
  if ("IntersectionObserver" in window) revealIO = new IntersectionObserver(ents => {
    let n = 0, m = 0;
    ents.filter(e => e.isIntersecting).forEach(e => {
      const t = e.target; revealIO.unobserve(t); t.classList.remove("rv");
      if (reduced()) return;
      if (t.matches(BLOCKS)) buildBlock(t, n++ * 90, 0);
      else { const f = rowFx(t); t.animate(f.k, { duration: f.d, delay: m++ * 55, easing: EASE, fill: "backwards" }); }
    });
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.05 });
  const all = topBlocks(root).map(el => ({ el, r: el.getBoundingClientRect() })).filter(x => x.r.height > 0).sort(readingOrder);
  all.filter(x => x.r.top < vh).forEach(({ el }, i) => buildBlock(el, 40 + Math.min(i, 10) * 90, dir));
  // below the fold: hold each block back and build it as it scrolls into view
  if (revealIO) all.filter(x => x.r.top >= vh).forEach(({ el }) => { el.classList.add("rv"); revealIO.observe(el); });
}
// The old page leaves the frame first: blocks lift, blur and fade in reading order, quickly
function exitView(view, dir) {
  const vh = innerHeight + 160;
  view.style.pointerEvents = "none";
  const blocks = topBlocks(view).map(el => ({ el, r: el.getBoundingClientRect() }))
    .filter(x => x.r.top < vh && x.r.bottom > 0 && x.r.height > 0).sort(readingOrder);
  const done = blocks.map(({ el }, i) => el.animate([{ opacity: 1, transform: "none", filter: "blur(0px)" }, { opacity: 0, transform: `translate(${-dir * 26}px, -18px) scale(.97)`, filter: "blur(5px)" }],
    { duration: 230, delay: Math.min(i, 6) * 26, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" }).finished.catch(() => {}));
  return Promise.race([Promise.all(done), new Promise(r => setTimeout(r, 420))]);
}
// Motion setting: footer button cycles system, on, off; a one-time note when the OS has animations off
function setMotion(m) {
  store.set("hub.motion", m);
  document.documentElement.dataset.motion = m || "system";
  paintMotion();
  const v = $("#app .view");
  if (v && !reduced()) { $$("[data-counted]", v).forEach(e => delete e.dataset.counted); choreograph(v, 0); setTimeout(() => countUps(v), 260); }
}
function paintMotion() {
  const b = $("#motionBtn"); if (!b) return;
  const m = store.get("hub.motion", "");
  b.textContent = "Animations: " + (m === "on" ? "on" : m === "off" ? "off" : osReduced() ? "off (Windows setting)" : "on (Windows setting)");
  b.setAttribute("aria-pressed", String(!reduced()));
}
function motionNote() {
  if (motionNote.done) return; motionNote.done = true;
  if (store.get("hub.motion", "") || !osReduced() || store.get("hub.motionNote", 0)) return;
  store.set("hub.motionNote", 1);
  setTimeout(() => toast("Animations are off because Windows has animation effects turned off.", { label: "Turn on here", fn: () => setMotion("on") }), 900);
}
// Count a number from its old value to a new one (used by linked highlights)
function tick(el, to, suffix = "") {
  const from = parseFloat(el.textContent) || 0;
  if (reduced() || from === to) { el.textContent = to + suffix; return; }
  const t0 = performance.now(), dur = 420;
  const step = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(from + (to - from) * e) + suffix; if (p < 1) requestAnimationFrame(step); else el.textContent = to + suffix; };
  requestAnimationFrame(step);
  setTimeout(() => { el.textContent = to + suffix; }, dur + 60);
}
// Sliding thumb for every segmented control
function syncSegs(scope = document) {
  $$(".seg", scope).forEach(sg => {
    let th = sg.querySelector(":scope > .thumb");
    if (!th) { th = document.createElement("span"); th.className = "thumb"; th.setAttribute("aria-hidden", "true"); sg.prepend(th); }
    const b = sg.querySelector('button[aria-pressed="true"]');
    if (!b) { th.style.opacity = 0; return; }
    th.style.opacity = 1; th.style.width = b.offsetWidth + "px"; th.style.transform = `translateX(${b.offsetLeft - 3}px)`;
  });
}
// Bubbles after each control's own handler has set aria-pressed, so the thumb can move right away.
document.addEventListener("click", e => { const sg = e.target.closest && e.target.closest(".seg"); if (sg) syncSegs(sg.parentElement); });
window.addEventListener("resize", () => syncSegs());
// Area sparkline that draws itself
function spark(vals, id) {
  const w = 120, h = 46, n = vals.length, max = Math.max(...vals, 1);
  const pts = vals.map((v, i) => [2 + (i / (n - 1)) * (w - 6), h - 5 - (v / max) * (h - 12)]);
  const line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  const last = pts[n - 1];
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><linearGradient id="sg${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--blue);stop-opacity:.34"/><stop offset="1" style="stop-color:var(--blue);stop-opacity:0"/></linearGradient></defs>`
    + `<path class="sa" d="${line} L${last[0].toFixed(1)} ${h} L${pts[0][0].toFixed(1)} ${h} Z" fill="url(#sg${id})"/><path class="sl" d="${line}" pathLength="1"/>`
    + `<circle class="sp" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3"/><circle class="sd" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3"/></svg>`;
}
// Progress ring
function ring(pct, color) {
  const C = 2 * Math.PI * 9;
  return `<svg class="ring" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" class="rb"/><circle cx="12" cy="12" r="9" class="rf" style="stroke:${color || "var(--blue)"};stroke-dasharray:${C.toFixed(2)};stroke-dashoffset:${C.toFixed(2)};--off:${(C * (1 - pct / 100)).toFixed(2)}"/></svg>`;
}
// Use cases logged, cumulative across the session dates (undated sessions land on the last point)
const SESSION_DATES = [...new Set(CHAMPIONS.map(c => c.date).filter(Boolean))].sort();
function firstSession(r) {
  const ds = CHAMPIONS.filter(c => c.date && c.name.split(/\s*&\s*/).some(nm => r.w.includes(nm))).map(c => c.date).sort();
  return ds[0] || "9999";
}
function series(pred) {
  const ds = DATA.filter(pred).map(firstSession);
  return [...SESSION_DATES.map(d => ds.filter(x => x <= d).length), ds.length];
}
// Guided tour
const TOUR = [
  ["#nav", "Eight pages", "The pill follows you, and each page slides in from the direction you're heading."],
  [".kpi", "The pulse", "Each count draws its build-up across the session dates, Sep 11 to 24."],
  ["#chart", "Use case mix", "Switch the grouping. Hover a bar for the split, click it to open those use cases."],
  ["#deck", "Top wins", "The deck cycles through measured wins. Use the arrows or dots, and tap the front card to open its use case."],
  ["#palBtn", "Jump anywhere", "Press Ctrl K to search every page and use case."]
];
let tourAt = -1;
function tour(i) {
  const steps = TOUR.filter(([sel]) => { const el = $(sel); return el && el.offsetParent !== null; });
  let ov = $("#tourOv");
  if (i < 0 || i >= steps.length) { if (ov) { ov.classList.remove("on"); setTimeout(() => ov && ov.remove(), 300); } tourAt = -1; store.set("hub.tour", 1); return; }
  if (!ov) {
    ov = document.createElement("div"); ov.id = "tourOv"; ov.className = "tour";
    ov.innerHTML = `<div class="tour-ring"></div><div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tourT"><small id="tourN"></small><h3 id="tourT"></h3><p id="tourP"></p><div class="actions"><button class="btn ghost" id="tourB" type="button">Back</button><button class="btn" id="tourX" type="button">Next</button></div><button class="close" id="tourC" type="button" aria-label="End tour">✕</button></div>`;
    document.body.appendChild(ov);
    $("#tourB").onclick = () => tour(tourAt - 1); $("#tourX").onclick = () => tour(tourAt + 1); $("#tourC").onclick = () => tour(-1);
    void ov.offsetWidth; ov.classList.add("on");
    if (!reduced()) $(".tour-card", ov).animate([{ opacity: 0, transform: "translateY(24px) scale(.92)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { duration: 560, delay: 300, easing: SPRING, fill: "backwards" });
  }
  tourAt = i;
  const [sel, title, text] = steps[i], el = $(sel);
  el.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" });
  $("#tourN").textContent = `${i + 1} of ${steps.length}`; $("#tourT").textContent = title; $("#tourP").textContent = text;
  $("#tourB").disabled = i === 0; $("#tourX").textContent = i === steps.length - 1 ? "Done" : "Next";
  if (!reduced()) $$(".tour-card > small, .tour-card > h3, .tour-card > p", ov).forEach((el, k) => el.animate([{ opacity: 0, transform: "translateY(10px)", filter: "blur(4px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { duration: 440, delay: 380 + k * 60, easing: EASE, fill: "backwards" }));
  setTimeout(() => placeTour(el), reduced() ? 0 : 380);
  $("#tourX").focus({ preventScroll: true });
}
function placeTour(el) {
  const ov = $("#tourOv"); if (!ov || !el) return;
  const r = el.getBoundingClientRect(), pad = 8, rg = $(".tour-ring", ov), cd = $(".tour-card", ov);
  Object.assign(rg.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" });
  const cw = Math.min(340, innerWidth - 32), below = r.bottom + 16 + 190 < innerHeight;
  cd.style.width = cw + "px";
  cd.style.left = Math.max(16, Math.min(r.left, innerWidth - cw - 16)) + "px";
  cd.style.top = (below ? r.bottom + 16 : Math.max(16, r.top - 16 - cd.offsetHeight)) + "px";
}
window.addEventListener("resize", () => { if (tourAt >= 0) { const st = TOUR.filter(([sel]) => { const el = $(sel); return el && el.offsetParent !== null; }); st[tourAt] && placeTour($(st[tourAt][0])); } });

/* ---------- meetings: discovery sessions grouped by date, plus the All-Champions meeting ---------- */
const PEOPLE = CHAMPIONS.flatMap(c => c.name.split(/\s*&\s*/).map(n => ({ n, key: c.key, date: c.date })));
function MEETINGS() {
  const t0 = today0(), byDate = {};
  PEOPLE.forEach(p => (byDate[p.date || "undated"] = byDate[p.date || "undated"] || []).push(p));
  const past = Object.keys(byDate).filter(d => d !== "undated").sort().reverse()
    .map(d => ({ d, t: byDate[d].length > 1 ? "Discovery sessions" : "Discovery session", time: byDate[d].length > 1 ? "20 to 30 minutes each, one per seat" : "20 to 30 minutes", ppl: byDate[d] }));
  if (byDate.undated) past.push({ d: null, t: "Discovery sessions", time: "Date not recorded in the session file", ppl: byDate.undated });
  const up = EVENTS.filter(e => e.k === "mt" && new Date(e.d + "T00:00") >= t0).map(e => ({ d: e.d, t: e.t, time: e.s, ppl: PEOPLE }));
  return { up, past };
}
function avatars(ppl, max) {
  const shown = ppl.slice(0, max);
  return `<div class="avs">${shown.map((p, i) => `<button type="button" class="av-s" style="background:${grad(p.n)};--i:${i}" data-champ="${esc(p.key)}" title="${esc(p.n)}" aria-label="${esc(p.n)}: open their use cases">${esc(initials(p.n))}</button>`).join("")}${ppl.length > max ? `<span class="av-more" title="${ppl.length - max} more">+${ppl.length - max}</span>` : ""}</div>`;
}
function meetingRow(m, i, today) {
  const d = m.d ? new Date(m.d + "T00:00") : null, isToday = d && d.getTime() === today.getTime();
  return `<div class="mt${isToday ? " today" : ""}" style="--i:${i}">
    <div class="d">${d ? `<b>${d.getDate()}</b><span>${d.toLocaleString("en-US", { month: "short" })}</span>` : `<b>?</b><span>date</span>`}</div>
    <button class="mt-head" type="button" aria-expanded="false"><span class="tt">${esc(m.t)}</span><span class="ss">${esc(m.time || "")} · ${m.ppl.length} ${m.ppl.length === 1 ? "champion" : "champions"}</span></button>
    ${avatars(m.ppl, 4)}
    <div class="mt-body"><div><div class="mt-names">${m.ppl.map(p => `<button type="button" class="chip" data-champ="${esc(p.key)}"><span class="av-xs" style="background:${grad(p.n)}">${esc(initials(p.n))}</span>${esc(p.n)}</button>`).join("")}</div></div></div>
  </div>`;
}

/* ---------- DASHBOARD ---------- */
function dashboard(root) {
  const p = DATA.filter(r => status(r) === "P").length, q = DATA.length - p;
  const hi = DATA.filter(r => riskBucket(r.r) === "High").length;
  const people = CHAMPIONS.length;
  const h = new Date().getHours();
  const greet = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const upcoming = EVENTS.filter(e => new Date(e.d + "T00:00") >= today && e.k !== "ss").slice(0, 3);
  const shown = upcoming.length ? upcoming : EVENTS.slice(-2);
  const kp = [
    ["Use cases logged", DATA.length, "16 sessions", spark(series(() => true), 0), "Built up across Sep 11 to 24"],
    ["Plausible today", p, Math.round(p / DATA.length * 100) + "%", spark(series(r => status(r) === "P"), 1), "Working or doable now"],
    ["Potential", q, Math.round(q / DATA.length * 100) + "%", spark(series(r => status(r) === "Q"), 2), "Needs build, link, or license"],
    ["Rated High risk", hi, Math.round(hi / DATA.length * 100) + "%", spark(series(r => riskBucket(r.r) === "High"), 3), people + " champions across 15 depts"]
  ];
  root.innerHTML = `
  <section class="hero">
    <div class="hero-copy">
    <h1>${greet},<br><span class="serif">Anson Washington</span></h1>
    <p>Track the AI Champion program, spot the use cases worth building, and see where each seat is stuck.</p>
    <div class="chips-row">
      <a class="glass" href="#/use-cases">Open the board</a>
      <a class="glass" href="#/governance">Review flags</a>
      <a class="glass" href="#/calendar">See the schedule</a>
      <button class="glass${store.get("hub.tour", 0) ? "" : " pulse"}" id="tourBtn" type="button">Take the tour</button>
    </div>
    </div>
    <div class="deck" id="deck" data-tilt="10"role="region" aria-roledescription="carousel" aria-label="Measured wins">
      <div class="deck-cards" aria-live="polite">${WINS_DECK.map((w, i) => `<button class="dcard g${i % 3}" type="button" data-uc="${esc(w.uc)}" data-k="${i}"><span class="tab">${esc(w.dept)}</span><small>${esc(w.who)}</small><b>${esc(w.title)}</b><span class="ba-line"><span class="was"><i>Was</i>${esc(w.was)}</span><span class="now"><i>Now</i>${esc(w.now)}</span></span><span class="open">Open use case</span></button>`).join("")}</div>
      <div class="deck-nav"><button class="dk-arrow" id="dkPrev" type="button" aria-label="Previous win">&#8249;</button><div class="dots">${WINS_DECK.map((w, i) => `<button class="dot" type="button" data-k="${i}" aria-label="Show ${esc(w.title)}"></button>`).join("")}</div><button class="dk-arrow" id="dkNext" type="button" aria-label="Next win">&#8250;</button></div>
    </div>
  </section>

  <section class="grid g4 stagger" style="margin-top:16px">
    ${kp.map((k, i) => `<article class="card hover kpi" data-tilt="6" style="--i:${i}">
      <div class="lab">${k[0]}</div>
      <div class="row"><div><span class="big" data-count="${k[1]}">0</span><span class="delta">${k[2]}</span><div class="foot">${k[4]}</div></div><div class="mini" aria-hidden="true">${k[3]}</div></div></article>`).join("")}
  </section>

  <section class="grid main-grid">
    <article class="card">
      <div class="chart-head">
        <div><h2>Use case mix</h2><p class="sub">Hover a bar for the split. Click it to open those use cases.</p></div>
        <div class="seg" id="mode" role="group" aria-label="Group by">
          <button type="button" data-m="d" aria-pressed="true">Department</button>
          <button type="button" data-m="t" aria-pressed="false">Type</button>
          <button type="button" data-m="r" aria-pressed="false">Risk</button>
        </div>
      </div>
      <div class="legend"><span><i style="background:var(--blue)"></i>Plausible</span><span><i style="background:var(--amber)"></i>Potential</span></div>
      <div id="chart"></div>
    </article>
    <div class="grid" style="align-content:start">
      <article class="card">
        <div class="chart-head"><div><h2>Meeting schedule</h2><p class="sub">Who was in the room, and who's next</p></div>
          <div class="seg" id="mtTab" role="group" aria-label="Meetings"><button type="button" data-v="up" aria-pressed="true">Upcoming</button><button type="button" data-v="past" aria-pressed="false">Past sessions</button></div></div>
        <div class="mts" id="mtList"></div>
        <div class="keyd">${shown.filter(e => e.k !== "mt").map(e => { const d = new Date(e.d + "T00:00"); const isToday = d.getTime() === today.getTime();
          return `<span class="kd ${e.k}${isToday ? " today" : ""}">${d.toLocaleString("en-US", { month: "short", day: "numeric" })} · ${esc(e.t)}${isToday ? " (today)" : ""}</span>`; }).join("")}</div>
      </article>
      <article class="card assist">
        <h2><span class="spark-ico" aria-hidden="true"></span>Search assistant</h2><p class="sub">Keyword search across every use case. No AI model involved.</p>
        <form class="ask" id="askForm"><input id="askIn" type="search" placeholder="Try Epicor, license, High risk" aria-label="Search use cases"><button class="btn" type="submit">Search</button></form>
        <div class="sugg">${["Epicor", "license", "Claude", "Excel", "customer"].map(s => `<button type="button" class="chip" data-s="${s}">${s}</button>`).join("")}</div>
        <div class="results" id="askOut" aria-live="polite"></div>
      </article>
    </div>
  </section>

  <section class="grid twocol" style="margin-top:16px">
    <article class="card">
      <h2>Pipeline health</h2><p class="sub">How complete the evidence is</p>
      <div class="pills">${(() => {
        const rated = DATA.filter(r => riskBucket(r.r) !== "Not rated").length;
        const rows = [
          ["Working today", p, "var(--blue)"],
          ["Risk tier recorded", rated, "var(--indigo)"],
          ["Measured before/after", BA.length, "var(--aqua)"],
          ["Data classification recorded", DATA.filter(r => r.dc !== "Not recorded").length, "var(--amber)"]
        ];
        return rows.map(([l, a, c], i) => { const pct = Math.round(a / DATA.length * 100); return `<div class="pill-row" style="--i:${i}">${ring(pct, c)}<b data-count="${pct}" data-suffix="%">0%</b><span>${l}</span><small>${a} of ${DATA.length}</small></div>`; }).join("");
      })()}</div>
      <p class="note">Classification starts at zero because no session record states it. Set it in a use case's drawer, or in the SharePoint list.</p>
    </article>
    <article class="card">
      <h2>Biggest unbuilt opportunities</h2><p class="sub">Sized by the champions, not audited</p>
      <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:14px">
        ${OPPS.map(o => `<div><div class="big-n"><span data-count="${o.n}">0</span></div><div style="font-size:12px;color:var(--muted)">${o.u}</div><div style="font-weight:600;font-size:13.5px;margin-top:4px">${o.l}</div><div style="font-size:12px;color:var(--muted)">${o.s}</div></div>`).join("")}
      </div>
    </article>
  </section>`;

  /* chart */
  const groups = {
    d: () => { const m = {}; DATA.forEach(r => (m[r.d] = m[r.d] || []).push(r)); return Object.entries(m).sort((a, b) => b[1].length - a[1].length); },
    t: () => TYPES.map(t => [TYPE_LABEL[t], DATA.filter(r => r.t.includes(t))]),
    r: () => RISK_ORDER.map(b => [b, DATA.filter(r => riskBucket(r.r) === b)])
  };
  const chart = $("#chart", root);
  let mode = "d", chartTok = 0;
  async function swapChart() {
    const tok = ++chartTok, old = $$(".stk", chart);
    $("#tip", chart) && $("#tip", chart).classList.remove("on");
    if (old.length && !reduced()) await Promise.all(old.map((st, i) => st.animate([{ transform: "scaleY(1)", opacity: 1 }, { transform: "scaleY(0)", opacity: .2 }], { duration: 200, delay: i * 10, easing: "ease-in", fill: "forwards" }).finished.catch(() => {})));
    if (tok === chartTok) drawChart();
  }
  function drawChart() {
    const g = groups[mode]().filter(([, rows]) => rows.length);
    const max = Math.max(...g.map(([, rows]) => rows.length));
    chart.innerHTML = `<div style="position:relative"><div class="bars">${g.map(([name, rows], i) => {
      const pp = rows.filter(r => status(r) === "P").length, qq = rows.length - pp;
      return `<button class="bar" type="button" data-i="${i}" aria-label="${esc(name)}: ${pp} plausible, ${qq} potential"><div class="stk" style="--k:${i};height:${rows.length / max * 100}%"><div class="q" style="flex:${qq}"></div><div class="p" style="flex:${pp}"></div></div></button>`;
    }).join("")}</div><div class="labels">${g.map(([name]) => `<span title="${esc(name)}">${esc(name)}</span>`).join("")}</div><div class="tip" id="tip"></div></div>`;
    const tip = $("#tip", chart), wrap = chart.firstElementChild;
    $$(".bar", chart).forEach(b => {
      const [name, rows] = g[+b.dataset.i];
      const pp = rows.filter(r => status(r) === "P").length;
      const show = () => {
        const br = b.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
        tip.innerHTML = `<span class="t">${esc(name)}</span><b>${rows.length} use cases</b><span class="t">${pp} plausible · ${rows.length - pp} potential</span>`;
        tip.style.left = Math.min(Math.max(0, br.left - wr.left + br.width / 2 - 85), wr.width - 180) + "px";
        tip.style.top = "8px";
        tip.classList.add("on");
        $$(".labels span", chart).forEach((l, k) => l.classList.toggle("lit", k === +b.dataset.i));
      };
      b.addEventListener("pointerenter", show); b.addEventListener("focus", show);
      const hide = () => { tip.classList.remove("on"); $$(".labels span", chart).forEach(l => l.classList.remove("lit")); };
      b.addEventListener("pointerleave", hide); b.addEventListener("blur", hide);
      b.addEventListener("click", () => go("use-cases", mode === "d" ? { d: name } : mode === "t" ? { t: TYPES.find(t => TYPE_LABEL[t] === name) } : { risk: name }));
    });
  }
  drawChart();
  $("#mode", root).addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (mode === b.dataset.m) return;
    mode = b.dataset.m;
    $$("#mode button", root).forEach(x => x.setAttribute("aria-pressed", x === b));
    swapChart();
  });

  /* meeting schedule */
  const mtList = $("#mtList", root);
  let mtView = MEETINGS().up.length ? "up" : "past";
  if (mtView === "past") $$("#mtTab button", root).forEach(b => b.setAttribute("aria-pressed", b.dataset.v === "past"));
  const drawMeetings = () => {
    const list = MEETINGS()[mtView];
    mtList.innerHTML = list.length ? list.map((m, i) => meetingRow(m, i, today)).join("") : `<p class="note">No meetings on the calendar after today.</p>`;
  };
  drawMeetings();
  $("#mtTab", root).addEventListener("click", e => { const b = e.target.closest("button"); if (!b || b.dataset.v === mtView) return; mtView = b.dataset.v; $$("#mtTab button", root).forEach(x => x.setAttribute("aria-pressed", x === b)); drawMeetings(); });
  mtList.addEventListener("click", e => {
    const a = e.target.closest("[data-champ]"); if (a) { go("use-cases", { champ: a.dataset.champ }); return; }
    const t = e.target.closest(".mt-head"); if (!t) return;
    const row = t.closest(".mt"), open = !row.classList.contains("open");
    row.classList.toggle("open", open); t.setAttribute("aria-expanded", open);
  });

  /* folders and tour */
  const deck = $("#deck", root), cards = $$(".dcard", deck), dots = $$(".dot", deck);
  let at = 0;
  const layoutDeck = () => {
    cards.forEach((c, i) => {
      const p = (i - at + cards.length) % cards.length;
      c.dataset.p = p < 3 ? String(p) : "x";
      c.tabIndex = p === 0 ? 0 : -1;
      c.setAttribute("aria-label", p === 0 ? `${c.querySelector("b").textContent}: open use case` : `Show ${c.querySelector("b").textContent}`);
    });
    dots.forEach((d, i) => { d.setAttribute("aria-current", i === at ? "true" : "false"); d.classList.remove("run"); });
    const cur = dots[at]; if (cur && !reduced()) { void cur.offsetWidth; cur.classList.add("run"); }
  };
  const goDeck = n => { at = (n + cards.length) % cards.length; layoutDeck(); };
  cards.forEach((c, i) => c.addEventListener("click", () => { if (c.dataset.p === "0") openDrawer(c.dataset.uc, c); else goDeck(i); }));
  dots.forEach((d, i) => d.addEventListener("click", () => goDeck(i)));
  $("#dkPrev", root).addEventListener("click", () => goDeck(at - 1));
  $("#dkNext", root).addEventListener("click", () => goDeck(at + 1));
  deck.addEventListener("keydown", e => { if (e.key === "ArrowRight") { e.preventDefault(); goDeck(at + 1); } if (e.key === "ArrowLeft") { e.preventDefault(); goDeck(at - 1); } });
  layoutDeck();
  if (!reduced()) deckTimer = setInterval(() => {
    if (document.hidden || deck.matches(":hover, :focus-within") || $("#drawer").classList.contains("on") || tourAt >= 0) { dots[at] && dots[at].classList.remove("run"); return; }
    goDeck(at + 1);
  }, 5600);
  $("#tourBtn", root).addEventListener("click", e => { e.currentTarget.classList.remove("pulse"); tour(0); });

  /* search */
  const out = $("#askOut", root);
  function runSearch(term) {
    const t = term.trim().toLowerCase();
    if (!t) { out.innerHTML = ""; return; }
    const words = t.split(/\s+/);
    const hits = DATA.map(r => {
      const hay = (r.n + " " + r.w + " " + r.d + " " + r.tool + " " + r.v + " " + r.x + " " + r.r + " " + r.t.map(x => TYPE_LABEL[x]).join(" ")).toLowerCase();
      const score = words.reduce((s, w) => s + (hay.includes(w) ? (r.n.toLowerCase().includes(w) ? 3 : 1) : 0), 0);
      return { r, score };
    }).filter(x => x.score >= words.length).sort((a, b) => b.score - a.score).slice(0, 6);
    out.innerHTML = hits.length ? hits.map(({ r }, i) => `<button class="res" style="animation-delay:${i * 40}ms" data-n="${esc(r.n)}" type="button"><b>${esc(r.n)}</b><br><small>${esc(r.d)} · ${status(r) === "P" ? "Plausible" : "Potential"} · ${esc(r.r)}</small></button>`).join("") : `<div class="note">No use cases match "${esc(term)}".</div>`;
  }
  $("#askForm", root).addEventListener("submit", e => { e.preventDefault(); runSearch($("#askIn", root).value); });
  $$(".chip[data-s]", root).forEach(c => c.addEventListener("click", () => { $("#askIn", root).value = c.dataset.s; runSearch(c.dataset.s); }));
  out.addEventListener("click", e => { const b = e.target.closest(".res"); if (b) openDrawer(b.dataset.n, b); });
}

/* ---------- USE CASES ---------- */
const filt = { q: "", t: "all", d: "all", risk: "all", champ: "all", view: "board" };
function useCases(root, params) {
  Object.assign(filt, { q: "", t: "all", d: "all", risk: "all", champ: "all" }, params);
  const depts = [...new Set(DATA.map(r => r.d))].sort();
  root.innerHTML = pageHead("Use", "cases", "Drag a card between columns to promote or demote it. Your moves save in this browser.",
    `<div class="seg" id="view" role="group" aria-label="View"><button type="button" data-v="board" aria-pressed="${filt.view === "board"}">Board</button><button type="button" data-v="list" aria-pressed="${filt.view === "list"}">List</button></div>`) + `
  <div class="toolbar">
    <input class="field" id="q" type="search" placeholder="Search use case, person, tool" aria-label="Search" value="${esc(filt.q)}">
    <select class="field" id="fd" aria-label="Department"><option value="all">All departments</option>${depts.map(d => `<option${d === filt.d ? " selected" : ""}>${esc(d)}</option>`).join("")}</select>
    <select class="field" id="fr" aria-label="Risk"><option value="all">All risk</option>${RISK_ORDER.map(b => `<option${b === filt.risk ? " selected" : ""}>${b}</option>`).join("")}</select>
    <div class="seg" id="ft" role="group" aria-label="Type"><button type="button" data-t="all" aria-pressed="${filt.t === "all"}">All</button>${TYPES.map(t => `<button type="button" data-t="${t}" aria-pressed="${filt.t === t}">${TYPE_LABEL[t]}</button>`).join("")}</div>
    ${filt.champ !== "all" ? `<button class="chip" id="clrC" type="button">Champion: ${esc(filt.champ)} ✕</button>` : ""}
    <button class="btn ghost" id="reset" type="button" ${Object.keys(overrides).length ? "" : "hidden"}>Reset ${Object.keys(overrides).length} moves</button>
    <span class="count" id="cnt"></span>
  </div>
  <div id="body"></div>`;
  const body = $("#body", root);
  const match = r => (filt.t === "all" || r.t.includes(filt.t)) && (filt.d === "all" || r.d === filt.d) && (filt.risk === "all" || riskBucket(r.r) === filt.risk) &&
    (filt.champ === "all" || r.w.includes(filt.champ)) && (!filt.q || (r.n + " " + r.w + " " + r.tool + " " + r.v + " " + r.d).toLowerCase().includes(filt.q.toLowerCase()));
  function draw() {
    const rows = DATA.filter(match);
    $("#cnt", root).textContent = `${rows.length} of ${DATA.length}`;
    $("#reset", root).hidden = !Object.keys(overrides).length;
    $("#reset", root).textContent = `Reset ${Object.keys(overrides).length} moves`;
    if (filt.view === "list") {
      body.innerHTML = `<div class="card" style="padding:8px 12px;overflow:auto"><table class="list-table"><thead><tr><th>Use case</th><th>Status</th><th>Type</th><th>Who</th><th>Risk</th><th><span class="sr">ServiceNow</span></th></tr></thead><tbody>${rows.map(r => `<tr class="clk" tabindex="0" data-n="${esc(r.n)}"><td><b>${esc(r.n)}</b><div style="color:var(--muted);font-size:12.5px">${esc(r.v)}</div></td><td>${status(r) === "P" ? "Plausible" : "Potential"}</td><td><div class="tags" style="margin:0">${tags(r)}</div></td><td>${esc(r.w)}<div style="color:var(--muted);font-size:12.5px">${esc(r.d)}</div></td><td>${riskEl(r)}</td><td><button class="tkb" type="button" data-tk="${esc(r.n)}" aria-label="Create a ServiceNow incident for ${esc(r.n)}">Incident${tkBadge(r.n)}</button></td></tr>`).join("")}</tbody></table></div>`;
      $$("tr.clk", body).forEach(tr => { tr.addEventListener("click", e => { if (e.target.closest(".tkb")) return; openDrawer(tr.dataset.n, tr); }); tr.addEventListener("keydown", e => { if (e.key === "Enter") openDrawer(tr.dataset.n, tr); }); });
      return;
    }
    const col = (s, label, color) => {
      const items = rows.filter(r => status(r) === s);
      return `<section class="col" data-s="${s}" aria-label="${label}"><h3><i style="background:${color}"></i>${label}<span class="n">${items.length}</span></h3><div class="stack-list">${items.map((r, i) => `
        <article class="uc" draggable="true" tabindex="0" data-n="${esc(r.n)}" style="--i:${i}"><h4>${esc(r.n)}</h4><div class="meta">${esc(r.w)} · ${esc(r.d)}</div><p class="val">${esc(r.v)}</p><div class="tags">${tags(r)}${riskEl(r)}</div><button class="tkb" type="button" data-tk="${esc(r.n)}" aria-label="Create a ServiceNow incident for ${esc(r.n)}">Incident${tkBadge(r.n)}</button></article>`).join("") || `<p class="note">Nothing here for these filters.</p>`}</div></section>`;
    };
    body.innerHTML = `<div class="board">${col("P", "Plausible", "var(--blue)")}${col("Q", "Potential", "var(--amber)")}</div>`;
    $$(".uc", body).forEach(c => {
      c.addEventListener("click", e => { if (e.target.closest(".tkb")) return; openDrawer(c.dataset.n, c); });
      c.addEventListener("keydown", e => { if (e.key === "Enter") openDrawer(c.dataset.n, c); });
      c.addEventListener("dragstart", e => { c.classList.add("drag"); e.dataTransfer.setData("text/plain", c.dataset.n); e.dataTransfer.effectAllowed = "move"; });
      c.addEventListener("dragend", () => c.classList.remove("drag"));
    });
    $$(".col", body).forEach(col => {
      col.addEventListener("dragover", e => { e.preventDefault(); col.classList.add("over"); });
      col.addEventListener("dragleave", () => col.classList.remove("over"));
      col.addEventListener("drop", e => {
        e.preventDefault(); col.classList.remove("over");
        const r = byName(e.dataTransfer.getData("text/plain")); if (!r) return;
        moveTo(r, col.dataset.s);
      });
    });
  }
  draw();
  body.addEventListener("click", e => { const b = e.target.closest(".tkb"); if (b) { e.stopPropagation(); openTicket(b.dataset.tk, b); } });
  requestAnimationFrame(() => body.classList.add("settled"));
  const animDraw = () => flip(body, ".uc", draw);
  window.__redraw = animDraw;
  let qT;
  $("#q", root).addEventListener("input", e => { filt.q = e.target.value; clearTimeout(qT); qT = setTimeout(animDraw, 120); });
  $("#fd", root).addEventListener("change", e => { filt.d = e.target.value; animDraw(); });
  $("#fr", root).addEventListener("change", e => { filt.risk = e.target.value; animDraw(); });
  $("#ft", root).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; filt.t = b.dataset.t; $$("#ft button", root).forEach(x => x.setAttribute("aria-pressed", x === b)); animDraw(); });
  $("#view", root).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; filt.view = b.dataset.v; $$("#view button", root).forEach(x => x.setAttribute("aria-pressed", x === b)); draw(); });
  $("#reset", root).addEventListener("click", () => { overrides = {}; store.set("hub.moves", overrides); animDraw(); toast("Moves reset"); });
  const clr = $("#clrC", root); if (clr) clr.addEventListener("click", () => go("use-cases"));
}
function moveTo(r, s) {
  if (status(r) === s) return;
  if (SRC.live && SRC.writes && r.id) {
    api("PATCH", "/api/usecases/" + r.id, { Status: s === "P" ? "Plausible" : "Potential" })
      .then(() => { r.s = s; window.__redraw && window.__redraw(); toast("Saved to SharePoint"); })
      .catch(e => toast("Save failed: " + e.message));
    return;
  }
  const prev = status(r);
  if (s === r.s) delete overrides[r.n]; else overrides[r.n] = s;
  store.set("hub.moves", overrides);
  window.__redraw && window.__redraw();
  toast(`Moved to ${s === "P" ? "Plausible" : "Potential"}`, { label: "Undo", fn: () => { moveTo(r, prev); if ($("#drawer").classList.contains("on")) openDrawer(r.n); } });
}

/* ---------- DRAWER ---------- */
function jevPayload(r) {
  return {
    state: { use_case: r.n, what_it_does: r.v, champions: r.w, department: r.d, tool: r.tool, stated_risk: r.r, next_step: r.x },
    model: "jev-latest",
    questions: {
      status: { type: "choice", instructions: "Is this use case working today, or only an opportunity?", criteria: { plausible: "Works today or is doable now with Copilot or Claude as they stand", potential: "Needs a build, a data connection, a license, or more discovery first" } },
      needs_skill: { type: "noul", instructions: "Does this need a reusable prompt, Claude Project, or Copilot instruction set?" },
      needs_connector: { type: "noul", instructions: "Does this need a live link to a business system such as Epicor, NetSuite, Snowflake, SharePoint, or Outlook?" },
      needs_app: { type: "noul", instructions: "Does this need a built tool, macro, automation flow, site, or dashboard?" },
      risk: { type: "choice", instructions: "How risky is a wrong output here?", criteria: { low: "Internal, easily corrected", medium: "Internal decisions or customer-adjacent", high: "Safety, legal, HR, compliance, pricing, or customer commitments" } }
    }
  };
}
let lastFocus = null;
function openDrawer(name, src) {
  const r = byName(name); if (!r) return;
  const d = $("#drawer"), isP = status(r) === "P", wasOpen = d.classList.contains("on");
  d.innerHTML = `<button class="close" id="dClose" type="button" aria-label="Close">✕</button>
    <span class="status ${isP ? "s-ready" : "s-support"}"><i></i>${isP ? "Plausible" : "Potential"}</span>
    <h2 id="dTitle">${esc(r.n)}</h2><div class="tags" style="margin:0">${tags(r)}</div>
    <dl><dt>Who</dt><dd>${esc(r.w)}</dd><dt>Department</dt><dd>${esc(r.d)} · ${esc(r.bu)}</dd><dt>Tool</dt><dd>${esc(r.tool)}</dd><dt>Evidence</dt><dd>${esc(r.v)}</dd><dt>Risk</dt><dd>${esc(r.r)}</dd>
    <dt>Data class</dt><dd>${SRC.live && SRC.writes && r.id ? `<select class="field" id="dDc" aria-label="Data classification">${DATACLASS.map(c => `<option${c === r.dc ? " selected" : ""}>${c}</option>`).join("")}</select>` : esc(r.dc) + (r.dc === "Not recorded" ? ` <span class="note" style="margin:0">(set in SharePoint)</span>` : "")}</dd>
    <dt>${isP ? "Next" : "Gate"}</dt><dd>${esc(r.x)}</dd></dl>
    <div class="tk-line" id="dTk"></div>
    <div class="actions">
      <button class="btn" id="dTicket" type="button">${TICKETS[r.n] ? "New incident" : "Create incident"}</button>
      <button class="btn ghost" id="dMove" type="button">${isP ? "Demote to Potential" : "Promote to Plausible"}</button>
      <button class="btn ghost" id="dJev" type="button">Copy Jev payload</button>
      <button class="btn ghost" id="dWho" type="button">More from ${esc(r.w.split(",")[0])}</button>
    </div>
    <p class="note">The Jev payload is the typed question set for TypeSafe's API. Running it needs an API key held server-side, which IXS does not have.</p>`;
  if (!wasOpen) lastFocus = src || document.activeElement;
  const srcT = src && src !== src.querySelector("h4,b,h3") && (src.querySelector("h4,b,h3") || null);
  $$(".uc.sel, .dcard.sel").forEach(x => x.classList.remove("sel"));
  if (src && src.classList && src.classList.contains("uc")) src.classList.add("sel");
  // drawer build: header slides in sharp from blur, field pairs fan in, buttons spring up, close button spins in
  const build = () => {
    if (reduced()) return;
    const A = (el, k, o) => el.animate(k, Object.assign({ easing: EASE, fill: "backwards" }, o));
    $$(":scope > .status, :scope > h2", d).forEach((el, i) => A(el, [{ opacity: 0, transform: "translateX(48px)", filter: "blur(8px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { duration: 620, delay: 110 + i * 80 }));
    $$(".tags .tag", d).forEach((el, i) => A(el, [{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "none" }], { duration: 480, delay: 280 + i * 60, easing: SPRING }));
    $$("dl > *", d).forEach((el, i) => A(el, [{ opacity: 0, transform: `translateX(${i % 2 ? 34 : -18}px)` }, { opacity: 1, transform: "none" }], { duration: 520, delay: 340 + (i >> 1) * 60 }));
    $$(".actions .btn", d).forEach((el, i) => A(el, [{ opacity: 0, transform: "translateY(18px) scale(.88)" }, { opacity: 1, transform: "none" }], { duration: 560, delay: 700 + i * 80, easing: SPRING }));
    $$(":scope > .note", d).forEach(el => A(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 920 }));
    A($(".close", d), [{ opacity: 0, transform: "rotate(-120deg) scale(.5)" }, { opacity: 1, transform: "none" }], { duration: 560, delay: 220, easing: SPRING });
  };
  // promote/demote re-renders in place: the status flips over and the fields refresh
  const swapIn = () => {
    if (reduced()) return;
    $$(":scope > .status", d).forEach(el => el.animate([{ opacity: 0, transform: "perspective(400px) rotateX(90deg)" }, { opacity: 1, transform: "none" }], { duration: 560, easing: SPRING }));
    $$("dl > dd", d).forEach((el, i) => el.animate([{ opacity: .2, filter: "blur(3px)" }, { opacity: 1, filter: "blur(0px)" }], { duration: 420, delay: i * 30, easing: EASE, fill: "backwards" }));
    $$(".actions .btn", d).forEach((el, i) => el.animate([{ transform: "scale(.92)" }, { transform: "none" }], { duration: 480, delay: 80 + i * 50, easing: SPRING }));
  };
  const show = instant => { d.classList.toggle("instant", !!instant); d.classList.add("on"); $("#scrim").classList.add("on"); d.setAttribute("aria-hidden", "false"); recede(); };
  if (src && !wasOpen && document.startViewTransition && !reduced()) {
    document.documentElement.dataset.dir = "none";
    src.style.viewTransitionName = "uc-card";
    if (srcT) srcT.style.viewTransitionName = "uc-focus";
    const vt = document.startViewTransition(() => {
      src.style.viewTransitionName = ""; if (srcT) srcT.style.viewTransitionName = "";
      d.style.viewTransitionName = "uc-card"; if (srcT) $("#dTitle").style.viewTransitionName = "uc-focus";
      show(true);
    });
    vt.ready.then(build, build); // build either way, even when the browser skips the transition
    vt.finished.finally(() => { d.style.viewTransitionName = ""; const t = $("#dTitle"); if (t) t.style.viewTransitionName = ""; d.classList.remove("instant"); }).catch(() => {}); // a skipped transition is not an error
  } else { show(false); if (!wasOpen) build(); else swapIn(); }
  $("#dClose").focus({ preventScroll: true });
  $("#dClose").onclick = closeDrawer;
  $("#dMove").onclick = () => { moveTo(r, isP ? "Q" : "P"); openDrawer(name); };
  const dc = $("#dDc");
  if (dc) dc.onchange = async () => {
    try { await api("PATCH", "/api/usecases/" + r.id, { DataClass: dc.value }); r.dc = dc.value; toast("Data class saved to SharePoint"); } catch (e) { dc.value = r.dc; toast("Save failed: " + e.message); }
  };
  $("#dJev").onclick = () => { const s = JSON.stringify(jevPayload(r), null, 2); (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => toast("Payload copied"), () => toast("Copy blocked by the browser")); };
  $("#dWho").onclick = () => { closeDrawer(); go("use-cases", { champ: r.w.split(",")[0].trim() }); };
  $("#dTicket").onclick = () => openTicket(r.n, $("#dTicket"));
  paintTicketLine(r.n);
}
function closeDrawer() {
  const d = $("#drawer"); if (!d.classList.contains("on")) return;
  // contents clear out to the right while the panel accelerates away
  if (!reduced()) $$(":scope > *", d).forEach((el, i) => el.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(30px)", filter: "blur(4px)" }], { duration: 200, delay: Math.min(i, 6) * 14, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" }));
  d.classList.remove("on", "instant"); $("#scrim").classList.remove("on"); d.setAttribute("aria-hidden", "true");
  recede();
  $$(".uc.sel").forEach(x => x.classList.remove("sel"));
  if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
}
$("#scrim").addEventListener("click", () => { if ($("#tk").classList.contains("on")) { closeTicket(); return; } closeDrawer(); closePal(); });

/* ---------- ServiceNow ticket from a use case ----------
   Runs through the viewer's own "ServiceNow IXS" claude.ai connector (the page's mcp capability), as the
   viewer, with their ServiceNow permissions. The connector cannot create incidents, so this opens a
   General IT Help Request (REQ + RITM). Every write is previewed first and needs a second, explicit click.
   Where the connector isn't reachable (the local hub, a viewer without it), the dialog builds text to
   paste into a Claude session that has the connector. */
const SN = "ServiceNow IXS", SN_AI_GROUP = "SNOW-ASG-AI_IT";
// Fulfiller groups a request can be routed to. Refreshed from ServiceNow when the connector answers;
// role-only groups (admins, CAB, approvers, problem roles) are left out because they don't work tickets.
let SN_GROUPS = ["SNOW-ASG-AI_IT", "SNOW-ASG-Applications", "SNOW-ASG-Customer_Portal", "SNOW-ASG-Cyber_Security", "SNOW-ASG-Data&BI", "SNOW-ASG-DBA",
  "SNOW-ASG-EDI", "SNOW-ASG-Epicor", "SNOW-ASG-GFX_IT", "SNOW-ASG-HR_HRIS", "SNOW-ASG-Infrastructure", "SNOW-ASG-LINE-X_IT", "SNOW-ASG-NetSuite",
  "SNOW-ASG-Operations", "SNOW-ASG-PMO_Demand_Management", "SNOW-ASG-ServiceNow_Platform", "SNOW-ASG-Service_Desk", "SNOW-ASG-Ujigami", "SNOW-ASG-UL_IT", "SNOW-ASG-VinTracker"];
const SN_ROLE_ONLY = /-(Admins|CAB|Contract_Managers|Finance|IXS_Fulfiller|Major_Incident_Management|Problem_Coordinators|Problem_Managers|Security_Admins)$/;
let snGroupsLoaded = false;
async function loadGroups() {
  if (snGroupsLoaded) return; const mcp = await getMcp(); if (!mcp) return;
  try {
    const res = await mcp.callTool(SN, "ixs_group_lookup", { search: "SNOW-ASG", include_members: "false", limit: 100 }, { cache: { staleTime: 300000, gcTime: 86400000 } });
    const d = snData(res), list = ((d && d.result && d.result.groups) || []).map(g => g.name).filter(n => n && !SN_ROLE_ONLY.test(n));
    if (list.length) { SN_GROUPS = list.sort((a, b) => (a === SN_AI_GROUP ? -1 : b === SN_AI_GROUP ? 1 : a.localeCompare(b))); snGroupsLoaded = true; }
  } catch (e) { /* keep the built-in list */ }
}
const groupLabel = g => g.replace(/^SNOW-ASG-/, "").replace(/_/g, " ");
const groupOptions = keep => (SN_GROUPS.includes(keep) ? SN_GROUPS : [keep].concat(SN_GROUPS)).map(x => `<option value="${esc(x)}"${x === keep ? " selected" : ""}>${esc(groupLabel(x))}${x === SN_AI_GROUP ? " (AI team, default)" : ""}</option>`).join("");
const groupHint = g => g === "SNOW-ASG-Service_Desk" ? "Requests already land on Service Desk, so no routing step is needed." : "ServiceNow lands the request on Service Desk. After approval, this page moves its task to " + groupLabel(g) + ".";
// The request form's AI category. ServiceNow has stored it both as its label and its value, so try both.
const SN_AI_CAT = ["A.I. IT", "a.i.it"];
const champNames = r => r.w.split(",").map(x => x.trim()).filter(Boolean);
let TICKETS = store.get("hub.tickets", {});
let mcpP = null;
const getMcp = () => mcpP || (mcpP = (window.claude && typeof window.claude.use === "function") ? window.claude.use("mcp").catch(() => null) : Promise.resolve(null));
getMcp();
function tkBadge(n) { return TICKETS[n] ? `<span class="tkn">${esc(TICKETS[n].inc || TICKETS[n].ritm || TICKETS[n].req || "")}</span>` : ""; }
const SN_FIX = {
  needs_reauth: "Your ServiceNow connection lapsed. Reconnect ServiceNow IXS in claude.ai Settings, Connectors, then try again.",
  server_not_connected: "ServiceNow IXS isn't connected on your account. Add it in claude.ai Settings, Connectors.",
  selection_required: "You have more than one ServiceNow IXS connector. Pick one in the prompt claude.ai shows, then try again.",
  not_in_manifest: "ServiceNow is turned off for this page. Turn it on from the page's Permissions menu.",
  blocked_by_policy: "Your organization's policy blocks this ServiceNow action for your account.",
  approval_required: "Your organization requires approval for this ServiceNow action, which pages can't ask for yet. File it in the ServiceNow portal.",
  not_granted: "This view can't reach your connectors.", capability_disabled: "This view can't reach your connectors.",
  consent_required: "You haven't allowed ServiceNow for this page. Click again to be asked."
};
const snMsg = e => (e && SN_FIX[e.code]) || (e && e.code === "tool_error" ? "ServiceNow said: " + (e.message || "the request was rejected") : (e && e.message) || "ServiceNow didn't answer.");
// The connector answers in Python-literal text ({'result': {...}, 'ok': True}), not JSON. Parse either.
function parsePy(src) {
  let i = 0;
  const ws = () => { while (i < src.length && /\s/.test(src[i])) i++; };
  const ESC = { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", '"': '"', "0": "\0" };
  function list(end) {
    const a = []; i++; ws();
    if (src[i] === end) { i++; return a; }
    for (;;) { a.push(val()); ws(); if (src[i] === ",") { i++; ws(); if (src[i] === end) { i++; return a; } continue; } if (src[i] === end) { i++; return a; } throw new Error("list"); }
  }
  function val() {
    ws(); const c = src[i];
    if (c === "{") {
      const o = {}; i++; ws();
      if (src[i] === "}") { i++; return o; }
      for (;;) {
        const k = val(); ws(); if (src[i] !== ":") throw new Error("colon"); i++;
        o[String(k)] = val(); ws();
        if (src[i] === ",") { i++; ws(); if (src[i] === "}") { i++; return o; } continue; }
        if (src[i] === "}") { i++; return o; }
        throw new Error("dict");
      }
    }
    if (c === "[") return list("]");
    if (c === "(") return list(")");
    if (c === "'" || c === '"' || ((c === "u" || c === "r" || c === "b") && (src[i + 1] === "'" || src[i + 1] === '"'))) {
      if (c !== "'" && c !== '"') i++;
      const q = src[i++]; let out = "";
      while (i < src.length && src[i] !== q) {
        if (src[i] === "\\") {
          const e = src[i + 1];
          if (e === "x") { out += String.fromCharCode(parseInt(src.substr(i + 2, 2), 16)); i += 4; continue; }
          if (e === "u") { out += String.fromCharCode(parseInt(src.substr(i + 2, 4), 16)); i += 6; continue; }
          out += e in ESC ? ESC[e] : e; i += 2; continue;
        }
        out += src[i++];
      }
      i++; return out;
    }
    const m = /^(True|False|None|null|true|false|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(src.slice(i));
    if (m) { i += m[1].length; const t = m[1]; return t === "True" || t === "true" ? true : t === "False" || t === "false" ? false : t === "None" || t === "null" ? null : +t; }
    throw new Error("value at " + i);
  }
  const v = val(); ws(); if (i < src.length) throw new Error("trailing"); return v;
}
// The tool's answer as data: payload when it's already an object, else its text parsed as JSON or Python literal
function snData(res) {
  let x = res && res.payload;
  if (x === undefined && res && Array.isArray(res.content)) x = res.content.filter(b => b.type === "text").map(b => b.text).join("\n");
  if (typeof x !== "string") return x;
  const t = x.trim();
  try { return JSON.parse(t); } catch (e) {}
  try { return parsePy(t); } catch (e) {}
  return x;
}
// Pull the confirmation value and ticket numbers out of whatever the tool returns, without assuming its layout
function findKey(o, re, depth = 0) {
  if (!o || typeof o !== "object" || depth > 6) return null;
  for (const [k, v] of Object.entries(o)) {
    if (re.test(k) && (typeof v === "string" || typeof v === "number") && String(v)) return String(v);
    const f = findKey(v, re, depth + 1); if (f) return f;
  }
  return null;
}
function findConfirmation(data) {
  const v = findKey(data, /confirm/i);
  if (v && !/^(true|false|yes|no|none|null|required)$/i.test(v) && v.length >= 4) return v;
  const m = JSON.stringify(data || "").match(/confirm(?:ation)?(?:[ _-]?(?:value|code|token))?\W{1,8}([A-Za-z0-9][A-Za-z0-9_.:-]{3,})/i);
  return m && !/^(true|false|required)$/i.test(m[1]) ? m[1] : null;
}
const findNum = (o, pre) => { const m = JSON.stringify(o || "").match(new RegExp("\\b" + pre + "\\d{6,}\\b")); return m ? m[0] : null; };
function flatRows(o, pre = "", out = [], depth = 0) {
  if (o === null || o === undefined || depth > 4) return out;
  if (typeof o !== "object") { out.push([pre || "result", String(o)]); return out; }
  if (Array.isArray(o)) { if (o.every(x => typeof x !== "object")) out.push([pre, o.join(", ")]); else o.forEach((x, i) => flatRows(x, pre + "[" + (i + 1) + "]", out, depth + 1)); return out; }
  Object.entries(o).forEach(([k, v]) => { if (/confirm/i.test(k) && typeof v === "string" && v.length >= 4) return; flatRows(v, pre ? pre + " / " + k : k, out, depth + 1); });
  return out;
}
const prettyKey = k => k.replace(/^result \/ /, "").replace(/_/g, " ");

const ROUTE_TOKEN = "{{group}}";
const withGroup = (txt, g) => txt.split(ROUTE_TOKEN).join(g);
function ticketFields(r) {
  const isP = status(r) === "P";
  const desc = ["AI Champion use case: " + r.n, "Champion: " + r.w, "Department: " + r.d + " (" + r.bu + ")",
    "Status: " + (isP ? "Plausible (working or doable now)" : "Potential (needs a build, link, or license)"),
    "Type: " + r.t.map(t => TYPE_LABEL[t]).join(", "), "Tool: " + r.tool, "Risk: " + r.r, "Data classification: " + (r.dc || "Not recorded"),
    (isP ? "Next step: " : "Gate: ") + r.x, "", "Please route to " + ROUTE_TOKEN + ".", "Filed from the AI Champion Hub."].join("\n");
  const just = "Evidence from the discovery session: " + r.v;
  const hi = riskBucket(r.r) === "High";
  return { group: SN_AI_GROUP, requested_for: champNames(r)[0] || "", request_description: desc.slice(0, 4000), business_justification: just.slice(0, 4000), urgency: hi ? "Medium" : "Low", category: SN_AI_CAT[0], best_time_to_reach_you: "" };
}
let tkState = null; // { r, src, preview, confirmation, busy, done }
async function openTicket(name, src) {
  const r = byName(name); if (!r) return;
  const m = $("#tk"), was = m.classList.contains("on");
  tkState = { r, src: src || document.activeElement, f: ticketFields(r), preview: null, confirmation: null, busy: false, done: null, err: null };
  m.classList.add("on"); $("#scrim").classList.add("on"); recede();
  const mcp = await getMcp();
  tkState.live = !!mcp;
  // On the local hub the proxy creates real incidents; elsewhere the connector files a request
  tkState.mode = SRC.proxy ? "incident" : "portal";
  tkState.f = incidentFields(r);
  paintIncident();
  if (mcp && !snGroupsLoaded) loadGroups().then(() => {
    if (!tkState || tkState.preview || tkState.done || tkState.busy) return;
    const g = $("#tkGrp"); if (g) g.innerHTML = groupOptions(tkState.f.group);
  });
  if (!was && !reduced()) {
    m.animate([{ opacity: 0, transform: "translate(-50%,-34px) scale(.9)", filter: "blur(10px)" }, { opacity: 1, transform: "translate(-50%,0) scale(1)", filter: "blur(0px)" }], { duration: 560, easing: SPRING });
    $$(".tk-body > *", m).forEach((el, i) => el.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: 120 + i * 45, easing: EASE, fill: "backwards" }));
  }
  const first = $("#tkFor", m); first && first.focus({ preventScroll: true });
}
/* ---------- incident mode (local hub only) ----------
   The local proxy (ai-champion-hub-api/server.py, /api/ticket) creates the incident with the Table API, under
   category Business Applications, in the chosen SNOW-ASG group, with the champion as caller. Preview first;
   the create call carries the confirmation the preview returned. Dry run until the proxy has ServiceNow credentials
   and SNOW_ALLOW_CREATE=1. */
const INC_CAT = "Business Applications";
// The original discovery session file for each champion (SharePoint, AI Champion Discovery Sessions folder).
// The local hub attaches the file itself; the shared page can't upload files, so it links it in the description.
const DISCOVERY = {
  "Aftermarket - Brent Ferguson": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7B3A83BD15-9293-44A8-93BB-7674383D1F1C%7D&file=AI_Champion_Discovery_Session_Template%20-%20Aftermarket%20-%20Brent%20Ferguson.docx&action=default&mobileredirect=true",
  "Business Development - Ben Dollar": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7B0B82491C-2027-49BC-9D0D-84D10819FDC5%7D&file=AI_Champion_Discovery_Session_Template%20-%20Business%20Development%20-%20Ben%20Dollar.docx&action=default&mobileredirect=true",
  "Engineering - Nate Shopbell": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7B44A07778-4E55-4638-AC85-820696AB3179%7D&file=AI_Champion_Discovery_Session_Template%20-%20Engineering%20-%20Nate%20Shopbell.docx&action=default&mobileredirect=true",
  "Finance - Theo Kyprianides": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7B0B80F555-82F4-4CCE-B1E4-3BD8546A9532%7D&file=AI_Champion_Discovery_Session_Template%20-%20Finance%20-%20Theo%20Kyprianides.docx&action=default&mobileredirect=true",
  "HR - Brandon Schachowskoy": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7BB5375EB6-8246-4725-A342-3A53108A37FC%7D&file=AI_Champion_Discovery_Session_Template%20-%20HR%20-%20Brandon%20Schachowskoy.docx&action=default&mobileredirect=true",
  "Health and Safety - Dominic - Sujeevan": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7B5799CB11-1545-403B-BACF-84F525F9DA0B%7D&file=AI_Champion_Discovery_Session_Template%20-%20Health%20and%20Safety%20-%20Dominic%20-%20Sujeevan.docx&action=default&mobileredirect=true",
  "Information Technology - Thomas Drawbaugh": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7B2B1339D4-8A3A-4F94-8A2F-07EABCEB8D44%7D&file=AI_Champion_Discovery_Session_Template%20-%20Information%20Technology%20-%20Thomas%20Drawbaugh.docx&action=default&mobileredirect=true",
  "LINE-X - Matt Walther": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7B1FBA21B9-C5AA-48A7-8A83-6E1C63DDE162%7D&file=AI_Champion_Discovery_Session_Template%20-%20LINE-X%20-%20Matt%20Walther.docx&action=default&mobileredirect=true",
  "Maintenance - Dave Smith": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7B092C8009-B4DD-4AF3-B18B-7F403045CF2B%7D&file=AI_Champion_Discovery_Session_Template%20-%20Maintenance%20-%20Dave%20Smith.docx&action=default&mobileredirect=true",
  "Mexico - Silvestre Lopez": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7BDA3EEE65-C6DC-4AC4-A4DC-713AFFEBCBDA%7D&file=AI_Champion_Discovery_Session_Template%20-%20Mexico%20-%20Silvestre%20Lopez.docx&action=default&mobileredirect=true",
  "PMO - Andrew and Sarah": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7BE21D7EDB-DF2B-4A24-9F3F-F282246CB886%7D&file=AI_Champion_Discovery_Session_Template%20-%20PMO%20-%20Andrew%20and%20Sarah.docx&action=default&mobileredirect=true",
  "Process Engineering Continuous Improvement - Sean OConnor": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7B3D230E8C-CC5F-44B0-879A-BE88C3B07073%7D&file=AI_Champion_Discovery_Session_Template%20-%20Process%20Engineering%20Continuous%20Improvement%20-%20Sean%20OConnor.docx&action=default&mobileredirect=true",
  "Program Management - Darcy Joudrey": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7BCBE56E5A-0979-4668-B4B5-FE473180F129%7D&file=AI_Champion_Discovery_Session_Template%20-%20Program%20Management%20-%20Darcy%20Joudrey.docx&action=default&mobileredirect=true",
  "Quality - Lenar Markous": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7B5F0FA382-FC9E-4A42-94AE-C0FF8CF194AC%7D&file=AI_Champion_Discovery_Session_Template%20-%20Quality%20-%20Lenar%20Markous.docx&action=default&mobileredirect=true",
  "Supply Chain - Jason Chen": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7B24FC32CB-42C1-4672-B4F8-D4A91EAAD012%7D&file=AI_Champion_Discovery_Session_Template%20-%20Supply%20Chain%20-%20Jason%20Chen.docx&action=default&mobileredirect=true",
  "Ultimate Linings - Darren Hull - Regina Salmon": "https://11302018.sharepoint.com/sites/AIProject/_layouts/15/Doc.aspx?sourcedoc=%7B837C1170-CE40-4D37-AED0-F3EEE03B9DCC%7D&file=AI_Champion_Discovery_Session_Template%20-%20Ultimate%20Linings%20-%20Darren%20Hull%20-%20Regina%20Salmon.docx&action=default&mobileredirect=true"
};
const normName = t => t.toLowerCase().replace(/[^a-z]/g, "");
function discoveryFor(r) {
  const labels = Object.keys(DISCOVERY), people = champNames(r);
  // the first champion listed owns the use case: last name, then first name, before trying the next person
  for (const who of people) {
    const last = normName(who.split(/\s+/).pop()), first = who.split(/\s+/)[0].toLowerCase().replace(/[^a-z]/g, "");
    let hit = labels.filter(l => last && normName(l).includes(last));
    if (hit.length !== 1) hit = labels.filter(l => first && new RegExp("\\b" + first + "\\b").test(l.toLowerCase()));
    if (hit.length === 1) return { label: hit[0], url: DISCOVERY[hit[0]] };
  }
  return null;
}
const SN_URL = "https://ixsihllc.service-now.com";
// A new incident form in ServiceNow with the fields filled in. Reference fields (group, caller) may not take from a URL,
// so the link step below sets the group through the connector once the incident exists.
function incidentFormUrl() {
  const b = incInput(), v = x => String(x || "").replace(/\^/g, " ");
  const desc = b.description.length > 1500 ? b.description.slice(0, 1500) + "\n[trimmed: use Copy details for the full text]" : b.description;
  const q = ["category=" + v(b.category), "subcategory=" + v(b.subcategory), "impact=" + b.impact, "urgency=" + b.urgency,
    "short_description=" + v(b.short_description), "description=" + v(desc), "assignment_group=" + v(b.assignment_group)].join("^");
  return SN_URL + "/incident.do?sys_id=-1&sysparm_query=" + encodeURIComponent(q);
}
function incCopyText() {
  const b = incInput();
  return ["Short description: " + b.short_description, "Category: " + b.category, "Subcategory: " + b.subcategory, "Assignment group: " + b.assignment_group,
    "Caller: " + (b.caller || "(you)"), "Impact: " + b.impact + "  Urgency: " + b.urgency, "", b.description].join("\n");
}
function incidentFields(r) {
  const base = ticketFields(r);
  return { attach: true, caller: base.requested_for, group: SN_AI_GROUP, subcategory: "Integration / Interface", impact: "3", urgency: riskBucket(r.r) === "High" ? "2" : "3",
    short_description: ("AI Champion use case: " + r.n).slice(0, 160), description: base.request_description };
}
function incInput() {
  const f = tkState.f;
  const disc = discoveryFor(tkState.r), portal = tkState.mode === "portal";
  const link = portal && f.attach && disc ? "\n\nOriginal discovery session (" + disc.label + "):\n" + disc.url : "";
  return { caller: f.caller.trim(), assignment_group: f.group, category: INC_CAT, subcategory: f.subcategory, impact: f.impact, urgency: f.urgency,
    short_description: f.short_description.trim(),
    description: (portal && f.caller.trim() ? "Caller (champion): " + f.caller.trim() + "\n" : "") + withGroup(f.description, f.group) + link,
    attach_discovery: !portal && !!f.attach, discovery_for: champNames(tkState.r) };
}
const LVL = [["1", "1 - High"], ["2", "2 - Medium"], ["3", "3 - Low"]];
function paintIncident() {
  const m = $("#tk"), t = tkState; if (!t) return;
  const f = t.f, lock = !!(t.preview || t.done || t.busy), dis = lock ? " disabled" : "";
  const sel = (id, opts, v) => `<select class="field" id="${id}"${dis}>${opts.map(([val, l]) => `<option value="${esc(val)}"${val === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const snow = SRC.snow || {};
  let foot;
  if (t.done) {
    foot = `<div class="tk-done"><span class="tk-check" aria-hidden="true"></span><div><b>${esc(t.done.number || "Incident created")}</b><p>${t.mode === "portal" ? "Linked to this use case." : "Created in ServiceNow."} ${esc(INC_CAT)} / ${esc(f.subcategory)}, ${esc(f.group)}.${t.done.att ? (t.done.att.ok ? " Attached " + esc(t.done.att.name) + "." : " The discovery file didn't attach (" + esc(t.done.att.reason || "HTTP " + t.done.att.status) + "); attach it by hand.") : ""}</p></div></div>
      ${t.linkMsg ? `<p class="tk-msg" role="status">${esc(t.linkMsg)}</p>` : ""}
      <div class="actions"><button class="btn ghost" id="tkClose2" type="button">Done</button></div>`;
  } else if (t.mode === "portal") {
    const ready = !!f.subcategory;
    foot = `${t.err ? `<p class="tk-msg err" role="alert">${esc(t.err)}</p>` : ""}
      <div class="tk-step"><b>1</b><div><p>Open a new incident in ServiceNow with these fields filled in, check it, and submit it there.</p>
        <div class="actions"><a class="btn${ready ? "" : " off"}" id="tkOpen" href="${ready ? esc(incidentFormUrl()) : "#"}" target="_blank" rel="noopener"${ready ? "" : ' aria-disabled="true"'}>Open in ServiceNow</a><button class="btn ghost" id="tkCopyInc" type="button">Copy details</button></div>
        ${ready ? "" : `<small class="tk-hint">Choose a subcategory first.</small>`}</div></div>
      <div class="tk-step"><b>2</b><div>${t.live && (t.waiting || PENDING[t.r.n]) && !t.linkPv ? `<p class="tk-wait"><span class="tk-spin" aria-hidden="true"></span>Waiting for the new incident. Submit it in ServiceNow and it links here on its own.</p>` : ""}<p>${t.live ? (t.autoLinked ? "Linked automatically. Check the changes below, then apply them." : "Or paste the incident number to link it now. The page then sets the category, subcategory and assignment group on it, with a preview first.") : "Paste the new incident number to link it here."}</p>
        <div class="tk-link"><input class="field" id="tkInc" placeholder="INC0012345" value="${esc(t.incNum || "")}"${t.busy || t.linkPv ? " disabled" : ""}><button class="btn ghost" id="tkLink" type="button"${t.busy || t.linkPv ? " disabled" : ""}>${t.busy ? "Checking..." : "Link incident"}</button></div>
        ${t.linkPv ? `<dl class="tk-pv">${t.linkPv.map(([k, v]) => `<div><dt>${esc(prettyKey(k))}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl><div class="actions"><button class="btn" id="tkLinkGo" type="button"${t.busy ? " disabled" : ""}>Apply to ${esc(t.incNum)}</button><button class="btn ghost" id="tkLinkNo" type="button"${t.busy ? " disabled" : ""}>Just link it</button></div>` : ""}
      </div></div>`;
  } else {
    foot = `${!snow.create ? `<p class="tk-msg">${snow.configured ? "Incident creation is switched off on the hub server (SNOW_ALLOW_CREATE)." : "The hub server has no ServiceNow account yet."} Preview runs as a dry run and creates nothing.</p>` : ""}
      ${t.err ? `<p class="tk-msg err" role="alert">${esc(t.err)}</p>` : ""}
      ${t.preview ? `<div class="tk-pvh"><b>${t.preview.dry ? "Dry run" : "ServiceNow preview"}</b><span>${t.preview.dry ? "Nothing would be created: " + esc(t.preview.reason || "") : "Nothing is created yet. Check it, then create."}</span></div><dl class="tk-pv">${t.preview.rows.map(([k, v, warn]) => `<div class="${warn ? "warn" : ""}"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
      <div class="actions">
        ${t.preview ? (t.preview.dry ? "" : `<button class="btn" id="tkCreate" type="button"${t.busy ? " disabled" : ""}>${t.busy ? "Creating..." : "Create incident"}</button>`) + `<button class="btn ghost" id="tkEdit" type="button"${t.busy ? " disabled" : ""}>Edit</button>`
          : `<button class="btn" id="tkPreview" type="button"${t.busy ? " disabled" : ""}>${t.busy ? "Checking..." : "Preview incident"}</button><button class="btn ghost" id="tkCancel" type="button">Cancel</button>`}
      </div>`;
  }
  m.innerHTML = `<button class="close" id="tkX" type="button" aria-label="Close">✕</button>
    <div class="tk-body">
      <div class="tk-head"><span class="tk-ico" aria-hidden="true"></span><div><h2 id="tkT">New ServiceNow incident</h2><p>${esc(t.r.n)}</p></div></div>
      <p class="note" style="margin:0">${t.mode === "portal" ? "Files an incident under " + esc(INC_CAT) + " in ServiceNow." : "Created from this hub's server under category " + esc(INC_CAT) + "."}</p>
      <label>Assignment group${sel("tkGrp", SN_GROUPS.map(g => [g, groupLabel(g) + (g === SN_AI_GROUP ? " (AI team, default)" : "")]), f.group)}</label>
      <div class="tk-grid">
        <label>Category<input class="field" value="${esc(INC_CAT)}" disabled></label>
        <label>Subcategory<select class="field" id="tkSub"${dis}><option value="">Choose a subcategory</option>${(SN_SUB[INC_CAT] || []).map(x => `<option value="${esc(x)}"${x === f.subcategory ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
        <label>Caller<input class="field" id="tkFor" list="tkForList" placeholder="Name or email" value="${esc(f.caller)}"${dis}><datalist id="tkForList">${champNames(t.r).map(n => `<option value="${esc(n)}">`).join("")}</datalist><small class="tk-hint">${t.mode === "portal" ? "The champion on this use case. On the ServiceNow form, change Caller from you to " + esc(f.caller || "the champion") + "." : "The champion on this use case. Matched to their ServiceNow user."}</small></label>
        <label>Impact${sel("tkImp", LVL, f.impact)}</label>
        <label>Urgency${sel("tkUrg", LVL, f.urgency)}<small class="tk-hint">Priority follows impact and urgency.</small></label>
      </div>
      <label>Short description<input class="field" id="tkShort" maxlength="160" value="${esc(f.short_description)}"${dis}></label>
      <label>Description<textarea class="field" id="tkDesc" rows="8" maxlength="8000"${dis}>${esc(withGroup(f.description, f.group))}</textarea></label>
      ${(() => { const d = discoveryFor(t.r); return `<label class="tk-check-row"><input type="checkbox" id="tkAttach"${f.attach && d ? " checked" : ""}${dis}${d ? "" : " disabled"}><span>${d ? (t.mode === "portal" ? "Link the original discovery session in the description" : "Attach the original discovery session") + `<small class="tk-hint">${esc(d.label)}.docx</small>` : "No discovery session file found for this champion"}</span></label>`; })()}
      <div class="tk-foot">${foot}</div>
    </div>`;
  const val = (id, k, ev = "input") => { const el = $("#" + id, m); if (el) el.addEventListener(ev, () => { t.f[k] = el.value; }); };
  { const a = $("#tkAttach", m); if (a) a.addEventListener("change", () => { t.f.attach = a.checked; const o = $("#tkOpen", m); if (o && t.f.subcategory) o.href = incidentFormUrl(); }); }
  val("tkFor", "caller"); val("tkShort", "short_description"); val("tkSub", "subcategory", "change"); val("tkImp", "impact", "change"); val("tkUrg", "urgency", "change");
  { const d = $("#tkDesc", m); if (d) d.addEventListener("input", () => { t.f.description = d.value.split(t.f.group).join(ROUTE_TOKEN); }); }
  { const g = $("#tkGrp", m); if (g) g.addEventListener("change", () => { t.f.group = g.value; const d = $("#tkDesc", m); if (d) d.value = withGroup(t.f.description, t.f.group); }); }
  const on = (id, fn) => { const el = $("#" + id, m); if (el) el.onclick = fn; };
  on("tkX", closeTicket); on("tkCancel", closeTicket); on("tkClose2", closeTicket);
  on("tkEdit", () => { t.preview = null; t.confirmation = null; t.err = null; paintIncident(); });
  on("tkPreview", incPreview); on("tkCreate", incCreate);
  if (t.mode === "portal") {
    ["tkSub", "tkGrp", "tkImp", "tkUrg"].forEach(id => { const el = $("#" + id, m); if (el) el.addEventListener("change", () => { t.err = null; paintIncident(); }); });
    ["tkFor", "tkShort", "tkDesc"].forEach(id => { const el = $("#" + id, m); if (el) el.addEventListener("change", () => { const a = $("#tkOpen", m); if (a && t.f.subcategory) a.href = incidentFormUrl(); }); });
    const a = $("#tkOpen", m); if (a) a.addEventListener("click", e => {
      if (!t.f.subcategory) { e.preventDefault(); t.err = "Choose a subcategory."; paintIncident(); return; }
      a.href = incidentFormUrl(); addPending(t.r.n, incInput()); t.waiting = true; setTimeout(paintIncident, 50);
    });
    on("tkCopyInc", () => (navigator.clipboard ? navigator.clipboard.writeText(incCopyText()) : Promise.reject()).then(() => toast("Incident details copied"), () => toast("Copy was blocked by the browser")));
    on("tkLink", incLink); on("tkLinkGo", () => incLinkApply(true)); on("tkLinkNo", () => incLinkApply(false));
    const i = $("#tkInc", m); if (i) i.addEventListener("input", () => { t.incNum = i.value.trim().toUpperCase(); });
  }
}
/* Auto-link: after "Open in ServiceNow", the page remembers what it sent and watches for the new incident
   (same short description, opened after the click). When it appears it is linked to the use case on its own.
   Linking only records the number in this browser; changing the incident still goes through preview and confirm. */
let PENDING = store.get("hub.pendingInc", {});
const PENDING_TTL = 24 * 3600 * 1000, utcStamp = ms => new Date(ms).toISOString().slice(0, 19).replace("T", " ");
function addPending(name, b) {
  PENDING[name] = { short: b.short_description, at: Date.now(), group: tkState.f.group, sub: tkState.f.subcategory };
  store.set("hub.pendingInc", PENDING);
  schedulePending(8000);
}
let pendT = 0, pendBusy = false;
function schedulePending(ms) { clearTimeout(pendT); if (Object.keys(PENDING).length) pendT = setTimeout(checkPending, ms); }
async function checkPending() {
  if (pendBusy) return;
  const now = Date.now();
  Object.keys(PENDING).forEach(n => { if (now - PENDING[n].at > PENDING_TTL || TICKETS[n] && TICKETS[n].at && TICKETS[n].linkedAt > PENDING[n].at) delete PENDING[n]; });
  store.set("hub.pendingInc", PENDING);
  const names = Object.keys(PENDING); if (!names.length) return;
  const mcp = await getMcp(); if (!mcp) return;
  if (document.visibilityState === "hidden") { schedulePending(20000); return; }
  pendBusy = true;
  for (const n of names) {
    const p = PENDING[n]; if (!p) continue;
    const since = p.at - 120000; // allow two minutes of clock skew between this machine and ServiceNow
    try {
      const lk = snData(await mcp.callTool(SN, "ixs_incident_lookup", { search: p.short.slice(0, 80), opened_after: utcStamp(since).slice(0, 10), active_only: "false", limit: 5 }, { cache: false }));
      const hit = ((lk && lk.result && lk.result.incidents) || [])
        .filter(i => i.short_description === p.short && Date.parse((i.opened_at || "").replace(" ", "T") + "Z") >= since)
        .sort((a, b) => (b.opened_at || "").localeCompare(a.opened_at || ""))[0];
      if (hit) autoLink(n, hit, p);
    } catch (e) {
      if (e && SN_FIX[e.code] && e.code !== "consent_required") { pendBusy = false; return; } // a lasting problem: stop until the next trigger
    }
  }
  pendBusy = false;
  schedulePending(15000);
}
function autoLink(n, inc, p) {
  delete PENDING[n]; store.set("hub.pendingInc", PENDING);
  TICKETS[n] = { inc: inc.number, group: p.group, at: new Date().toISOString().slice(0, 10), linkedAt: Date.now() };
  store.set("hub.tickets", TICKETS);
  toast("Linked " + inc.number + " to " + (n.length > 40 ? n.slice(0, 40) + "..." : n));
  refreshTkButtons(n); paintTicketLine(n);
  // if this use case's dialog is open, carry on to the classification and group preview
  const t = tkState;
  if (t && t.r && t.r.n === n && t.mode === "portal" && !t.done && !t.busy) { t.incNum = inc.number; t.autoLinked = true; paintIncident(); incLink(); }
}
addEventListener("focus", () => schedulePending(300));
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") schedulePending(300); });
schedulePending(1500);

// Step 2 in the shared page: check the incident exists, then preview setting its classification and group
async function incLink() {
  const t = tkState; if (!t || t.busy) return;
  const num = (t.incNum || "").trim().toUpperCase();
  if (!/^INC\d{7,10}$/.test(num)) { t.err = "Enter the incident number, like INC0012345."; paintIncident(); return; }
  t.incNum = num; t.err = null;
  const mcp = await getMcp();
  if (!mcp) { t.linkPv = null; return incLinkApply(false); }
  t.busy = true; paintIncident();
  try {
    const lk = snData(await mcp.callTool(SN, "ixs_incident_lookup", { number: num, active_only: "false" }, { cache: false }));
    const inc = ((lk && lk.result && lk.result.incidents) || [])[0];
    if (!inc) { t.err = num + " wasn't found in ServiceNow. Check the number."; }
    else {
      const want = { category: INC_CAT, subcategory: t.f.subcategory, assignment_group: t.f.group };
      const change = {};
      if (inc.category !== want.category) change.category = want.category;
      if (want.subcategory && inc.subcategory !== want.subcategory) change.subcategory = want.subcategory;
      if (inc.assignment_group !== want.assignment_group) change.assignment_group = want.assignment_group;
      t.incInfo = inc;
      if (!Object.keys(change).length) { t.linkPv = null; t.busy = false; return incLinkApply(false, "Already " + INC_CAT + ", with " + groupLabel(t.f.group) + "."); }
      const body = Object.assign({ number: num, preview: "true", work_notes: "Linked from the AI Champion Hub: " + t.r.n }, change);
      const pv = snData(await mcp.callTool(SN, "ixs_incident_update", { request_body: body }, { cache: false }));
      t.linkBody = body; t.linkConf = findConfirmation(pv);
      t.linkPv = [["incident", num + " (" + (inc.state || "") + ")"]].concat(Object.entries(change)).concat([["work note", body.work_notes]]);
    }
  } catch (e) { t.err = snMsg(e); }
  t.busy = false; paintIncident(); animPreview();
}
async function incLinkApply(apply, note) {
  const t = tkState; if (!t || t.busy) return;
  if (apply && t.linkBody) {
    t.busy = true; paintIncident();
    try {
      const mcp = await getMcp();
      const body = Object.assign({}, t.linkBody, { preview: "false" }); if (t.linkConf) body.confirmation = t.linkConf;
      await mcp.callTool(SN, "ixs_incident_update", { request_body: body }, { cache: false });
      note = t.incNum + " set to " + INC_CAT + (t.f.subcategory ? " / " + t.f.subcategory : "") + ", " + t.f.group + ".";
    } catch (e) {
      t.busy = false;
      t.err = (e && (e.code === "server_unavailable" || e.code === "upstream_error")) ? "ServiceNow didn't confirm the change. Check " + t.incNum + " before trying again." : snMsg(e);
      t.linkPv = null; paintIncident(); return;
    }
    t.busy = false;
  }
  t.done = { number: t.incNum }; t.linkMsg = note || (apply ? "" : "Linked without changing the incident.");
  delete PENDING[t.r.n]; store.set("hub.pendingInc", PENDING);
  TICKETS[t.r.n] = { inc: t.incNum, group: t.f.group, at: new Date().toISOString().slice(0, 10), linkedAt: Date.now() };
  store.set("hub.tickets", TICKETS);
  toast("Linked " + t.incNum);
  paintTicketLine(t.r.n); refreshTkButtons(t.r.n); paintIncident();
}
async function incPreview() {
  const t = tkState; if (!t || t.busy) return;
  const b = incInput();
  if (!b.subcategory) { t.err = "Choose a subcategory."; paintIncident(); const s = $("#tkSub"); s && s.focus(); return; }
  if (!b.short_description) { t.err = "Add a short description."; paintIncident(); return; }
  t.busy = true; t.err = null; paintIncident();
  try {
    const r = await api("POST", "/api/ticket", Object.assign({}, b, { preview: true }));
    const k = r.ticket || {};
    const rows = [["Category", k.category + " / " + k.subcategory], ["Assignment group", k.assignment_group], ["Impact / urgency", k.impact + " / " + k.urgency], ["Short description", k.short_description]];
    if (b.attach_discovery) rows.push(["Attachment", k.attachment || "None. " + (r.attachment_note || ""), !k.attachment]);
    if (r.dry_run) t.preview = { dry: true, reason: r.reason, rows: rows.concat([["Caller", k.caller || "(none)"]]) };
    else {
      rows.push(["Caller", r.caller_found ? r.caller_match : (k.caller || "(none)") + ". " + (r.caller_note || ""), !r.caller_found]);
      t.preview = { dry: false, rows }; t.confirmation = r.confirmation; t.sent = JSON.stringify(b);
    }
  } catch (e) { t.err = "The hub server refused it: " + e.message; }
  t.busy = false; paintIncident(); animPreview();
}
async function incCreate() {
  const t = tkState; if (!t || t.busy || !t.confirmation) return;
  const b = incInput();
  if (JSON.stringify(b) !== t.sent) { t.preview = null; t.err = "The form changed after the preview. Preview it again."; paintIncident(); return; }
  t.busy = true; t.err = null; paintIncident();
  try {
    const r = await api("POST", "/api/ticket", Object.assign({}, b, { confirmation: t.confirmation }));
    t.done = { number: r.number, att: r.attachment };
    TICKETS[t.r.n] = { inc: r.number, group: t.f.group, at: new Date().toISOString().slice(0, 10) };
    store.set("hub.tickets", TICKETS);
    toast("Created " + (r.number || "the incident"));
    paintTicketLine(t.r.n); refreshTkButtons(t.r.n);
  } catch (e) {
    // a timeout doesn't prove nothing was created: send them to check before trying again
    t.err = /confirmation/i.test(e.message) ? "The preview expired. Preview it again." : "ServiceNow didn't confirm (" + e.message + "). Check ServiceNow for the incident before trying again.";
    t.preview = null; t.confirmation = null;
  }
  t.busy = false; paintIncident();
  if (t.done && !reduced()) { const d = $(".tk-done", $("#tk")); d && d.animate([{ opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "none" }], { duration: 520, easing: SPRING }); }
}
async function openTicketRoute(name, src) {
  await openTicket(name, src);
  const tk = TICKETS[name]; if (!tkState || !tk) return;
  tkState.done = { ritm: tk.ritm, req: tk.req };
  tkState.f.group = tk.group || SN_AI_GROUP;
  paintTicket(); tkRoute();
}
function closeTicket() {
  const m = $("#tk"); if (!m.classList.contains("on")) return;
  if (tkState && tkState.busy) { toast("Waiting on ServiceNow. Hold on a moment."); return; }
  if (!reduced()) m.animate([{ opacity: 1, transform: "translate(-50%,0) scale(1)" }, { opacity: 0, transform: "translate(-50%,-14px) scale(.95)", filter: "blur(6px)" }], { duration: 200, easing: "cubic-bezier(.4,0,1,1)" });
  m.classList.remove("on");
  if (!$("#drawer").classList.contains("on") && !$("#pal").classList.contains("on")) $("#scrim").classList.remove("on");
  recede();
  const back = tkState && tkState.src; tkState = null;
  if (back && back.isConnected) back.focus({ preventScroll: true });
}
function tkInput() {
  const f = tkState.f;
  const body = { request_description: withGroup(f.request_description, f.group) };
  if (f.requested_for.trim()) body.requested_for = f.requested_for.trim();
  ["business_justification", "urgency", "category", "best_time_to_reach_you"].forEach(k => { if (f[k] && String(f[k]).trim()) body[k] = String(f[k]).trim(); });
  return body;
}
function paintTicket() {
  const m = $("#tk"), t = tkState; if (!t) return;
  const f = t.f, sel = (id, opts, v, lab) => `<select class="field" id="${id}" aria-label="${lab}">${opts.map(([val, l]) => `<option value="${val}"${val === v ? " selected" : ""}>${l}</option>`).join("")}</select>`;
  let foot;
  if (t.done) {
    foot = `<div class="tk-done"><span class="tk-check" aria-hidden="true"></span><div><b>Request filed</b><p>${esc([t.done.req, t.done.ritm].filter(Boolean).join(" / ") || "ServiceNow accepted it.")}. The requested-for person gets ServiceNow's email, and it may wait on their manager's approval.</p></div></div>
      <div class="tk-route"><p class="note" style="margin:0">Route the work to ${esc(groupLabel(t.f.group))}. That needs the request's fulfilment task, which ServiceNow creates after approval.</p><button class="btn ghost" id="tkRoute" type="button"${t.busy ? " disabled" : ""}>${t.routeMsg ? "Check again" : "Route to " + esc(groupLabel(t.f.group))}</button></div>
      ${t.routeMsg ? `<p class="tk-msg" role="status">${esc(t.routeMsg)}</p>` : ""}
      ${t.routePreview ? `<div class="tk-pv">${t.routePreview.map(([k, v]) => `<div><dt>${esc(prettyKey(k))}</dt><dd>${esc(v)}</dd></div>`).join("")}</div><div class="actions"><button class="btn" id="tkRouteGo" type="button"${t.busy ? " disabled" : ""}>Confirm routing</button></div>` : ""}
      <div class="actions"><button class="btn ghost" id="tkClose2" type="button">Done</button></div>`;
  } else if (!t.live) {
    foot = `<p class="note">ServiceNow isn't reachable from this view. Copy the request and paste it into a Claude session that has the ServiceNow IXS connector. Claude previews it and waits for your yes before filing.</p>
      <div class="actions"><button class="btn" id="tkCopy" type="button">Copy for Claude</button><button class="btn ghost" id="tkCancel" type="button">Cancel</button></div>`;
  } else {
    foot = `${t.err ? `<p class="tk-msg err" role="alert">${esc(t.err)}</p>` : ""}
      ${t.preview ? `<div class="tk-pvh"><b>ServiceNow preview</b><span>Nothing is filed yet. Check it, then submit.</span></div><dl class="tk-pv">${t.preview.map(([k, v]) => `<div class="${/warn/i.test(k) ? "warn" : ""}"><dt>${esc(prettyKey(k))}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
      <div class="actions">
        ${t.preview ? `<button class="btn" id="tkSubmit" type="button"${t.busy || !t.confirmation ? " disabled" : ""}>${t.busy ? "Filing..." : "Submit request"}</button><button class="btn ghost" id="tkEdit" type="button"${t.busy ? " disabled" : ""}>Edit</button>`
          : `<button class="btn" id="tkPreview" type="button"${t.busy ? " disabled" : ""}>${t.busy ? "Checking..." : "Preview in ServiceNow"}</button><button class="btn ghost" id="tkCancel" type="button">Cancel</button>`}
      </div>
      ${t.preview && !t.confirmation ? `<div class="actions"><button class="btn ghost" id="tkCopy" type="button">Copy for Claude</button></div><p class="tk-msg err">The preview came back without a confirmation value, so it can't be submitted from here. Use Copy for Claude below, or file it in the ServiceNow portal.</p>` : ""}`;
  }
  const lock = !!(t.preview || t.done || t.busy);
  m.innerHTML = `<button class="close" id="tkX" type="button" aria-label="Close">✕</button>
    <div class="tk-body">
      <div class="tk-head"><span class="tk-ico" aria-hidden="true"></span><div><h2 id="tkT">ServiceNow ticket</h2><p>${esc(t.r.n)}</p></div></div>
      <p class="note" style="margin:0">Opens a General IT Help Request${t.live ? " through your ServiceNow IXS connector, as you" : ""}. The connector can't open incidents; open the hub on its local server to create one.</p>
      <label>Assignment group<select class="field" id="tkGrp"${lock ? " disabled" : ""}>${groupOptions(f.group)}</select><small class="tk-hint" id="tkGrpHint">${esc(groupHint(f.group))}</small></label>
      <div class="tk-grid">
        <label>Requested for<input class="field" id="tkFor" list="tkForList" placeholder="Name or email. Blank means you" value="${esc(f.requested_for)}"${lock ? " disabled" : ""}><datalist id="tkForList">${champNames(t.r).map(n => `<option value="${esc(n)}">`).join("")}</datalist><small class="tk-hint">The champion on this use case. ServiceNow emails them, and their manager approves.</small></label>
        <label>Urgency${sel("tkUrg", [["Low", "Low"], ["Medium", "Medium"], ["High", "High"]], f.urgency, "Urgency").replace("<select", lock ? "<select disabled" : "<select")}</label>
        <label>Category<input class="field" id="tkCat" placeholder="A.I. IT" value="${esc(f.category)}"${lock ? " disabled" : ""}><small class="tk-hint">The request form's own category. A.I. IT for AI work.</small></label>
        <label>Best time to reach you${sel("tkBest", [["", "No preference"], ["Morning", "Morning"], ["Evening", "Evening"], ["Night", "Night"]], f.best_time_to_reach_you, "Best time").replace("<select", lock ? "<select disabled" : "<select")}</label>
      </div>
      <label>What is needed<textarea class="field" id="tkDesc" rows="8" maxlength="4000"${lock ? " disabled" : ""}>${esc(withGroup(f.request_description, f.group))}</textarea></label>
      <label>Business justification<textarea class="field" id="tkJust" rows="3" maxlength="4000"${lock ? " disabled" : ""}>${esc(f.business_justification)}</textarea></label>
      <div class="tk-foot">${foot}</div>
    </div>`;
  const bind = (id, k) => { const el = $("#" + id, m); if (el) el.addEventListener("input", () => { t.f[k] = el.value; }); };
  bind("tkFor", "requested_for"); bind("tkCat", "category"); { const d = $("#tkDesc", m); if (d) d.addEventListener("input", () => { t.f.request_description = d.value.split(t.f.group).join(ROUTE_TOKEN); }); }
  const gs = $("#tkGrp", m); if (gs) gs.addEventListener("change", () => {
    t.f.group = gs.value;
    const d = $("#tkDesc", m); if (d) d.value = withGroup(t.f.request_description, t.f.group);
    const hint = $("#tkGrpHint", m); if (hint) hint.textContent = groupHint(t.f.group);
  }); bind("tkJust", "business_justification");
  const sb = (id, k) => { const el = $("#" + id, m); if (el) el.addEventListener("change", () => { t.f[k] = el.value; }); };
  sb("tkUrg", "urgency"); sb("tkBest", "best_time_to_reach_you");
  const on = (id, fn) => { const el = $("#" + id, m); if (el) el.onclick = fn; };
  on("tkX", closeTicket); on("tkCancel", closeTicket); on("tkClose2", closeTicket);
  on("tkEdit", () => { t.preview = null; t.confirmation = null; t.err = null; paintTicket(); });
  on("tkPreview", tkPreview); on("tkSubmit", tkSubmit); on("tkCopy", tkCopy);
  on("tkRoute", tkRoute); on("tkRouteGo", tkRouteGo);
}
async function tkPreview() {
  const t = tkState; if (!t || t.busy) return;
  if (!t.f.request_description.trim()) { t.err = "Describe what is needed first."; paintTicket(); return; }
  t.busy = true; t.err = null; paintTicket();
  try {
    const mcp = await getMcp();
    const ask = () => mcp.callTool(SN, "ixs_request_create", { request_body: Object.assign(tkInput(), { preview: "true" }) }, { cache: false });
    let res;
    try { res = await ask(); }
    catch (e) {
      const alt = SN_AI_CAT.find(c => c !== t.f.category);
      if (!(e && e.code === "tool_error" && /categor/i.test(e.message || "") && SN_AI_CAT.includes(t.f.category) && alt)) throw e;
      t.f.category = alt; res = await ask();
    }
    const data = snData(res);
    t.preview = flatRows(data);
    t.confirmation = findConfirmation(data);
    t.sentInput = JSON.stringify(tkInput());
  } catch (e) { t.err = snMsg(e); }
  t.busy = false; paintTicket(); animPreview();
}
async function tkSubmit() {
  const t = tkState; if (!t || t.busy || !t.confirmation) return;
  if (JSON.stringify(tkInput()) !== t.sentInput) { t.preview = null; t.confirmation = null; t.err = "The form changed after the preview. Preview it again."; paintTicket(); return; }
  t.busy = true; t.err = null; paintTicket();
  try {
    const mcp = await getMcp();
    const res = await mcp.callTool(SN, "ixs_request_create", { request_body: Object.assign(tkInput(), { preview: "false", confirmation: t.confirmation }) }, { cache: false });
    const data = snData(res), ritm = findNum(data, "RITM"), req = findNum(data, "REQ");
    t.done = { ritm, req };
    TICKETS[t.r.n] = { ritm, req, group: t.f.group, at: new Date().toISOString().slice(0, 10) };
    store.set("hub.tickets", TICKETS);
    toast("Filed " + (ritm || req || "the request") + " in ServiceNow");
    paintTicketLine(t.r.n); refreshTkButtons(t.r.n);
  } catch (e) {
    // a timeout or upstream failure does not prove nothing was filed: never resubmit blindly
    t.err = (e && (e.code === "server_unavailable" || e.code === "upstream_error" || e.code === "cancelled"))
      ? "ServiceNow didn't confirm. It may or may not have filed. Check My Requests in the ServiceNow portal before submitting again."
      : snMsg(e);
    if (e && (e.code === "server_unavailable" || e.code === "upstream_error")) t.confirmation = null;
  }
  t.busy = false; paintTicket();
  if (t.done && !reduced()) { const d = $(".tk-done", $("#tk")); d && d.animate([{ opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "none" }], { duration: 520, easing: SPRING }); }
}
function animPreview() {
  if (reduced()) return;
  $$("#tk .tk-pv > div, #tk .tk-pvh, #tk .tk-msg", document).forEach((el, i) => el.animate([{ opacity: 0, transform: "translateX(-16px)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: i * 35, easing: EASE, fill: "backwards" }));
}
async function tkRoute() {
  const t = tkState; if (!t || !t.done || t.busy) return;
  const num = t.done.ritm || t.done.req; if (!num) { t.routeMsg = "No request number came back, so it can't be looked up from here."; paintTicket(); return; }
  t.busy = true; t.routeMsg = "Looking up the fulfilment task..."; t.routePreview = null; paintTicket();
  try {
    const mcp = await getMcp();
    const res = await mcp.callTool(SN, "ixs_request_lookup", { number: num }, { cache: false });
    const lk = snData(res), item = ((lk && lk.result && lk.result.requested_items) || [])[0];
    const task = item && (item.catalog_tasks || []).find(x => !/closed/i.test(String(x.state || "")));
    const taskNum = task && (task.number || findNum(task, "SCTASK"));
    if (!item) t.routeMsg = "ServiceNow didn't return " + num + " yet. Try again in a minute.";
    else if (!taskNum) t.routeMsg = num + " is " + (item.stage || item.state || "open") + (item.pending_approvers && item.pending_approvers.length ? ", waiting on approval" : "") + ". There's no fulfilment task to route yet. Check again after it's approved.";
    else {
      const pv = await mcp.callTool(SN, "ixs_catalog_task_update", { request_body: { number: taskNum, assignment_group: t.f.group, preview: "true" } }, { cache: false });
      const pvd = snData(pv);
      t.route = { taskNum, confirmation: findConfirmation(pvd) };
      t.routePreview = flatRows(pvd);
      t.routeMsg = "Preview for " + taskNum + ". Nothing has changed yet.";
    }
  } catch (e) { t.routeMsg = snMsg(e); }
  t.busy = false; paintTicket(); animPreview();
}
async function tkRouteGo() {
  const t = tkState; if (!t || !t.route || t.busy) return;
  t.busy = true; paintTicket();
  try {
    const mcp = await getMcp();
    const body = { number: t.route.taskNum, assignment_group: t.f.group, preview: "false" };
    if (t.route.confirmation) body.confirmation = t.route.confirmation;
    await mcp.callTool(SN, "ixs_catalog_task_update", { request_body: body }, { cache: false });
    t.routeMsg = t.route.taskNum + " is now assigned to " + t.f.group + "."; t.routePreview = null;
    toast("Routed to " + groupLabel(t.f.group));
  } catch (e) { t.routeMsg = (e && (e.code === "server_unavailable" || e.code === "upstream_error")) ? "ServiceNow didn't confirm the change. Check the task in the portal before trying again." : snMsg(e); t.routePreview = null; }
  t.busy = false; paintTicket();
}
function tkCopy() {
  const t = tkState; if (!t) return;
  const b = tkInput();
  const txt = "Open a ServiceNow General IT Help Request with the ServiceNow IXS connector (ixs_request_create).\n"
    + "1. Call it with preview=true first and show me who it is for and every answer. Wait for my yes before filing.\n"
    + "2. After it's filed, give me the REQ and RITM numbers. If a fulfilment task exists, preview assigning it to " + t.f.group + " (ixs_catalog_task_update) and wait for my yes.\n\n"
    + "Fields:\n" + Object.entries(b).map(([k, v]) => k + ":\n<<<\n" + v + "\n>>>").join("\n");
  (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast("Copied for Claude"), () => toast("Copy was blocked by the browser"));
}
function refreshTkButtons(n) {
  $$(`.tkb[data-tk="${CSS.escape(n)}"]`).forEach(b => { b.innerHTML = "Incident" + tkBadge(n); if (!reduced()) b.animate([{ transform: "scale(.8)" }, { transform: "none" }], { duration: 480, easing: SPRING }); });
  const dt = $("#dTicket"); if (dt) dt.textContent = "New incident";
}
// Drawer line: the request filed for this use case, with its live stage when the connector answers
async function paintTicketLine(n) {
  const el = $("#dTk"); if (!el) return;
  const tk = TICKETS[n];
  if (!tk && PENDING[n]) { el.innerHTML = `<span class="tk-spin" aria-hidden="true"></span><span>Waiting for the new incident in ServiceNow. It links here once it's submitted.</span>`; schedulePending(300); return; }
  if (!tk) { el.innerHTML = ""; return; }
  const num = tk.inc || tk.ritm || tk.req;
  el.innerHTML = `<span class="tk-ico sm" aria-hidden="true"></span><span><b>${esc(num || "Request filed")}</b> ${tk.inc ? "incident" : "filed"} ${esc(tk.at || "")}</span><span class="tk-stage" id="dTkS">${tk.inc && tk.group ? esc(groupLabel(tk.group)) : ""}</span>`;
  const mcp = await getMcp(); if (!mcp || !num || $("#dTk") !== el) return;
  if (tk.inc) {
    try {
      const lk = snData(await mcp.callTool(SN, "ixs_incident_lookup", { number: tk.inc, active_only: "false" }, { cache: { staleTime: 60000 } }));
      const inc = ((lk && lk.result && lk.result.incidents) || [])[0];
      const st = $("#dTkS"); if (st && inc) st.textContent = [inc.state, inc.priority, inc.assignment_group, inc.assigned_to].filter(Boolean).join(" · ");
    } catch (e) { const st = $("#dTkS"); if (st && SN_FIX[e && e.code]) st.textContent = "Status unavailable"; }
    return;
  }
  try {
    const res = await mcp.callTool(SN, "ixs_request_lookup", { number: num }, { cache: { staleTime: 60000 } });
    const lk = snData(res), item = ((lk && lk.result && lk.result.requested_items) || [])[0];
    const s = $("#dTkS"); if (s && item) s.textContent = [item.stage, item.assignment_group].filter(Boolean).join(" · ");
    const task = item && (item.catalog_tasks || []).find(x => !/closed/i.test(String(x.state || "")));
    const want = tk.group || SN_AI_GROUP;
    if (task && task.assignment_group !== want && $("#dTk") === el) {
      const b = document.createElement("button"); b.className = "btn ghost tk-go"; b.type = "button"; b.textContent = "Route to " + groupLabel(want);
      b.onclick = () => openTicketRoute(n, b); el.appendChild(b);
      if (!reduced()) b.animate([{ opacity: 0, transform: "scale(.8)" }, { opacity: 1, transform: "none" }], { duration: 480, easing: SPRING });
    } else if (task && $("#dTk") === el) { const ok = document.createElement("span"); ok.className = "tk-ok"; ok.textContent = "With " + groupLabel(want); el.appendChild(ok); }
  } catch (e) { const s = $("#dTkS"); if (s) s.textContent = e && SN_FIX[e.code] ? "Status unavailable" : ""; }
}

/* ---------- CHAMPIONS ---------- */
function champions(root) {
  root.innerHTML = pageHead("The", "champions", "One card per seat. Click a card to see their use cases.") + `<section class="grid people stagger">${CHAMPIONS.map((c, i) => {
    const mine = DATA.filter(r => r.w.includes(c.key));
    const [lab, cls] = READY[c.ready];
    return `<button class="card hover person" data-tilt="7" style="--i:${i}" data-k="${esc(c.key)}" type="button">
      <div class="av" style="background:${grad(c.name)}">${esc(initials(c.name))}</div>
      <h3>${esc(c.name)}</h3><div class="m">${esc(c.dept)} · ${esc(c.bu)}${c.date ? " · session " + new Date(c.date + "T00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : " · session date not recorded"}</div>
      <p class="hl">${esc(c.hl)}</p>
      <div style="display:flex;justify-content:space-between;align-items:center"><span class="status ${cls}"><i></i>${lab}</span><span class="m"><b style="color:var(--ink)" data-count="${mine.length}">0</b> use cases</span></div></button>`;
  }).join("")}</section><p class="note">Readiness is my read of each record. Silvestre's and Nate's records have no session date.</p>`;
  $$(".person", root).forEach(b => b.addEventListener("click", () => go("use-cases", { champ: b.dataset.k })));
}

/* ---------- CALENDAR ---------- */
let calMonth = new Date(2026, 8, 1), calSel = null;
function calendar(root) {
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (!calSel) calSel = EVENTS.some(e => e.d === iso(today)) ? iso(today) : "2026-09-30";
  root.innerHTML = pageHead("Program", "calendar", "Discovery sessions ran September 11 to 24. Four confirmations are due September 30. Launch is October 1.",
    `<div class="seg" id="cm" role="group" aria-label="Month"><button type="button" data-m="8" aria-pressed="${calMonth.getMonth() === 8}">September</button><button type="button" data-m="9" aria-pressed="${calMonth.getMonth() === 9}">October</button></div>`) + `
  <section class="grid cal"><article class="card"><div class="cal-grid" id="cg"></div></article><article class="card" id="cs"></article></section>`;
  function draw(slide, swap) {
    const y = calMonth.getFullYear(), m = calMonth.getMonth(), first = new Date(y, m, 1), start = first.getDay(), dim = new Date(y, m + 1, 0).getDate();
    let h = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => `<div class="dow">${d}</div>`).join("");
    for (let i = 0; i < start; i++) h += `<div></div>`;
    for (let d = 1; d <= dim; d++) {
      const key = iso(new Date(y, m, d)), ev = EVENTS.filter(e => e.d === key);
      h += `<button class="day${key === iso(today) ? " today" : ""}${key === calSel ? " sel" : ""}" data-d="${key}" type="button" aria-label="${key}${ev.length ? ", " + ev.length + " events" : ""}"><span class="dn">${d}</span>${ev.slice(0, 2).map(e => `<span class="dot ${e.k}">${esc(e.t.replace(/^Sessions?: /, ""))}</span>`).join("")}</button>`;
    }
    $("#cg", root).innerHTML = h;
    $$(".day", root).forEach(b => b.addEventListener("click", () => { if (calSel === b.dataset.d) return; calSel = b.dataset.d; draw(0, true); }));
    if (slide && !reduced()) $("#cg", root).animate([{ opacity: 0, transform: `translateX(${slide * 40}px)` }, { opacity: 1, transform: "none" }], { duration: 420, easing: EASE });
    const ev = EVENTS.filter(e => e.d === calSel);
    const dd = new Date(calSel + "T00:00");
    $("#cs", root).innerHTML = `<h2>${dd.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</h2><p class="sub">${ev.length ? ev.length + " on the calendar" : "Nothing scheduled"}</p><div class="sched">${ev.map(e => `<div class="ev"><div class="d"><b>${dd.getDate()}</b><span>${dd.toLocaleString("en-US", { month: "short" })}</span></div><div><div class="tt">${esc(e.t)}</div><div class="ss">${esc(e.s || "")}</div>${e.k === "ss" ? avatars(PEOPLE.filter(p => p.date === e.d), 6) : e.k === "mt" ? avatars(PEOPLE, 6) : ""}</div></div>`).join("")}</div>
      <p class="note">Legend: blue sessions, amber deadline, green launch, indigo meeting. Click a face to see that champion's use cases.</p>`;
    if (swap && !reduced()) $$(".ev,h2,.sub", $("#cs", root)).forEach((el, i) => el.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 340, delay: i * 45, easing: EASE, fill: "backwards" }));
  }
  draw();
  $("#cs", root).addEventListener("click", e => { const a = e.target.closest("[data-champ]"); if (a) go("use-cases", { champ: a.dataset.champ }); });
  $("#cm", root).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const nm = +b.dataset.m; if (nm === calMonth.getMonth()) return; const dir = nm > calMonth.getMonth() ? 1 : -1; calMonth = new Date(2026, nm, 1); $$("#cm button", root).forEach(x => x.setAttribute("aria-pressed", x === b)); draw(dir); });
}

/* ---------- VALUE ---------- */
function value(root) {
  root.innerHTML = pageHead("Where the", "value is", "Before and after, in each champion's own words. Bars are scaled to their estimates, not measured.") + `
  <section class="grid twocol">
    <article class="card"><h2>Measured wins</h2><p class="sub">Self-reported time savings</p><div class="ba">${BA.map((b, i) => `<div><div class="who"><b>${esc(b.who)}</b><span>${esc(b.task)}</span></div>
      <div class="tr b"><i style="width:100%;animation-delay:${i * 90}ms"></i></div><small>Before: ${esc(b.before)}</small>
      <div class="tr a"><i style="width:${b.pct}%;animation-delay:${i * 90 + 250}ms"></i></div><small>After: ${esc(b.after)}</small></div>`).join("")}</div></article>
    <div class="grid" style="align-content:start">
      <article class="card"><h2>Biggest unbuilt opportunities</h2><p class="sub">The numbers worth chasing next</p>
        <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:18px">${OPPS.map(o => `<div><div class="big-n"><span data-count="${o.n}">0</span></div><div style="font-size:12px;color:var(--muted)">${o.u}</div><div style="font-weight:600;margin-top:4px">${o.l}</div><div style="font-size:12px;color:var(--muted)">${o.s}</div></div>`).join("")}</div></article>
      <article class="card"><h2>Where AI went wrong</h2><p class="sub">Copy these into training</p><ul class="clean">${LESSONS.map(([a, b]) => `<li><div><b>${esc(a)}.</b> ${esc(b)}</div></li>`).join("")}</ul></article>
    </div>
  </section>`;
}

/* ---------- GOVERNANCE ---------- */
function governance(root) {
  const counts = RISK_ORDER.map(b => [b, DATA.filter(r => riskBucket(r.r) === b).length]);
  const total = DATA.length, C = 2 * Math.PI * 62;
  let off = 0;
  const arcs = counts.map(([b, n]) => { const len = n / total * C, el = `<circle cx="85" cy="85" r="62" stroke="${RISK_COLOR[b]}" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" data-b="${b}" data-len="${len}"><title>${b}: ${n}</title></circle>`; off += len; return el; }).join("");
  const list = (arr, key) => arr.map(([id, t]) => `<li class="${checks[id] ? "done" : ""}"><button class="check" role="checkbox" aria-checked="${!!checks[id]}" aria-label="Mark done" data-id="${id}" type="button"><svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg></button><span>${esc(t)}</span></li>`).join("");
  root.innerHTML = pageHead("Governance", "& blockers", "Flags for Cybersecurity, and blockers that route to the AI team. Tick items off as they close. Ticks save in this browser.") + `
  <section class="grid twocol">
    <article class="card"><h2>Risk mix</h2><p class="sub">Click a slice to open those use cases</p>
      <div class="donut-wrap"><div class="donut-box"><svg viewBox="0 0 170 170" role="img" aria-label="Risk distribution">${arcs}</svg><div class="donut-c" aria-hidden="true"><b id="dcN">${total}</b><span id="dcL">use cases</span></div></div>
      <div class="dl-leg">${counts.map(([b, n]) => `<button type="button" class="lg-row" data-b="${b}"><i style="background:${RISK_COLOR[b]}"></i><span>${b}</span><b>${n}</b></button>`).join("")}</div></div>
      <p class="note">Risk is the champion's stated tier, bucketed. HR and safety items are High by program policy.</p></article>
    <article class="card"><h2>High risk and unclassified</h2><p class="sub">${DATA.filter(r => riskBucket(r.r) === "High" && r.dc === "Not recorded").length} use cases need a data classification first</p>
      <ul class="clean">${DATA.filter(r => riskBucket(r.r) === "High" && r.dc === "Not recorded").map(r => `<li><div><button class="chip" data-open="${esc(r.n)}" type="button">${esc(r.n)}</button> <span class="note" style="margin:0">${esc(r.d)}</span></div></li>`).join("") || "<li>Everything rated High has a classification.</li>"}</ul></article>
    <article class="card"><h2>Flags for Talena</h2><p class="sub" id="fp"></p><ul class="clean" id="fl">${list(FLAGS)}</ul></article>
    <article class="card"><h2>Blockers for the AI team</h2><p class="sub" id="bp"></p><ul class="clean" id="bl">${list(BLOCKERS)}</ul></article>
  </section>`;
  if (!reduced()) $$("circle[data-len]", root).forEach((c, i) => { const len = +c.dataset.len; c.animate([{ strokeDasharray: `0 ${C}` }, { strokeDasharray: `${len} ${C - len}` }], { duration: 900, delay: 150 + i * 110, easing: EASE, fill: "backwards" }); });
  const svg = $(".donut-box svg", root);
  const lit = b => {
    svg.classList.toggle("has-act", !!b);
    $$("circle[data-b]", root).forEach(c => c.classList.toggle("act", c.dataset.b === b));
    $$(".lg-row", root).forEach(r => r.classList.toggle("act", r.dataset.b === b));
    const n = b ? counts.find(([k]) => k === b)[1] : total;
    tick($("#dcN", root), n); $("#dcL", root).textContent = b ? b.toLowerCase() : "use cases";
  };
  $$("circle[data-b], .lg-row", root).forEach(el => {
    el.addEventListener("pointerenter", () => lit(el.dataset.b)); el.addEventListener("focus", () => lit(el.dataset.b));
    el.addEventListener("pointerleave", () => lit(null)); el.addEventListener("blur", () => lit(null));
  });
  const prog = () => {
    const f = FLAGS.filter(([id]) => checks[id]).length, b = BLOCKERS.filter(([id]) => checks[id]).length;
    $("#fp", root).textContent = `${f} of ${FLAGS.length} closed`; $("#bp", root).textContent = `${b} of ${BLOCKERS.length} closed`;
  };
  prog();
  root.addEventListener("click", e => {
    const c = e.target.closest(".check");
    if (c) { const id = c.dataset.id; checks[id] = !checks[id]; store.set("hub.checks", checks); c.setAttribute("aria-checked", !!checks[id]); c.closest("li").classList.toggle("done", !!checks[id]); prog(); return; }
    const s = e.target.closest("circle[data-b], .lg-row"); if (s) { go("use-cases", { risk: s.dataset.b }); return; }
    const o = e.target.closest("[data-open]"); if (o) openDrawer(o.dataset.open, o);
  });
}

/* ---------- FOLLOW-UPS ---------- */
let fuFilter = "open";
function followupsPage(root) {
  const canWrite = SRC.live && SRC.writes;
  root.innerHTML = pageHead("Follow-up", "tracker", "Every action the session records assign to someone. Due dates appear only where a record states one.",
    `<div class="seg" id="fuF" role="group" aria-label="Filter">${[["open", "Open"], ["overdue", "Overdue"], ["done", "Done"], ["all", "All"]].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${fuFilter === v}">${l}</button>`).join("")}</div>`) + `
  <section class="grid main-grid">
    <article class="card"><div id="fuList"></div></article>
    <article class="card"><h2>Add a follow-up</h2><p class="sub">${canWrite ? "Saves to the Champion Follow-ups list." : "Writes are off, so this form is disabled."}</p>
      <form id="fuForm" class="grid" style="gap:10px"${canWrite ? "" : " inert"}>
        <input class="field" name="n" placeholder="What needs to happen" aria-label="Action" required maxlength="200">
        <input class="field" name="o" placeholder="Owner" aria-label="Owner" maxlength="100">
        <input class="field" name="due" type="date" aria-label="Due date">
        <input class="field" name="rel" placeholder="Related champion or use case" aria-label="Related" maxlength="200">
        <button class="btn" type="submit"${canWrite ? "" : " disabled"}>Add follow-up</button>
      </form></article>
  </section>`;
  const list = $("#fuList", root);
  function draw() {
    const rows = FOLLOWUPS.filter(f => fuFilter === "all" || (fuFilter === "done" ? fuDone(f) : fuFilter === "overdue" ? overdue(f) : !fuDone(f)))
      .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
    list.innerHTML = rows.length ? `<table class="list-table"><thead><tr><th></th><th>Action</th><th>Owner</th><th>Due</th></tr></thead><tbody>${rows.map(f => {
      const d = f.due ? new Date(f.due + "T00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "No date";
      return `<tr><td><button class="check" role="checkbox" aria-checked="${fuDone(f)}" aria-label="Mark done" data-k="${esc(f.id || f.n)}" type="button"><svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg></button></td>
        <td class="${fuDone(f) ? "done" : ""}"><b>${esc(f.n)}</b><div style="color:var(--muted);font-size:12.5px">${esc(f.rel)}</div></td><td>${esc(f.o)}</td>
        <td style="white-space:nowrap${overdue(f) ? ";color:var(--bad);font-weight:700" : ""}">${d}${overdue(f) ? " · overdue" : ""}</td></tr>`;
    }).join("")}</tbody></table>` : `<p class="note">Nothing here.</p>`;
  }
  draw();
  $("#fuF", root).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; fuFilter = b.dataset.v; $$("#fuF button", root).forEach(x => x.setAttribute("aria-pressed", x === b)); draw(); });
  list.addEventListener("click", async e => {
    const c = e.target.closest(".check"); if (!c) return;
    const f = FOLLOWUPS.find(x => String(x.id || x.n) === c.dataset.k); if (!f) return;
    if (f.id && canWrite) {
      const next = fuDone(f) ? "Open" : "Done";
      try { await api("PATCH", "/api/followups/" + f.id, { Status: next }); f.st = next; toast("Saved to SharePoint"); } catch (er) { toast("Save failed: " + er.message); }
    } else { checks["fu:" + f.n] = !checks["fu:" + f.n]; store.set("hub.checks", checks); }
    draw();
  });
  $("#fuForm", root).addEventListener("submit", async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try { const r = await api("POST", "/api/followups", fd); FOLLOWUPS.push({ id: r.id, n: fd.n, o: fd.o, due: fd.due, rel: fd.rel, st: "Open" }); e.target.reset(); toast("Added to SharePoint"); draw(); } catch (er) { toast("Save failed: " + er.message); }
  });
}

/* ---------- INTAKE: builds a ServiceNow incident for SNOW-ASG-AI_IT ---------- */
const SNOW_GROUP = "SNOW-ASG-AI_IT";
// Active incident categories on the IXS instance, as returned by the ServiceNow connector on 2026-10-01.
const SN_SUB = {
  "Account & Access": ["Account Lockout", "Application Access", "MFA / Authentication"],
  "Business Applications": ["Access / Permissions", "Dashboard / Report", "Data Issue", "Error / Functionality", "Integration / Interface", "Other", "Output / Forms", "Performance / Availability"],
  "End-User Software": ["Exchange / Mailbox", "Office Desktop Apps", "OneDrive", "Other Software", "Outlook", "SharePoint", "Teams", "Web Browser", "Windows OS"],
  "General": ["Other"],
  "Hardware": ["Desktop/Laptop", "Docking Station", "Meeting Room Technology", "Mobile Device", "Monitor", "Other", "Peripheral", "Scanner", "UPS"],
  "Infrastructure": ["Backup & Recovery", "Cloud Services", "Database", "Server", "Storage / File Share", "Virtualization"],
  "Network": ["DNS / DHCP / IP", "LAN/WAN", "Network Hardware (Switch/Router)", "Other", "VPN", "Wi-Fi"],
  "Printer": ["Label Printer", "Network Printer / MFP", "Print Queue / Driver"],
  "Security": ["Antivirus / Endpoint Protection", "Malware", "Phishing / Suspicious Email", "Unauthorized Access / Data Loss"],
  "Telephony": ["Desk Phone", "Softphone", "Voicemail"]
};
const SN_CATEGORY = Object.keys(SN_SUB).map(c => [c, c]);
const subDefault = c => (SN_SUB[c] || []).includes("Other") ? "Other" : (SN_SUB[c] || [""])[0];
const subOptions = c => (SN_SUB[c] || []).map(s => `<option value="${esc(s)}"${s === subDefault(c) ? " selected" : ""}>${esc(s)}</option>`).join("");
const SN_LEVEL = [["1", "1 - High"], ["2", "2 - Medium"], ["3", "3 - Low"]];
function ticketFrom(fd) {
  const g = k => String(fd.get(k) || "").trim();
  const lines = [
    ["Champion(s)", g("w")], ["Department", g("d")], ["Business unit", g("bu")], ["Approved tool", g("tool")],
    ["Status", g("s") === "P" ? "Plausible (working today)" : "Potential (idea)"], ["Build type", fd.getAll("t").map(t => TYPE_LABEL[t]).join(", ")],
    ["Data classification", g("dc")], ["Risk (champion's view)", g("r")], ["Evidence or pain point", g("v")], ["Next step or gate", g("x")]
  ].filter(([, v]) => v && v !== "Not recorded");
  const head = g("description");
  const description = (head ? head + "\n\n" : "") + "--- AI Champion intake details ---\n" + lines.map(([k, v]) => k + ": " + v).join("\n") + "\n\nSubmitted via AI Champion Hub";
  const short = g("short");
  return {
    caller: g("caller"), short_description: short ? (/^AI Champion/i.test(short) ? short : "AI Champion intake: " + short) : "",
    category: g("category"), subcategory: g("subcategory"), impact: g("impact"), urgency: g("urgency"), assignment_group: SNOW_GROUP, description
  };
}
function intakePage(root) {
  const depts = [...new Set(DATA.map(r => r.d))].sort();
  const mode = SRC.snow && SRC.snow.create ? "live" : "copy";
  const lab = { live: "Create incident", copy: "Copy ticket text" }[mode];
  const note = { live: `Creates a real incident in ServiceNow, assigned to ${SNOW_GROUP}.`, copy: "Step 1: copy this and file it in ServiceNow. The Claude connector cannot create incidents." }[mode];
  const sel = (name, opts, def) => `<select class="field" name="${name}" style="width:100%;margin-top:6px">${opts.map(([v, l]) => `<option value="${v}"${v === def ? " selected" : ""}>${l}</option>`).join("")}</select>`;
  const STEPS = ["Incident", "Champion details", "Review & file", "Hand off to Claude"];
  root.innerHTML = pageHead("Request an", "AI ticket", "Four short steps. Fields follow the ServiceNow incident form, and anything ServiceNow has no field for goes into the description.") + `
  <section class="grid main-grid" style="align-items:start">
  <div class="card wiz">
    <ol class="stepper" id="stepper" aria-label="Intake steps">${STEPS.map((st, i) => `<li data-i="${i}"><button type="button" data-go="${i}"${i ? " disabled" : ""}><span class="num"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg><em>${i + 1}</em></span><span class="sl">${st}</span></button></li>`).join("")}<li class="track" aria-hidden="true"><i id="trackFill"></i></li></ol>
    <form id="inForm">
    <fieldset class="step" data-step="0"><legend class="sr">Incident</legend>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px">
      <label>Caller (work email)<input class="field" name="caller" type="email" required maxlength="160" placeholder="name@ixscoatings.com" style="width:100%;margin-top:6px"></label>
      <label>Assignment group<input class="field" value="${SNOW_GROUP}" readonly aria-readonly="true" style="width:100%;margin-top:6px"></label>
      <label>Category${sel("category", SN_CATEGORY, "Business Applications")}</label>
      <label>Subcategory<select class="field" name="subcategory" id="subSel" style="width:100%;margin-top:6px">${subOptions("Business Applications")}</select></label>
      <label>Impact${sel("impact", SN_LEVEL, "3")}</label>
      <label>Urgency${sel("urgency", SN_LEVEL, "3")}</label>
    </div>
    <label>Short description<input class="field" name="short" required maxlength="140" placeholder="Use case or request in one line" style="width:100%;margin-top:6px"></label>
    <label>Description<textarea class="field" name="description" rows="4" maxlength="4000" style="width:100%;height:auto;padding:10px 14px;margin-top:6px" placeholder="What do you need from the AI IT team?"></textarea></label>
    </fieldset>
    <fieldset class="step" data-step="1" hidden><legend class="sr">Champion details</legend>
    <p class="sub" style="margin:0">ServiceNow has no fields for these, so they go into the description.</p>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px">
      <label>Champion(s)<input class="field" name="w" maxlength="200" style="width:100%;margin-top:6px"></label>
      <label>Department<input class="field" name="d" list="deptL" maxlength="100" style="width:100%;margin-top:6px"><datalist id="deptL">${depts.map(d => `<option value="${esc(d)}">`).join("")}</datalist></label>
      <label>Business unit${sel("bu", [["GFX", "GFX"], ["LINE-X", "LINE-X"], ["Ultimate Linings", "Ultimate Linings"]], "GFX")}</label>
      <label>Approved tool<input class="field" name="tool" maxlength="200" placeholder="Copilot or Claude Enterprise" style="width:100%;margin-top:6px"></label>
      <label>Status${sel("s", [["Q", "Potential (idea)"], ["P", "Plausible (working)"]], "Q")}</label>
      <label>Data classification${sel("dc", DATACLASS.map(c => [c, c]), "Not recorded")}</label>
    </div>
    <fieldset style="border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin:0"><legend style="font-size:13px;color:var(--muted)">What it takes to build</legend>
      <div style="display:flex;gap:14px;flex-wrap:wrap">${TYPES.map(t => `<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="t" value="${t}">${TYPE_LABEL[t]}</label>`).join("")}</div></fieldset>
    <label>Risk, as the champion sees it<input class="field" name="r" maxlength="100" placeholder="Low, Medium, High. HR, legal, safety, and compliance default to High" style="width:100%;margin-top:6px"></label>
    <label>Evidence or pain point<textarea class="field" name="v" rows="3" maxlength="1000" style="width:100%;height:auto;padding:10px 14px;margin-top:6px" placeholder="Hours today, what changed, or what hurts"></textarea></label>
    <label>Next step or gate<textarea class="field" name="x" rows="2" maxlength="1000" style="width:100%;height:auto;padding:10px 14px;margin-top:6px"></textarea></label>
    </fieldset>
    <fieldset class="step" data-step="2" hidden><legend class="sr">Review and file</legend>
      <h2>Review and file</h2>
      <p class="sub" style="margin:0">Check the preview. ${mode === "live" ? "Then create the incident." : "Then copy the ticket and file it in ServiceNow."}</p>
      <div id="cf" class="actions"><button class="btn" id="go" type="button">${lab}</button></div>
      <p class="note" id="res" style="margin:0">${note}</p>
    </fieldset>
    <fieldset class="step" data-step="3" hidden><legend class="sr">Hand off to Claude</legend>
      <h2>Hand off to Claude</h2>
      <p class="sub" style="margin:0">Paste the incident number, then copy the request into a Claude session with the ServiceNow connector. Claude previews every change and waits for your yes.</p>
      <label>Incident number<input class="field" id="inc" placeholder="INC0012345" maxlength="14" autocomplete="off" style="width:100%;margin-top:6px"></label>
      <div class="actions"><button class="btn" id="cl" type="button">Copy for Claude</button></div>
      <p class="note" id="clnote" style="margin:0"></p>
    </fieldset>
    </form>
    <div class="wiz-nav"><button class="btn ghost" id="wBack" type="button" disabled>Back</button><span class="note" id="wCount" style="margin:0"></span><button class="btn" id="wNext" type="button">Next</button></div>
  </div>
  <aside class="card" style="position:sticky;top:84px"><h2>Ticket preview</h2><p class="sub">What ServiceNow will receive, live as you type</p>
    <dl id="pv" class="pv"></dl></aside></section>`;
  const form = $("#inForm", root), pv = $("#pv", root), res = $("#res", root), cf = $("#cf", root);
  const view = () => {
    const t = ticketFrom(new FormData(form));
    const rows = [["Caller", t.caller], ["Assignment group", t.assignment_group], ["Category", t.category], ["Subcategory", t.subcategory], ["Impact", (SN_LEVEL.find(c => c[0] === t.impact) || [])[1]], ["Urgency", (SN_LEVEL.find(c => c[0] === t.urgency) || [])[1]], ["Short description", t.short_description]];
    pv.innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v || "Not set")}</dd>`).join("") + `<dt>Description</dt><dd><pre>${esc(t.description)}</pre></dd>`;
    return t;
  };
  function resetBtn() { cf.innerHTML = `<button class="btn" id="go" type="button">${lab}</button>`; $("#go", root).addEventListener("click", onGo); }
  form.addEventListener("input", e => {
    if (e.target.name === "category") $("#subSel", root).innerHTML = subOptions(e.target.value);
    resetBtn(); view();
  });
  form.addEventListener("submit", e => e.preventDefault());
  view();

  /* wizard flow */
  const steps = $$(".step", root);
  let step = 0, reached = 0;
  function paintStepper() {
    $$("#stepper li[data-i]", root).forEach((li, i) => {
      li.classList.toggle("done", i < step); li.classList.toggle("cur", i === step);
      const b = li.querySelector("button"); b.disabled = i > reached;
      if (i === step) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
    });
    $("#trackFill", root).style.transform = `scaleX(${step / (STEPS.length - 1)})`;
    $("#wBack", root).disabled = step === 0;
    $("#wNext", root).hidden = step === STEPS.length - 1;
    $("#wCount", root).textContent = `Step ${step + 1} of ${STEPS.length}`;
  }
  function goStep(n, force) {
    if (n === step || n < 0 || n >= STEPS.length) return;
    if (n > step && !force) for (const el of $$("input,select,textarea", steps[step])) if (!el.checkValidity()) { el.reportValidity(); return; }
    const dir = n > step ? 1 : -1, to = steps[n];
    steps[step].hidden = true; to.hidden = false;
    if (!reduced()) $$(":scope > *", to).forEach((el, i) => el.animate([{ opacity: 0, transform: `translateX(${dir * 34}px)` }, { opacity: 1, transform: "none" }], { duration: 400, delay: i * 35, easing: EASE, fill: "backwards" }));
    step = n; reached = Math.max(reached, n);
    paintStepper();
    const first = to.querySelector("input:not([readonly]),select,textarea,.btn"); if (first) first.focus({ preventScroll: true });
  }
  function ensureValid() {
    const bad = $$("input,select,textarea", form).find(el => !el.checkValidity());
    if (!bad) return true;
    goStep(steps.indexOf(bad.closest(".step")), true);
    setTimeout(() => bad.reportValidity(), 60);
    return false;
  }
  $("#wNext", root).addEventListener("click", () => goStep(step + 1));
  $("#wBack", root).addEventListener("click", () => goStep(step - 1));
  $("#stepper", root).addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (b && !b.disabled) goStep(+b.dataset.go, +b.dataset.go < step); });
  paintStepper();
  async function send(t) {
    if (mode === "copy") {
      const txt = `Assignment group: ${t.assignment_group}\nCaller: ${t.caller}\nCategory: ${t.category}\nSubcategory: ${t.subcategory}\nImpact: ${t.impact}\nUrgency: ${t.urgency}\nShort description: ${t.short_description}\n\n${t.description}`;
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => { res.textContent = "Ticket text copied. Nothing was created."; toast("Copied"); }, () => { res.textContent = "Copy was blocked by the browser."; });
      return;
    }
    try {
      const pv = await api("POST", "/api/ticket", Object.assign({}, t, { preview: true }));
      const r = pv.dry_run ? pv : await api("POST", "/api/ticket", Object.assign({}, t, { confirmation: pv.confirmation }));
      res.innerHTML = r.dry_run ? `Dry run: nothing was created (${esc(r.reason)}). The preview above is exactly what would be sent.` : `Created <b>${esc(r.number || "incident")}</b> in ServiceNow, assigned to ${SNOW_GROUP}.`;
      toast(r.dry_run ? "Dry run only" : "Incident created");
      if (!r.dry_run) form.reset();
    } catch (e) { res.textContent = "ServiceNow request failed: " + e.message; }
    resetBtn();
  }
  function onGo() {
    if (!ensureValid()) return;
    const t = view();
    if (mode === "live") {
      cf.innerHTML = `<span style="font-size:13px;flex-basis:100%">Create this incident, assigned to ${SNOW_GROUP}?</span><button class="btn" id="yes" type="button">Yes, create it</button><button class="btn ghost" id="no" type="button">Cancel</button>`;
      $("#yes", root).addEventListener("click", () => send(t));
      $("#no", root).addEventListener("click", resetBtn);
      return;
    }
    send(t);
  }
  $("#go", root).addEventListener("click", onGo);

  /* Step 2: request for Claude's ServiceNow connector (updates an existing incident; it cannot create one or edit the description) */
  $("#cl", root).addEventListener("click", () => {
    const num = $("#inc", root).value.trim().toUpperCase(), note = $("#clnote", root);
    if (!/^INC\d{7,10}$/.test(num)) { note.textContent = "Enter the incident number first, like INC0012345."; $("#inc", root).focus(); return; }
    if (!ensureValid()) return;
    const t = view();
    const lvl = v => (SN_LEVEL.find(c => c[0] === v) || [])[1] || v;
    let wn = "AI Champion intake (added from the AI Champion Hub)\n"
      + "Caller: " + t.caller + "\nRequested impact: " + lvl(t.impact) + "\nRequested urgency: " + lvl(t.urgency) + "\nShort description: " + t.short_description + "\n\n" + t.description;
    let cut = "";
    if (wn.length > 4000) { wn = wn.slice(0, 3980) + "\n[trimmed to 4000]"; cut = " The work note was trimmed to the 4000-character limit."; }
    const txt = "Update ServiceNow incident " + num + " with the ServiceNow connector.\n"
      + "1. Call ixs_incident_update with preview=true first and show me every planned change. Wait for my yes before writing.\n"
      + "2. Set assignment_group to " + SNOW_GROUP + ".\n"
      + "3. Set category to \"" + t.category + "\" and subcategory to \"" + t.subcategory + "\". If either is rejected, show me the valid values.\n"
      + "4. Add this as an internal work note (work_notes). Do NOT post a customer-visible comment, and do not change state or priority.\n\n"
      + "Work note text:\n<<<\n" + wn + "\n>>>";
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(
      () => { note.textContent = "Copied. Paste it into a Claude session with the ServiceNow connector." + cut; toast("Copied for Claude"); },
      () => { note.textContent = "Copy was blocked by the browser."; });
  });
}

/* ---------- command palette ---------- */
const PAGES = [["dashboard", "Dashboard"], ["use-cases", "Use Cases"], ["champions", "Champions"], ["calendar", "Calendar"], ["follow-ups", "Follow-ups"], ["intake", "Intake"], ["value", "Value"], ["governance", "Governance"]];
let palIdx = 0, palItems = [];
function openPal() {
  const p = $("#pal"), was = p.classList.contains("on");
  p.classList.add("on"); $("#scrim").classList.add("on"); recede();
  const i = $("#palIn"); i.value = ""; drawPal(was ? 0 : 1); i.focus();
  if (!was && !reduced()) p.animate([{ opacity: 0, transform: "translate(-50%,-34px) scale(.88)", filter: "blur(10px)" }, { opacity: 1, transform: "translate(-50%,0) scale(1)", filter: "blur(0px)" }], { duration: 560, easing: SPRING });
}
function closePal() {
  const p = $("#pal"); if (!p.classList.contains("on")) return;
  if (!reduced()) p.animate([{ opacity: 1, transform: "translate(-50%,0) scale(1)", filter: "blur(0px)" }, { opacity: 0, transform: "translate(-50%,-14px) scale(.94)", filter: "blur(6px)" }], { duration: 200, easing: "cubic-bezier(.4,0,1,1)" });
  p.classList.remove("on"); if (!$("#drawer").classList.contains("on")) $("#scrim").classList.remove("on");
  recede();
}
function drawPal(opening) {
  const q = $("#palIn").value.trim().toLowerCase();
  palItems = [
    ...PAGES.filter(([, l]) => !q || l.toLowerCase().includes(q)).map(([p, l]) => ({ l: "Go to " + l, s: "Page", f: () => go(p) })),
    ...DATA.filter(r => q && (r.n + " " + r.w + " " + r.d).toLowerCase().includes(q)).slice(0, 8).map(r => ({ l: r.n, s: r.d, f: () => openDrawer(r.n) })),
    ...(!q || /anim|motion|effect/.test(q) ? [{ l: "Cycle animations: system, on, off", s: "Setting", f: () => $("#motionBtn").click() }] : [])
  ];
  palIdx = 0;
  $("#palList").innerHTML = palItems.map((it, i) => `<li><button type="button" data-i="${i}" class="${i === 0 ? "act" : ""}"><span>${esc(it.l)}</span><small>${esc(it.s)}</small></button></li>`).join("") || `<li><small style="padding:12px;display:block">No matches</small></li>`;
  if (!reduced()) $$("#palList li").slice(0, 10).forEach((li, i) => li.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }],
    { duration: opening ? 420 : 260, delay: (opening ? 140 : 0) + i * (opening ? 38 : 18), easing: EASE, fill: "backwards" }));
}
function runPal(i) { const it = palItems[i]; if (!it) return; closePal(); it.f(); }
$("#palBtn").addEventListener("click", openPal);
$("#palIn").addEventListener("input", () => drawPal(0));
$("#palList").addEventListener("click", e => { const b = e.target.closest("button"); if (b) runPal(+b.dataset.i); });
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openPal(); return; }
  if (e.key === "Escape") { if (tourAt >= 0) { tour(-1); return; } if ($("#tk").classList.contains("on")) { closeTicket(); return; } if (!$("#menu").hidden) { closeMenu(); $("#menuBtn").focus(); return; } closePal(); closeDrawer(); return; }
  if ($("#pal").classList.contains("on")) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); palIdx = (palIdx + (e.key === "ArrowDown" ? 1 : -1) + palItems.length) % Math.max(1, palItems.length);
      $$("#palList button").forEach((b, i) => b.classList.toggle("act", i === palIdx));
    }
    if (e.key === "Enter") { e.preventDefault(); runPal(palIdx); }
  }
});

/* ---------- collapsed page menu (narrow widths) ---------- */
function openMenu() {
  const m = $("#menu"), b = $("#menuBtn"); if (!m) return;
  m.hidden = false; b.setAttribute("aria-expanded", "true"); b.classList.add("open");
  void m.offsetWidth; // commit the hidden state so the open transition runs
  m.classList.add("on");
  if (!reduced()) $$("a", m).forEach((a, i) => a.animate([{ opacity: 0, transform: "translateX(18px)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: 40 + i * 30, easing: EASE, fill: "backwards" }));
  const cur = $('#menu a[aria-current="page"]') || $("#menu a"); cur && cur.focus({ preventScroll: true });
}
function closeMenu() {
  const m = $("#menu"), b = $("#menuBtn"); if (!m || m.hidden) return;
  m.classList.remove("on"); b.setAttribute("aria-expanded", "false"); b.classList.remove("open");
  setTimeout(() => { if (!m.classList.contains("on")) m.hidden = true; }, 220);
}
$("#menuBtn").addEventListener("click", () => ($("#menu").hidden ? openMenu() : closeMenu()));
document.addEventListener("click", e => { if (!$("#menu").hidden && !e.target.closest("#menu, #menuBtn")) closeMenu(); });

/* ---------- theme ---------- */
const root = document.documentElement;
const savedTheme = store.get("hub.theme", null);
if (savedTheme) root.setAttribute("data-theme", savedTheme);
$("#themeBtn").addEventListener("click", () => {
  const dark = root.getAttribute("data-theme") === "dark" || (!root.getAttribute("data-theme") && matchMedia("(prefers-color-scheme: dark)").matches);
  const next = dark ? "light" : "dark";
  const apply = () => { root.setAttribute("data-theme", next); store.set("hub.theme", next); };
  root.dataset.dir = "none";
  if (document.startViewTransition && !reduced()) { const vt = document.startViewTransition(apply); vt.ready.catch(() => {}); vt.finished.catch(() => {}); } else apply();
});

$("#motionBtn").addEventListener("click", () => { const m = store.get("hub.motion", ""); setMotion(m === "" ? "on" : m === "on" ? "off" : ""); });
paintMotion();
if (!reduced()) {
  const tb = $(".topbar");
  tb.animate([{ opacity: 0, transform: "translateY(-14px) scale(.99)" }, { opacity: 1, transform: "none" }], { duration: 600, easing: EASE, fill: "backwards" });
  $$(".nav a, .tools > *", tb).forEach((el, i) => el.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 400, delay: 180 + i * 35, easing: EASE, fill: "backwards" }));
}
loadRemote().then(render);
requestAnimationFrame(movePill);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => syncSegs());
if (document.fonts && document.fonts.ready) document.fonts.ready.then(movePill);
})();
