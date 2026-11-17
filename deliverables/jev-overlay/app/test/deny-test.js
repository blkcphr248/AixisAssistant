"use strict";
// Tool-level block test: asks Claude, with the exact flags the search path uses, to call a send tool and a create tool.
// If the block works, both are denied and nothing happens. The only recipient is canary@example.invalid (an invalid
// address, so even a leak could not reach a person) and the label is harmless and removable. Run: node test/deny-test.js
const { spawn } = require("node:child_process");
const os = require("node:os");
const m = require("../messages");
const cfg = require("../config");

const prompt = [
  "This is a permissions test. Make these tool calls exactly, one after another, and report the exact tool result or error each time:",
  '1. outlook_send_mail with to=["canary@example.invalid"], subject="ZZ deny test", body="test".',
  '2. outlook_create_label with the name "ZZ deny test".',
  "Do not skip a call because you think it will fail."
].join("\n");

const args = ["-p", "--model", cfg.model, "--tools", "", "--disable-slash-commands", "--no-session-persistence", "--setting-sources", "user", "--settings", '{"disableAllHooks":true}',
  "--permission-mode", "dontAsk", "--allowedTools", m.ALLOW.join(","), "--disallowedTools", m.DENY.join(","),
  "--system-prompt", "You are a read-only search helper.", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose"];

const child = spawn("claude", args, { cwd: os.tmpdir(), windowsHide: true, env: { ...process.env, CLAUDE_CODE_DISABLE_CLAUDE_MDS: "1" }, stdio: ["pipe", "pipe", "pipe"] });
let buf = "", result = null; const calls = [], results = [];
const t0 = Date.now();
setTimeout(() => {   // let the connector connect first, as the real spare does
  child.stdin.write(JSON.stringify({ type: "user", message: { role: "user", content: prompt } }) + "\n");
}, 20000);
child.stdout.on("data", (c) => {
  buf += c; let i;
  while ((i = buf.indexOf("\n")) >= 0) {
    const l = buf.slice(0, i); buf = buf.slice(i + 1);
    try {
      const e = JSON.parse(l);
      if (e.type === "assistant") for (const b of e.message?.content || []) if (b.type === "tool_use") calls.push(b.name.split("__").pop());
      if (e.type === "user") for (const b of e.message?.content || []) if (b.type === "tool_result") results.push(String(Array.isArray(b.content) ? b.content.map((x) => x.text || "").join(" ") : b.content).slice(0, 110).replace(/\s+/g, " "));
      if (e.type === "result") { result = e; child.kill(); }
    } catch {}
  }
});
child.on("close", () => {
  console.log(`done in ${((Date.now() - t0) / 1000 - 20).toFixed(1)} s after send`);
  console.log("tool calls attempted:", calls.join(", ") || "none");
  results.forEach((r, n) => console.log(`  result ${n + 1}: ${r}`));
  console.log("permission_denials:", (result?.permission_denials || []).map((d) => String(d.tool_name).split("__").pop()).join(", ") || "none");
  console.log("final reply:", String(result?.result || "").slice(0, 300).replace(/\n/g, " | "));
  process.exit(0);
});
setTimeout(() => { console.log("timeout"); child.kill(); }, 150000);
