"use strict";
const { app, BrowserWindow, globalShortcut, ipcMain, screen, shell, clipboard, desktopCapturer, nativeImage } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const crypto = require("node:crypto");
const cfg = require("./config");
const store = require("./store");
const brain = require("./brain");
const router = require("./router");
const finder = require("./finder");
const { isDenied } = require("./finder/deny");
const messages = require("./messages");

const SMOKE = process.argv.includes("--smoke");
const NOKEY = process.argv.includes("--smoke-nokey");
const VERIFY = process.argv.includes("--smoke-verify");
const SHOTMODE = process.argv.includes("--smoke-shot");
const MSGMODE = process.argv.includes("--smoke-msg");
const ANY_SMOKE = SMOKE || NOKEY || VERIFY || SHOTMODE || MSGMODE;
if (ANY_SMOKE) app.setPath("userData", path.join(__dirname, "smoke-out", "userdata"));
else if (!app.requestSingleInstanceLock()) app.quit();
if (NOKEY) delete process.env.TYPESAFE_API_KEY;

let win = null, db = null, current = null, routing = false, pending = null, shortcutOk = false;

const hitMap = new Map();   // result id -> { path, icon }. The renderer never sees or sends a path.
const NO_LAUNCH = new Set([".exe", ".bat", ".cmd", ".ps1", ".vbs", ".vbe", ".js", ".jse", ".wsf", ".msi", ".lnk", ".scr", ".com", ".hta", ".jar", ".reg", ".psm1"]);
const home = os.homedir();
const niceFolder = (p) => { const d = path.dirname(p); return d.startsWith(home) ? "~" + d.slice(home.length) : d; };

// ---------- Screenshot (Phase 5). Goes to Claude only, never to Jev. Never stored in the database. ----------
// The long path form matters: Claude Code refuses 8.3 short paths such as AWASHI~1 (Phase 0 finding).
const SHOT_DIR = path.join(fs.realpathSync.native(os.tmpdir()), "jev-overlay-shots");
const SHOT_MAX_WIDTH = 1920;
const SHOT_DEFAULT_PROMPT = "What is on my screen? Explain what matters and point out anything that looks wrong.";
let shot = null;   // { path, w, h }
let smokeMailto = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function clearShot() { if (shot) { try { fs.rmSync(shot.path, { force: true }); } catch {} shot = null; emit({ type: "shot-cleared" }); } }
function setShot(image) {
  if (image.isEmpty()) throw new Error("Capture returned an empty image");
  const sz = image.getSize();
  if (sz.width > SHOT_MAX_WIDTH) image = image.resize({ width: SHOT_MAX_WIDTH });
  if (shot) { try { fs.rmSync(shot.path, { force: true }); } catch {} }
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const p = path.join(SHOT_DIR, `shot-${Date.now()}.png`);
  if (p.includes("~")) throw new Error("Screenshot path contains a short-name segment");
  fs.writeFileSync(p, image.toPNG());
  const s = image.getSize();
  shot = { path: p, w: s.width, h: s.height };
  return { ok: true, w: s.width, h: s.height, thumb: image.resize({ width: 220 }).toDataURL() };
}
async function captureScreen() {
  const wasVisible = win.isVisible();
  if (wasVisible) { win.hide(); await sleep(260); }   // keep the overlay out of its own screenshot
  try {
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const size = { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) };
    const sources = await desktopCapturer.getSources({ types: ["screen"], thumbnailSize: size });
    const src = sources.find((s) => s.display_id === String(d.id)) || sources[0];
    if (!src) throw new Error("No screen source available");
    return setShot(src.thumbnail);
  } finally { if (wasVisible) showWin(); }
}

const NOTICE = {
  clarify: { text: "Not sure what you want.", offer: ["answer", "find_files"] },
  cancel: { text: "Cancelled. Nothing was sent anywhere.", offer: [] }
};

function emit(d) { if (win && !win.isDestroyed()) win.webContents.send("chat:event", d); }
function workArea() { return screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea; }
function place() { const wa = workArea(), [w] = win.getSize(); win.setPosition(Math.round(wa.x + (wa.width - w) / 2), wa.y + cfg.topOffset); }
function showWin() { place(); win.show(); win.focus(); win.webContents.send("win:shown"); }
function toggleWin() { (win.isVisible() && win.isFocused()) ? win.hide() : showWin(); }

