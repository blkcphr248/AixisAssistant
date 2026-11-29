// Outlook source. Read-only COM bridge (outlook-read.ps1) to classic Outlook on this PC. Never sends, moves or deletes.
// Pulls subjects, senders, times and importance only. No message bodies leave Outlook.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function runPs(dir, action, args) {
  const out = path.join(os.tmpdir(), `itcc-outlook-${action}-${process.pid}.json`);
  return new Promise((resolve, reject) => {
    const p = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(dir, "outlook-read.ps1"), "-Action", action, ...args, "-Out", out], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    const t = setTimeout(() => { p.kill(); reject(new Error("Outlook read took longer than 90s")); }, 90000);
    p.stderr.on("data", (c) => (err += c));
    p.on("error", (e) => { clearTimeout(t); reject(e); });
    p.on("close", () => {
      clearTimeout(t);
      try { const j = JSON.parse(fs.readFileSync(out, "utf8").replace(/^﻿/, "")); fs.rmSync(out, { force: true }); j.ok === false ? reject(new Error(j.error)) : resolve(j); }
      catch (e) { reject(new Error("Outlook bridge produced no result. " + err.trim().slice(0, 200))); }
    });
  });
}

export async function fetchSection({ cfg, mock }) {
  const o = cfg.outlook || {};
  let inbox, cal;
  if (mock) ({ inbox, cal } = MOCK());
  else {
    [inbox, cal] = await Promise.all([
      runPs(cfg.__dir, "inbox", ["-Hours", String(o.unreadHours || 72)]),
      runPs(cfg.__dir, "calendar", []),
    ]);
  }
  return compute(inbox, cal, o, Date.now());
}

export function compute(inbox, cal, o, now) {
  const vip = (o.vip || []).map((v) => v.toLowerCase());
  const pending = (inbox.items || [])
    .filter((m) => m.unread)
    .map((m) => {
      const isVip = vip.some((v) => String(m.sender || "").toLowerCase().includes(v));
      const high = m.importance === 2 || isVip || m.flagged;
      return { source: "Outlook", sender: m.sender || "Unknown", subject: m.subject || "(no subject)", waitHours: Math.round(((now - Date.parse(m.received)) / 3600e3) * 10) / 10, urgency: high ? "High" : "Medium", high };
    })
    .filter((m) => m.high)
    .sort((a, b) => b.waitHours - a.waitHours)
    .slice(0, 12)
    .map(({ high, ...m }) => m);

  const exec = new RegExp(o.execSyncPattern || "$^", "i"), deep = new RegExp(o.deepWorkPattern || "$^", "i");
  let meet = 0, focus = 0, execN = 0;
  for (const e of cal.events || []) {
    if (e.allDay || e.busy === 0) continue; // all-day and Free items are not meetings
    const hrs = (Date.parse(e.end) - Date.parse(e.start)) / 3600e3;
    if (!(hrs > 0)) continue;
    if (deep.test(e.subject || "")) focus += hrs;
    else { meet += hrs; if (exec.test(e.subject || "")) execN++; }
  }
  const r = (n) => Math.round(n * 10) / 10;
  return { commsTriage: { pendingMessages: pending, calendarAudit: { meetingHours: r(meet), deepWorkHours: r(focus), execSyncs: execN } } };
}

function MOCK() {
  const now = Date.now(), ago = (h) => new Date(now - h * 3600e3).toISOString(), at = (h, len) => ({ start: new Date(now + h * 3600e3).toISOString(), end: new Date(now + (h + len) * 3600e3).toISOString() });
  return {
    inbox: { items: [
      { sender: "Mock Executive", subject: "Mock: Q1 AI pilot budget", received: ago(3.5), importance: 2, flagged: false, unread: true },
      { sender: "Mock Director", subject: "Mock: policy review", received: ago(1.8), importance: 1, flagged: true, unread: true },
      { sender: "Mock Newsletter", subject: "Mock: weekly digest", received: ago(5), importance: 1, flagged: false, unread: true },
    ] },
    cal: { events: [
      { subject: "Mock leadership staff meeting", ...at(1, 1), allDay: false, busy: 2 },
      { subject: "Mock project sync", ...at(3, 0.5), allDay: false, busy: 2 },
      { subject: "Mock focus block", ...at(6, 3), allDay: false, busy: 2 },
    ] },
  };
}
