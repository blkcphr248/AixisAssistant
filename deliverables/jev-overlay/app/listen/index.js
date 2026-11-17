"use strict";
// Listen mode session. Reads Windows Live Captions (on-device transcription) through UI Automation, merges the rolling
// text, and asks Claude every so often whether anything is actionable for the user. Nothing is recorded: there is no
// audio capture here, no file is written, and the transcript lives in memory until the session ends.
const { EventEmitter } = require("node:events");
const { spawn } = require("node:child_process");
const path = require("node:path");
const crypto = require("node:crypto");
const cfg = require("../config");
const { Transcript, norm } = require("./merge");
const { judge } = require("./judge");

const CONSENT = /By selecting Yes|agree to allow Microsoft|process your voice data/i;
const PLACEHOLDER = /^(ready to caption|waiting for speech|live captions?\b)/i;
const nameRe = new RegExp("\\b(" + cfg.listenNames.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")\\b", "i");

const tokens = (s) => new Set(String(s).toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2));
function similar(a, b) {   // word-overlap similarity so the same ask is not flagged twice
  const A = tokens(a), B = tokens(b); if (!A.size || !B.size) return false;
  let inter = 0; for (const w of A) if (B.has(w)) inter++;
  return inter / Math.min(A.size, B.size) >= 0.6;
}

class ListenSession extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.opts = { minWords: cfg.listenMinWords, minGapMs: cfg.listenMinGapMs, threshold: cfg.listenThreshold, launch: true, ...opts };
    this.transcript = new Transcript();
    this.flagged = [];            // actionable items found this session
    this.state = "idle";          // idle | starting | needs-consent | listening | stopping
    this.checks = 0; this.errors = 0; this.lastCheckMs = null; this.lastErr = null;
    this.judgedTotal = 0; this.lastJudgeAt = 0; this.judging = null; this.urgent = false;
    this.reader = null; this.timer = null; this.launchedLC = false; this.missingSeen = 0; this.startedAt = 0;
  }

  status() {
    return { state: this.state, words: this.transcript.total, checks: this.checks, errors: this.errors, lastCheckMs: this.lastCheckMs, actions: this.flagged.length, judging: !!this.judging, lastErr: this.lastErr };
  }
  _emitStatus() { this.emit("status", this.status()); }
  _set(state) { if (this.state !== state) { this.state = state; this._emitStatus(); } }

  start() {
    if (this.state !== "idle") return;
    this.state = "starting"; this.startedAt = Date.now(); this._emitStatus();
    if (!this.opts.noReader) {   // tests feed snapshots directly instead of reading Live Captions
      this.reader = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(__dirname, "captions.ps1")], { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] });
      let buf = "";
      this.reader.stdout.setEncoding("utf8");
      this.reader.stdout.on("data", (c) => {
        buf += c; let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!l) continue;
          let m; try { m = JSON.parse(l); } catch { continue; }
          if (m.status === "missing") this._onMissing(); else if (m.status === "found") { this.missingSeen = 0; } else if (m.t !== undefined) this.feed(m.t);
        }
      });
      this.reader.on("close", () => { this.reader = null; });
    }
    this.timer = setInterval(() => { this._maybeJudge(false); this._emitStatus(); }, 2000);
  }

  _onMissing() {
    this.missingSeen++;
    if (this.opts.launch && !this.launchedLC && this.missingSeen >= 1) {
      this.launchedLC = true;
      try { spawn("C:\\Windows\\System32\\LiveCaptions.exe", [], { detached: true, stdio: "ignore" }).unref(); } catch {}
    }
  }

  // One caption snapshot (also used by tests to feed a scripted meeting).
  feed(text) {
    if (this.state === "idle" || this.state === "stopping") return;
    text = String(text || "");
    if (CONSENT.test(text)) { this._set("needs-consent"); return; }
    if (text.length < 80 && PLACEHOLDER.test(text)) return;
    if (this.state !== "listening") this._set("listening");
    const added = this.transcript.push(text);
    if (added > 0) {
      const newest = this.transcript.words.slice(-added).join(" ");
      if (nameRe.test(newest)) this.urgent = true;     // your name was just said: check soon instead of waiting for the next batch
      this._maybeJudge(false);
    }
  }

  _maybeJudge(force) {
    if (this.judging) return;
    const newWords = this.transcript.total - this.judgedTotal;
    if (newWords < 1) return;
    const gap = Date.now() - this.lastJudgeAt;
    if (!force) {
      const ready = this.urgent ? gap >= 3000 && newWords >= 4 : newWords >= this.opts.minWords && gap >= this.opts.minGapMs;
      if (!ready) return;
    }
    const upTo = this.transcript.total;
    const { fresh, context } = this.transcript.between(this.judgedTotal, cfg.listenContextWords);
    this.urgent = false; this.lastJudgeAt = Date.now();
    const { promise, handle } = judge({ context, fresh, flagged: this.flagged.map((f) => f.action) });
    this.judging = { handle, promise };
    promise.then((r) => {
      this.judging = null; this.checks++; this.lastCheckMs = r.ms; this.lastErr = null;
      if (r.cancelled) return;
      this.judgedTotal = upTo;
      for (const it of r.items) {
        if (it.confidence < this.opts.threshold) continue;
        if (this.flagged.some((f) => similar(f.action, it.action) || (it.quote && similar(f.quote, it.quote)))) continue;
        const item = { id: crypto.randomUUID(), at: Date.now(), type: it.type, action: it.action, detail: it.detail, quote: it.quote, confidence: it.confidence };
        this.flagged.push(item); this.emit("action", item);
      }
      this._emitStatus();
    }).catch((e) => {
      this.judging = null; this.errors++; this.lastErr = String(e.message || e).slice(0, 120);
      this.lastJudgeAt = Date.now();    // wait a full gap before retrying; judgedTotal is not advanced, so nothing is skipped
      this._emitStatus();
    });
  }

  // Ends the session. Runs one last check on anything not yet judged, then discards the transcript.
  async stop() {
    if (this.state === "idle" || this.state === "stopping") return this.flagged;
    this.state = "stopping"; this._emitStatus();
    clearInterval(this.timer); this.timer = null;
    try { this.reader?.kill(); } catch {}
    if (this.judging) { try { await this.judging.promise; } catch {} }
    if (this.transcript.total - this.judgedTotal >= 4) {
      this.state = "listening";           // let the final check run and report
      this._maybeJudge(true);
      if (this.judging) { try { await this.judging.promise; } catch {} }
      this.state = "stopping";
    }
    if (this.launchedLC) { try { spawn("taskkill", ["/IM", "LiveCaptions.exe", "/F"], { windowsHide: true, stdio: "ignore" }); } catch {} }
    this.transcript.clear();               // the transcript never leaves memory and is gone now
    const actions = this.flagged.slice();
    this.state = "idle"; this.reader = null;
    this.emit("ended", actions); this._emitStatus();
    return actions;
  }
}

module.exports = { ListenSession, similar };