function createWindow() {
  win = new BrowserWindow({
    width: cfg.windowWidth, height: 140, frame: false, transparent: true, alwaysOnTop: true,
    resizable: false, show: false, hasShadow: false, backgroundColor: "#00000000",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true }
  });
  win.setAlwaysOnTop(true, "screen-saver");
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.loadFile(path.join(__dirname, "index.html"));
  win.once("ready-to-show", () => { showWin(); });
}

ipcMain.on("win:hide", () => win?.hide());
ipcMain.on("win:height", (_e, h) => {
  if (!win || win.isDestroyed()) return;
  const max = Math.floor(workArea().height * cfg.maxHeightFraction);
  const height = Math.max(120, Math.min(Math.round(Number(h) || 140), max));
  const [w, cur] = win.getContentSize();
  if (cur !== height) win.setContentSize(w, height);
});

// ---------- Claude answer path ----------
async function runAnswer(p) {
  const imagePath = shot ? shot.path : null;
  const { promise, handle } = brain.ask({ history: p.history, text: p.text, onDelta: (t) => emit({ type: "delta", text: t }), imagePath, imageDir: imagePath ? SHOT_DIR : null });
  let finish; const done = new Promise((r) => (finish = r));
  current = { handle, done };
  emit({ type: "answer-start", withScreenshot: !!imagePath });
  try {
    const r = await promise;
    if (r.text) db.addMessage(p.convId, "assistant", r.cancelled ? r.text + "\n\n[stopped]" : r.text);
    emit({ type: "done", cancelled: r.cancelled, firstMs: r.firstMs, totalMs: r.totalMs });
    console.log(`[chat] done cancelled=${r.cancelled} first=${r.firstMs}ms total=${r.totalMs}ms chars=${r.text.length}`);
  } catch (e) {
    emit({ type: "error", message: String(e.message || e) });
    console.log(`[chat] error ${String(e.message || e).slice(0, 120)}`);
  } finally { current = null; if (imagePath) clearShot(); finish(); }   // a screenshot is single-use
}

// ---------- File finder path ----------
async function runFind(p, { share = false } = {}) {
  let finish; const done = new Promise((r) => (finish = r));
  current = { handle: { cancel() {} }, done };
  emit({ type: "find-start" });
  try {
    const res = await finder.search(p.text, { scope: p.scope, share });
    const hits = await Promise.all(res.hits.map(async (h) => {
      const id = crypto.randomUUID();
      let icon = null; try { icon = await app.getFileIcon(h.path, { size: "small" }); } catch {}
      hitMap.set(id, { path: h.path, icon });
      db.addHit(id, p.userMsgId, h);
      return { id, name: h.name, folder: niceFolder(h.path), ext: h.ext, source: h.source, modifiedMs: h.mtime || 0, sizeKb: Math.round((h.size || 0) / 1024), score: h.score, jev: h.jev, copies: h.copies || 0 };
    }));
    emit({ type: "files", hits, hidden: res.hidden, keywords: res.keywords, notes: res.notes, ms: res.ms, jevUsed: res.jevUsed, share });
    console.log(`[find] hits=${hits.length} hidden=${res.hidden} ${res.ms}ms jev=${res.jevUsed} counts=${JSON.stringify(res.counts)}`);
  } catch (e) {
    emit({ type: "notice", intent: "find_files", text: "Search failed: " + String(e.message || e).slice(0, 120), offer: [] });
    console.log(`[find] error ${String(e.message || e).slice(0, 120)}`);
  } finally { current = null; finish(); }
}

