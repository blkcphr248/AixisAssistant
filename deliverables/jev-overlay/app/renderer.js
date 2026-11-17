"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const panel = $("panel"), thread = $("thread"), history = $("history"), list = $("history-list");
  const input = $("input"), statusEl = $("status"), note = $("delete-note");
  const LABEL = { answer: "Answer", find_files: "Find files", find_messages: "Mail & chats", send_or_share_request: "Share a file", clarify: "Unclear" };
  let conversationId = null, busy = false, streaming = false, assistantEl = null, raw = "", timer = null, t0 = 0;
  let view = "chat", armedDelete = false, lastRoute = null, lastNotice = null, stripEl = null, lastFiles = null;

  // ---------- tiny markdown: escape first, then add a few safe tags ----------
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inline = (s) => esc(s).replace(/`([^`\n]+)`/g, "<code>$1</code>").replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  function md(src) {
    return src.split("```").map((part, i) => {
      if (i % 2) return `<pre><code>${esc(part.replace(/^[^\n]*\n/, ""))}</code></pre>`;
      return part.split(/\n{2,}/).map((block) => {
        const lines = block.split("\n").filter((l) => l.trim());
        if (!lines.length) return "";
        if (lines.every((l) => /^\s*[-*]\s+/.test(l))) return "<ul>" + lines.map((l) => `<li>${inline(l.replace(/^\s*[-*]\s+/, ""))}</li>`).join("") + "</ul>";
        return `<p>${lines.map(inline).join("<br>")}</p>`;
      }).join("");
    }).join("");
  }

  // ---------- layout ----------
  const reportHeight = () => window.overlay.setHeight(panel.offsetHeight + 2);
  new ResizeObserver(reportHeight).observe(panel);
  function autosize() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 140) + "px"; }
  const scrollEnd = () => { thread.scrollTop = thread.scrollHeight; };
  const setStatus = (t) => { statusEl.textContent = t || ""; };

  function addMsg(role, text) {
    const el = document.createElement("div");
    el.className = "msg " + role;
    if (role === "assistant") el.innerHTML = md(text); else el.textContent = text;
    thread.appendChild(el); scrollEnd();
    return el;
  }
  function render() { if (assistantEl) { assistantEl.classList.remove("pending"); assistantEl.innerHTML = md(raw); scrollEnd(); } }
  let rafPending = false;
  const renderSoon = () => { if (!rafPending) { rafPending = true; requestAnimationFrame(() => { rafPending = false; render(); }); } };

  function button(label, onClick, cls) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label; if (cls) b.className = cls;
    b.addEventListener("click", () => { onClick(b); });
    return b;
  }
  function lockButtons(el) { el?.querySelectorAll("button").forEach((b) => { b.disabled = true; }); }

  // ---------- chat ----------
  // ---------- screenshot chip ----------
  const chip = $("shot-chip");
  let hasShot = false;
  function showShot(r) {
    if (!r || r.error) { setStatus(r?.error ? "Screenshot failed: " + r.error : ""); return; }
    hasShot = true; $("shot-img").src = r.thumb; chip.hidden = false;
    $("shot-meta").textContent = `${r.w}×${r.h}. Goes to Claude only, not to Jev. Press Enter to ask about it.`;
    setStatus(""); input.focus(); reportHeight();
  }
  function hideShot() { hasShot = false; chip.hidden = true; $("shot-img").removeAttribute("src"); reportHeight(); }
  async function takeShot() { setStatus("Capturing…"); const r = await window.overlay.captureShot(); showShot(r); return r; }
  $("btn-shot").addEventListener("click", takeShot);
  $("shot-remove").addEventListener("click", async () => { await window.overlay.clearShot(); hideShot(); });
  window.overlay.onShotReady(showShot);

  async function submit(textArg) {
    if (busy) return null;
    const text = (textArg ?? input.value).trim();
    if (!text && !hasShot) return null;
    showView("chat");
    input.value = ""; autosize();
    lockButtons(stripEl); lockButtons(thread.querySelector(".notice:last-child"));
    addMsg("user", (hasShot ? "[screenshot attached] " : "") + (text || "What is on my screen?"));
    busy = true; raw = ""; lastRoute = null; lastNotice = null; stripEl = null; lastFiles = null; lastMsgs = null;
    setStatus("Asking Jev…");
    const r = await window.overlay.send(conversationId, text);
    if (r?.conversationId) conversationId = r.conversationId;
    await new Promise((res) => setTimeout(res, 60)); // the route event can land just after the invoke reply
    if (r?.error === "busy") { busy = false; setStatus("Still working on the last one."); }
    return { conversationId, response: raw, route: lastRoute, notice: lastNotice, files: lastFiles, msgs: lastMsgs };
  }

  async function choose(intent, fromEl) {
    lockButtons(fromEl);
    busy = true;
    setStatus("");
    await window.overlay.choose(intent);
    await new Promise((res) => setTimeout(res, 60));
    return { response: raw, route: lastRoute, notice: lastNotice, files: lastFiles };
  }

  function renderRoute(e) {
    lastRoute = e;
    const d = e.decision;
    const el = document.createElement("div");
    el.className = "strip" + (d.action === "auto" ? "" : " attention");
    const label = document.createElement("span");
    label.className = "strip-label";
    if (e.error) label.textContent = `${d.reason}. Pick one:`;
    else if (d.action === "auto" && e.effective && e.effective !== e.intent) label.textContent = `Jev: ${LABEL[e.intent]} ${e.prob.toFixed(2)}, treated as ${LABEL[e.effective]} (${d.reason}) · ${e.ms} ms`;
    else if (d.action === "auto") label.textContent = `Jev: ${LABEL[e.intent]} ${e.prob.toFixed(2)} · ${e.ms} ms`;
    else label.textContent = `Jev: ${LABEL[e.intent]} ${e.prob.toFixed(2)} · ${d.reason}`;
    el.append(label);
    if (d.action === "choose") {
      d.offer.forEach((i) => el.append(button(LABEL[i], (b) => choose(i, el))));
    } else if (d.action === "confirm") {
      d.offer.forEach((i) => el.append(button(`Continue as: ${LABEL[i]}`, () => choose(i, el))));
      el.append(button("Cancel", () => choose("cancel", el)));
    } else {
      const over = document.createElement("span"); over.className = "strip-over"; over.textContent = "Override:";
      el.append(over);
      ["answer", "find_files", "find_messages", "send_or_share_request"].filter((i) => i !== (e.effective || e.intent)).forEach((i) => el.append(button(LABEL[i], () => choose(i, el))));
    }
    thread.appendChild(el); stripEl = el; scrollEnd();
    if (d.action !== "auto") { busy = false; setStatus(""); }
    else setStatus("");
  }

  function renderNotice(e) {
    lastNotice = { intent: e.intent, text: e.text };
    const el = document.createElement("div");
    el.className = "msg notice";
    const t = document.createElement("div"); t.textContent = e.text; el.append(t);
    (e.offer || []).forEach((i) => el.append(button(i === "answer" ? "Ask Claude anyway" : LABEL[i], () => choose(i, el))));
    thread.appendChild(el); scrollEnd();
    clearInterval(timer); streaming = false; busy = false; setStatus("");
  }

  // ---------- file cards ----------
  const fmtSize = (kb) => (kb >= 1024 ? (kb / 1024).toFixed(1) + " MB" : Math.max(kb, 1) + " KB");
  const fmtDate = (ms) => (ms ? new Date(ms).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }) : "date unknown");

  function card(h) {
    const el = document.createElement("div");
    el.className = "card"; el.draggable = true; el.dataset.id = h.id;
    el.title = "Drag into a Teams chat or an Outlook message to attach";
    el.addEventListener("dragstart", (ev) => { ev.preventDefault(); window.overlay.dragFile(h.id); });
    const badge = document.createElement("div"); badge.className = "badge"; badge.textContent = (h.ext || "file").slice(0, 4).toUpperCase();
    const body = document.createElement("div"); body.className = "card-body";
    const name = document.createElement("div"); name.className = "card-name"; name.textContent = h.name;
    const folder = document.createElement("div"); folder.className = "card-folder"; folder.title = h.folder;
    folder.textContent = h.folder.length > 64 ? "…" + h.folder.slice(-63) : h.folder;   // keep the end of the path, it is the useful part
    const meta = document.createElement("div"); meta.className = "card-meta";
    meta.textContent = [h.source, fmtDate(h.modifiedMs), fmtSize(h.sizeKb)].join(" · ") + (h.copies ? ` · +${h.copies} other cop${h.copies === 1 ? "y" : "ies"}` : "");
    const bar = document.createElement("div"); bar.className = "bar"; bar.title = `Match ${Math.round(h.score * 100)}%`;
    const fill = document.createElement("div"); fill.className = "fill"; fill.style.width = Math.round(h.score * 100) + "%"; bar.append(fill);
    const actions = document.createElement("div"); actions.className = "card-actions";
    for (const [label, action, done] of [["Open", "open", "Opened"], ["Reveal", "reveal", "Shown"], ["Copy path", "copy", "Copied"], ["Draft email", "draft", "Draft open: drag this card in"]]) {
      const b = button(label, async () => {
        const r = await window.overlay.fileAction(h.id, action);
        b.textContent = r?.ok ? done : (r?.error || "Failed");
        if (!r?.ok) b.title = r?.error || "";
        setTimeout(() => { b.textContent = label; }, action === "draft" ? 5000 : 2200);
      });
      b.setAttribute("aria-label", `${label}: ${h.name}`);
      actions.append(b);
    }
    body.append(name, folder, meta, bar, actions);
    el.append(badge, body);
    return el;
  }

  function renderFiles(e) {
    lastFiles = { count: e.hits.length, hidden: e.hidden, names: e.hits.slice(0, 5).map((h) => h.name), ids: e.hits.map((h) => h.id), ms: e.ms, jevUsed: e.jevUsed };
    const wrap = document.createElement("div"); wrap.className = "files";
    const head = document.createElement("div"); head.className = "files-head";
    head.textContent = e.hits.length
      ? `${e.hits.length} match${e.hits.length === 1 ? "" : "es"} for ${e.keywords.join(", ")} · ${(e.ms / 1000).toFixed(1)} s${e.jevUsed ? " · ranked by Jev" : ""}`
      : `No matches for ${e.keywords.join(", ") || "that request"}`;
    wrap.append(head);
    if (e.share && e.hits.length) { const s = document.createElement("div"); s.className = "files-note"; s.textContent = "To send one: drag its card into the Teams chat or the Outlook message. This app never sends."; wrap.append(s); }
    for (const n of e.notes || []) { const s = document.createElement("div"); s.className = "files-note"; s.textContent = n; wrap.append(s); }
    if (e.hidden) { const s = document.createElement("div"); s.className = "files-note"; s.textContent = `${e.hidden} matching file${e.hidden === 1 ? " was" : "s were"} hidden by the sensitive-file rule.`; wrap.append(s); }
    const SHOW = 5, extra = [];
    e.hits.forEach((h, i) => { const c = card(h); if (i >= SHOW) { c.hidden = true; extra.push(c); } wrap.append(c); });
    if (extra.length) wrap.append(button(`Show ${extra.length} more`, (b) => { extra.forEach((c) => { c.hidden = false; }); b.remove(); scrollEnd(); }, "more"));
    thread.appendChild(wrap); scrollEnd();
    busy = false; setStatus(`Done in ${(e.ms / 1000).toFixed(1)} s`);
  }

  // ---------- mail, chat, and meeting results (spike) ----------
  const KIND_BADGE = { mail: "MAIL", chat: "CHAT", channel: "CHAN", meeting: "MEET", event: "EVNT", recap: "RCAP" };
  let lastMsgs = null;
  function msgCard(m) {
    const el = document.createElement("div"); el.className = "card msg-card";
    const badge = document.createElement("div"); badge.className = "badge"; badge.textContent = KIND_BADGE[m.kind] || "ITEM";
    const body = document.createElement("div"); body.className = "card-body";
    const name = document.createElement("div"); name.className = "card-name"; name.textContent = m.title;
    const meta = document.createElement("div"); meta.className = "card-meta";
    meta.textContent = [m.from, m.when ? new Date(m.when).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }) : ""].filter(Boolean).join(" · ");
    body.append(name, meta);
    if (m.snippet) { const sn = document.createElement("div"); sn.className = "card-snippet"; sn.textContent = m.snippet; body.append(sn); }
    if (m.hasLink) {
      const actions = document.createElement("div"); actions.className = "card-actions";
      for (const [label, action, done] of [["Open", "open", "Opened"], ["Copy link", "copy", "Copied"]]) {
        const b = button(label, async () => {
          const r = await window.overlay.msgAction(m.id, action);
          b.textContent = r?.ok ? done : (r?.error || "Failed"); setTimeout(() => { b.textContent = label; }, 2200);
        });
        b.setAttribute("aria-label", `${label}: ${m.title}`); actions.append(b);
      }
      body.append(actions);
    }
    el.append(badge, body);
    return el;
  }
  function renderMessages(e) {
    lastMsgs = { count: e.items.length, kinds: [...new Set(e.items.map((i) => i.kind))], ms: e.ms, note: e.note, tools: e.tools, warm: e.warm, retried: e.retried, hasLinks: e.items.filter((i) => i.hasLink).length, ids: e.items.map((i) => i.id) };
    const wrap = document.createElement("div"); wrap.className = "files";
    const head = document.createElement("div"); head.className = "files-head";
    head.textContent = e.cancelled ? "Stopped." : `${e.items.length} result${e.items.length === 1 ? "" : "s"} from ${(e.tools.length ? [...new Set(e.tools)].join(", ") : "no search")} · ${(e.ms / 1000).toFixed(1)} s${e.warm ? "" : " · cold start"}`;
    wrap.append(head);
    if (e.note && !e.cancelled) { const s = document.createElement("div"); s.className = "files-note"; s.textContent = e.note; wrap.append(s); }
    const s2 = document.createElement("div"); s2.className = "files-note"; s2.textContent = "Read-only search of your own mail and Teams. Nothing is sent, replied to, or changed."; wrap.append(s2);
    const SHOW = 5, extra = [];
    e.items.forEach((m, i) => { const c = msgCard(m); if (i >= SHOW) { c.hidden = true; extra.push(c); } wrap.append(c); });
    if (extra.length) wrap.append(button(`Show ${extra.length} more`, (b) => { extra.forEach((c) => { c.hidden = false; }); b.remove(); scrollEnd(); }, "more"));
    thread.appendChild(wrap); scrollEnd();
    clearInterval(timer); streaming = false; busy = false; setStatus(`Done in ${(e.ms / 1000).toFixed(1)} s`);
  }

  // ---------- listen mode ----------
  const listenChip = $("listen-chip");
  function onListenStatus(s) {
    const on = ["starting", "needs-consent", "listening", "stopping"].includes(s.state);
    $("btn-listen").textContent = on ? "Stop listening" : "Listen";
    listenChip.hidden = !on;
    const msg = { starting: "Starting Live Captions…", "needs-consent": "Live Captions is asking for consent. Accept its prompt once, yourself.", listening: `Listening · ${s.words} words · ${s.actions} action${s.actions === 1 ? "" : "s"}${s.judging ? " · checking" : ""}${s.lastErr ? " · last check failed" : ""}`, stopping: "Wrapping up…" }[s.state] || "";
    listenChip.textContent = msg;
    reportHeight();
  }
  function onListenEnded(e) {
    const wrap = document.createElement("div"); wrap.className = "summary";
    const h = document.createElement("h3"); h.textContent = e.actions.length ? `Meeting actions for you (${e.actions.length})` : "Nothing actionable for you this meeting"; wrap.append(h);
    if (e.actions.length) {
      const ol = document.createElement("ol");
      for (const a of e.actions) { const li = document.createElement("li"); li.textContent = a.action + (a.detail ? ` (${a.detail})` : ""); ol.append(li); }
      wrap.append(ol);
      wrap.append(button("Copy list", async (b) => { const ok = await window.overlay.listenCopyAll(); b.textContent = ok ? "Copied" : "Nothing to copy"; setTimeout(() => { b.textContent = "Copy list"; }, 1800); }));
    }
    const s = document.createElement("div"); s.className = "sub"; s.textContent = "The transcript was kept in memory only and is now discarded. Nothing was recorded or saved."; wrap.append(s);
    showView("chat"); thread.appendChild(wrap); scrollEnd();
  }
  $("btn-listen").addEventListener("click", () => window.overlay.listenToggle());

  window.overlay.onEvent((e) => {
    if (e.type === "listen-status") onListenStatus(e);
    else if (e.type === "listen-ended") onListenEnded(e);
    else if (e.type === "msg-start") {
      busy = true; streaming = true; t0 = Date.now(); clearInterval(timer);
      const upd = (what) => setStatus(`Searching ${what || "mail and chats"}… ${((Date.now() - t0) / 1000).toFixed(0)} s  (Esc to stop)`);
      let what = ""; window.__msgWhat = (w) => { what = w; }; upd("");
      timer = setInterval(() => upd(what), 500);
    } else if (e.type === "msg-progress") { if (window.__msgWhat) window.__msgWhat(e.label); }
    else if (e.type === "messages") renderMessages(e);
    else if (e.type === "shot-cleared") hideShot();
    else if (e.type === "find-start") { busy = true; setStatus("Searching…"); }
    else if (e.type === "files") renderFiles(e);
    else if (e.type === "start") conversationId = e.conversationId;
    else if (e.type === "route") renderRoute(e);
    else if (e.type === "notice") renderNotice(e);
    else if (e.type === "answer-start") {
      raw = ""; assistantEl = addMsg("assistant", ""); assistantEl.classList.add("pending");
      busy = true; streaming = true; t0 = Date.now();
      clearInterval(timer);
      timer = setInterval(() => setStatus(`Working ${((Date.now() - t0) / 1000).toFixed(0)} s  (Esc to stop)`), 500);
      setStatus("Working 0 s  (Esc to stop)");
    } else if (e.type === "delta") { raw += e.text; renderSoon(); }
    else if (e.type === "done" || e.type === "error") {
      clearInterval(timer); streaming = false; busy = false;
      if (e.type === "error") { assistantEl.classList.remove("pending"); assistantEl.className = "msg error"; assistantEl.textContent = "Error: " + e.message; setStatus(""); }
      else { render(); const f = e.firstMs == null ? "" : `first text ${(e.firstMs / 1000).toFixed(1)} s, `; setStatus(`${e.cancelled ? "Stopped. " : ""}${f}total ${(e.totalMs / 1000).toFixed(1)} s`); }
      assistantEl = null; input.focus();
    }
  });

  // ---------- views ----------
  function showView(v) {
    view = v; thread.hidden = v !== "chat"; history.hidden = v !== "history";
    if (v === "history") { armedDelete = false; $("btn-delete-all").textContent = "Delete all history"; note.textContent = ""; loadList(); }
    reportHeight();
  }
  async function loadList() {
    const rows = await window.overlay.listConversations();
    list.innerHTML = "";
    if (!rows.length) { const li = document.createElement("li"); li.className = "msg"; li.textContent = "No history yet."; list.appendChild(li); return rows; }
    for (const r of rows) {
      const li = document.createElement("li"), b = document.createElement("button");
      const t = document.createElement("span"), w = document.createElement("span");
      t.textContent = r.title; w.className = "when"; w.textContent = new Date(r.updated_at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
      b.append(t, w); b.addEventListener("click", () => openConversation(r.id)); li.appendChild(b); list.appendChild(li);
    }
    return rows;
  }
  async function openConversation(id) {
    const { messages } = await window.overlay.loadConversation(id);
    conversationId = id; thread.innerHTML = ""; stripEl = null;
    for (const m of messages) addMsg(m.role, m.content);
    setStatus(""); showView("chat"); input.focus();
  }
  function newChat() { if (streaming) return; conversationId = null; thread.innerHTML = ""; stripEl = null; busy = false; setStatus(""); showView("chat"); input.focus(); }

  $("btn-new").addEventListener("click", newChat);
  $("btn-history").addEventListener("click", () => showView(view === "history" ? "chat" : "history"));
  $("btn-hide").addEventListener("click", () => window.overlay.hide());
  $("btn-delete-all").addEventListener("click", async () => {
    if (!armedDelete) { armedDelete = true; $("btn-delete-all").textContent = "Click again to confirm"; note.textContent = "This wipes every conversation."; return; }
    await window.overlay.deleteAll(); conversationId = null; thread.innerHTML = ""; stripEl = null; armedDelete = false; $("btn-delete-all").textContent = "Delete all history"; note.textContent = "History deleted."; loadList();
  });

  input.addEventListener("input", autosize);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { if (streaming) window.overlay.cancel(); else if (view === "history") showView("chat"); else window.overlay.hide(); }
    else if (e.ctrlKey && e.key.toLowerCase() === "n") { e.preventDefault(); newChat(); }
    else if (e.ctrlKey && e.key.toLowerCase() === "h") { e.preventDefault(); showView(view === "history" ? "chat" : "history"); }
  });
  window.overlay.onShown(() => { input.focus(); input.select(); });

  // ---------- smoke hooks (used only by `electron . --smoke*`) ----------
  window.__smoke = async (text) => {
    const r = await submit(text);
    return { conversationId: r?.conversationId, response: r?.response, route: r?.route && { intent: r.route.intent, prob: r.route.prob, ms: r.route.ms, error: r.route.error, action: r.route.decision.action, reason: r.route.decision.reason, cred: r.route.cred, scope: r.route.scope }, notice: r?.notice, msgs: r?.msgs && { count: r.msgs.count, kinds: r.msgs.kinds, ms: r.msgs.ms, tools: r.msgs.tools, warm: r.msgs.warm, retried: r.msgs.retried, hasLinks: r.msgs.hasLinks, note: r.msgs.note }, files: r?.files && { count: r.files.count, hidden: r.files.hidden, top: r.files.names, ms: r.files.ms, jevUsed: r.files.jevUsed }, stripButtons: [...thread.querySelectorAll(".strip:last-of-type button")].map((b) => b.textContent) };
  };
  window.__smokeChoose = async (intent) => {
    const r = await choose(intent, stripEl || thread.querySelector(".notice:last-child"));
    return { response: r.response, notice: r.notice, files: r.files && { count: r.files.count, hidden: r.files.hidden, top: r.files.names, ms: r.files.ms } };
  };
  window.__smokeShotReal = async () => { const r = await window.overlay.captureShot(); showShot(r); return { ok: !!r?.ok, w: r?.w, h: r?.h, error: r?.error, chipVisible: !chip.hidden }; };
  window.__smokeShotClear = async () => { await window.overlay.clearShot(); hideShot(); return { chipVisible: !chip.hidden }; };
  window.__smokeShotSynthetic = async (token) => {   // draws a known image so no real screen content is sent anywhere
    const c = document.createElement("canvas"); c.width = 800; c.height = 260;
    const g = c.getContext("2d"); g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 260); g.fillStyle = "#000000"; g.font = "bold 64px Arial"; g.fillText("CODE " + token, 40, 150);
    const r = await window.overlay.injectShot(c.toDataURL("image/png")); showShot(r);
    return { ok: !!r?.ok, w: r?.w, h: r?.h, chipVisible: !chip.hidden };
  };
  window.__smokeMsgAction = async (index, action) => {
    const id = lastMsgs?.ids?.[index];
    if (!id) return { error: "no result at that index" };
    return window.overlay.msgAction(id, action);
  };
  window.__smokeFileAction = async (index, action) => {
    const id = lastFiles?.ids?.[index];
    if (!id) return { error: "no result at that index" };
    return window.overlay.fileAction(id, action);
  };
  window.__smokeHistory = async () => {
    const rows = await window.overlay.listConversations();
    if (rows.length) await openConversation(rows[0].id);
    return { conversations: rows.length, titles: rows.map((r) => r.title), loadedMessages: [...thread.querySelectorAll(".msg")].map((m) => m.textContent.slice(0, 80)) };
  };

  autosize(); reportHeight();
})();