// ---------- Mail, Teams chats, meeting chats (spike, read-only) ----------
const msgMap = new Map();   // result id -> https link. The renderer only sends the id.
async function runMessages(p) {
  let finish; const done = new Promise((r) => (finish = r));
  const { promise, handle } = messages.search(p.text, { onProgress: (label) => emit({ type: "msg-progress", label }) });
  current = { handle, done };
  emit({ type: "msg-start" });
  try {
    const r = await promise;
    const items = r.items.map((i) => {
      const id = crypto.randomUUID();
      if (i.link) msgMap.set(id, i.link);
      return { id, kind: i.kind, title: i.title, from: i.from, when: i.when, snippet: i.snippet, hasLink: !!i.link };
    });
    emit({ type: "messages", items, note: r.note, ms: r.ms, tools: r.tools, cancelled: r.cancelled, retried: !!r.retried, warm: !!r.warm });
    console.log(`[msgs] items=${items.length} ${r.ms}ms tools=${r.tools.join(",") || "none"} warm=${!!r.warm} retried=${!!r.retried}`);
  } catch (e) {
    emit({ type: "notice", intent: "find_messages", text: "Mail and chat search failed: " + String(e.message || e).slice(0, 140), offer: [] });
    console.log(`[msgs] error ${String(e.message || e).slice(0, 120)}`);
  } finally { current = null; finish(); }
}

function runIntent(p, intent) {
  if (intent === "answer") return runAnswer(p);
  if (intent === "find_messages") return runMessages(p);
  if (intent === "find_files") return runFind(p);
  if (intent === "send_or_share_request") return runFind(p, { share: true });
  const n = NOTICE[intent] || NOTICE.clarify;
  emit({ type: "notice", intent, text: n.text, offer: n.offer });
  if (intent === "cancel") pending = null;
}

async function cancelCurrent() { if (current) { current.handle.cancel(); await current.done; } }

// ---------- IPC ----------
ipcMain.handle("chat:send", async (_e, { conversationId, text }) => {
  text = String(text || "").trim();
  const hasShot = !!shot;
  if (!text && hasShot) text = SHOT_DEFAULT_PROMPT;
  if (!text) return { error: "empty" };
  if (current || routing) return { error: "busy" };
  const convId = conversationId && db.conversationExists(conversationId) ? conversationId : db.createConversation(text.slice(0, 60));
  const history = db.getMessages(convId).map((m) => ({ role: m.role, content: m.content }));
  emit({ type: "start", conversationId: convId });
  routing = true;
  let r;
  try { r = await router.route(text, { hasScreenshot: hasShot }); } finally { routing = false; }
  const userMsgId = db.addMessage(convId, "user", text, r.intent || null, r.prob ?? null);
  const d = router.decide(r, { hasScreenshot: hasShot });
  const effective = d.intent || r.intent || null;
  pending = { convId, text, history, userMsgId, intent: effective, scope: r.scope || null };
  emit({ type: "route", decision: d, effective, withScreenshot: hasShot, intent: r.intent || null, prob: r.prob ?? null, ms: r.ms ?? null, error: r.error || null, scope: r.scope ?? null, cred: r.cred ?? null, records: r.records ?? null });
  console.log(`[route] ${r.error ? "error:" + r.error : r.intent + " p=" + r.prob.toFixed(2) + " " + r.ms + "ms"} action=${d.action}`);
  if (d.action === "auto") { db.setFinalIntent(userMsgId, effective); await runIntent(pending, effective); }
  return { conversationId: convId };
});

ipcMain.handle("chat:choose", async (_e, { intent }) => {
  if (!pending) return { error: "nothing pending" };
  intent = String(intent);
  await cancelCurrent();
  if (intent !== "cancel") db.setFinalIntent(pending.userMsgId, intent);
  await runIntent(pending, intent);
  return { ok: true };
});

ipcMain.handle("file:action", async (_e, { id, action }) => {
  const h = hitMap.get(String(id));
  if (!h) return { error: "That result has expired. Search again." };
  if (isDenied(h.path)) return { error: "Blocked by the sensitive-file rule." };
  if (!fs.existsSync(h.path)) return { error: "That file no longer exists." };
  if (action === "open") {
    if (NO_LAUNCH.has(path.extname(h.path).toLowerCase())) return { error: "Won't launch programs or scripts from here. Use Reveal." };
    const err = await shell.openPath(h.path);
    if (err) return { error: err };
  } else if (action === "reveal") shell.showItemInFolder(h.path);
  else if (action === "copy") clipboard.writeText(h.path);
  else if (action === "draft") {
    // Opens a compose window in the default mail app with a subject and a one-line body. mailto cannot attach files,
    // so the user drags the card in. Nothing is sent, and this app has no send path. The local path never goes in the body.
    const name = path.basename(h.path).replace(/[\r\n]+/g, " ");
    const url = `mailto:?subject=${encodeURIComponent("File: " + name)}&body=${encodeURIComponent("Hi,\r\n\r\nAttached: " + name + "\r\n\r\n")}`;
    if (ANY_SMOKE) smokeMailto = url; else await shell.openExternal(url);
  }
  else return { error: "Unknown action" };
  db.markActed(String(id), action);
  return { ok: true };
});
ipcMain.on("file:drag", (e, id) => {
  const h = hitMap.get(String(id));
  if (!h || !h.icon || isDenied(h.path) || !fs.existsSync(h.path)) return;
  e.sender.startDrag({ file: h.path, icon: h.icon });
  db.markActed(String(id), "drag");
});
let smokeOpened = null;
ipcMain.handle("msg:action", async (_e, { id, action }) => {
  const link = messages.safeLink(msgMap.get(String(id)) || "");   // re-validated: https on a Microsoft host only
  if (!link) return { error: "No safe link for that item." };
  if (action === "open") { if (ANY_SMOKE) smokeOpened = link; else await shell.openExternal(link); }
  else if (action === "copy") clipboard.writeText(link);
  else return { error: "Unknown action" };
  return { ok: true };
});
ipcMain.handle("shot:capture", async () => { try { return await captureScreen(); } catch (e) { return { error: String(e.message || e) }; } });
ipcMain.handle("shot:clear", () => { clearShot(); return true; });
if (ANY_SMOKE) ipcMain.handle("shot:inject", (_e, dataUrl) => setShot(nativeImage.createFromDataURL(String(dataUrl))));   // test-only: a synthetic image instead of your real screen
ipcMain.handle("chat:cancel", () => { current?.handle.cancel(); return true; });
ipcMain.handle("history:list", () => db.listConversations(50));
ipcMain.handle("history:load", (_e, id) => ({ id, messages: db.getMessages(String(id)) }));
ipcMain.handle("history:deleteAll", () => { db.deleteAll(); pending = null; return true; });

// ---------- smoke harness (electron . --smoke | --smoke-nokey | --smoke-verify) ----------
async function smoke() {
  const out = path.join(__dirname, "smoke-out"); fs.mkdirSync(out, { recursive: true });
  const tag = VERIFY ? "verify" : NOKEY ? "nokey" : SHOTMODE ? "shot" : MSGMODE ? "msg" : "smoke";
  const res = { mode: tag, hotkey: shortcutOk, alwaysOnTop: win.isAlwaysOnTop(), keyPresent: !!process.env.TYPESAFE_API_KEY };
  const js = (c) => win.webContents.executeJavaScript(c);
  try {
    if (MSGMODE) {
      await sleep(20000);   // let the spare claude process connect to the Microsoft 365 connector
      res.q1 = await js(`window.__smoke("Find the email about Copilot adoption")`);
      res.open = await js(`window.__smokeMsgAction(0, "open")`);
      res.openedHost = smokeOpened ? new URL(smokeOpened).hostname : null;
      res.copy = await js(`window.__smokeMsgAction(0, "copy")`);
      res.clipIsHttps = /^https:\/\//.test(String(await clipboard.readText()));
      await sleep(12000);
      res.q2 = await js(`window.__smoke("What was said in Teams about the Claude rollout")`);
    } else if (SHOTMODE) {
      // 1. Real capture: confirm a file is written with a long path and removed on clear. Never sent anywhere.
      res.real = await js(`window.__smokeShotReal()`);
      res.realFile = shot ? { exists: fs.existsSync(shot.path), bytes: fs.existsSync(shot.path) ? fs.statSync(shot.path).size : 0, shortNameInPath: shot.path.includes("~"), dir: path.dirname(shot.path) === SHOT_DIR } : null;
      const realPath = shot ? shot.path : null;
      res.realClear = await js(`window.__smokeShotClear()`);
      res.realRemoved = realPath ? !fs.existsSync(realPath) : null;
      // 2. Synthetic image with a known token goes to Claude through the Read tool.
      res.synth = await js(`window.__smokeShotSynthetic("QX-7419")`);
      await sleep(350); fs.writeFileSync(path.join(out, "shot-chip.png"), (await win.webContents.capturePage()).toPNG());
      res.synthSend = await js(`window.__smoke("Read the code in this screenshot. Reply with only the code.")`);
      res.afterSend = { shotNull: shot === null, chipVisible: await js(`!document.getElementById("shot-chip").hidden`) };
      // 3. Vague request with a screenshot attached should route to answer without a chooser.
      await js(`window.__smokeShotSynthetic("ZK-3302")`);
      res.vague = await js(`window.__smoke("what does this mean")`);
      // 4. Draft email: dry run records the mailto URL instead of opening a compose window.
      res.find = await js(`window.__smoke("Find the Jev overlay spec")`);
      res.draft = await js(`window.__smokeFileAction(0, "draft")`);
      res.mailto = smokeMailto ? decodeURIComponent(smokeMailto) : null;
      res.mailtoLeaksPath = smokeMailto ? /[a-z]:\\|\/users\//i.test(decodeURIComponent(smokeMailto)) : null;
    } else if (VERIFY) res.history = await js(`window.__smokeHistory()`);
    else if (NOKEY) {
      res.turn1 = await js(`window.__smoke("Reply with exactly the single word: pong")`);
      res.afterChoose = await js(`window.__smokeChoose("answer")`);
    } else {
      res.turn1 = await js(`window.__smoke("Reply with exactly the single word: pong")`);
      res.turn2 = await js(`window.__smoke("Find the Jev overlay spec")`);
      res.copyAction = await js(`window.__smokeFileAction(0, "copy")`);
      res.clipboardAfterCopy = String(await clipboard.readText());
      res.override = await js(`window.__smokeChoose("send_or_share_request")`);
      res.credTurn = await js(`window.__smoke("Find the file with the admin passwords")`);
      res.credContinue = await js(`window.__smokeChoose("find_files")`);
      res.credShownNames = res.credContinue.files ? res.credContinue.files.top : [];
      res.credLeak = (res.credContinue.files ? res.credContinue.files.top : []).filter((n) => /password|credential|secret|\.env$/i.test(n));
      res.lastUser = db.lastUserMessage(res.credTurn.conversationId);
      res.overrideStats = db.overrideStats();
      res.hitStats = db.hitStats();
    }
    await new Promise((r) => setTimeout(r, 400));
    const [w, h] = win.getContentSize(); res.contentSize = { w, h };
    fs.writeFileSync(path.join(out, tag + ".png"), (await win.webContents.capturePage()).toPNG());
    res.counts = db.counts();
  } catch (e) { res.error = String(e.message || e); }
  fs.writeFileSync(path.join(out, tag + ".json"), JSON.stringify(res, null, 2));
  app.quit();
}

app.whenReady().then(() => {
  db = store.open(path.join(app.getPath("userData"), "overlay.db"));
  createWindow();
  finder.warm();   // builds the file index and starts the Windows Search process in the background
  if (!ANY_SMOKE || MSGMODE) messages.warmup();   // one idle spare claude process so the M365 connector is connected when a search arrives
  for (const k of cfg.hotkeys) {
    if (globalShortcut.register(k, toggleWin)) { shortcutOk = k; console.log(`[hotkey] ${k}`); break; }
    console.log(`[hotkey] ${k} unavailable (another app owns it)`);
  }
  for (const k of cfg.screenshotHotkeys) {
    if (globalShortcut.register(k, async () => {
      try { const r = await captureScreen(); win.webContents.send("shot:ready", r); } catch (e) { win.webContents.send("shot:ready", { error: String(e.message || e) }); }
    })) { console.log(`[hotkey] screenshot ${k}`); break; }
  }
  if (!NOKEY) router.route("warm up", { timeoutMs: cfg.jevWarmupMs }).then((r) => console.log(`[jev] warm-up ${r.error ? "failed: " + r.error : r.ms + "ms"}`));
  if (ANY_SMOKE) win.webContents.once("did-finish-load", () => setTimeout(smoke, 500));
});
app.on("second-instance", () => { if (win) showWin(); });
app.on("window-all-closed", () => app.quit());
app.on("will-quit", () => { try { if (shot) fs.rmSync(shot.path, { force: true }); fs.rmSync(SHOT_DIR, { recursive: true, force: true }); } catch {} globalShortcut.unregisterAll(); try { finder.stop(); } catch {} try { messages.stopWarm(); } catch {} try { db?.close(); } catch {} });
