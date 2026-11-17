"use strict";
// Spike timing test: runs real read-only searches against your own mailbox, Teams, and meetings through the M365 connector.
// Prints counts, tools used, timings, link hosts, and titles truncated to 44 characters. Run: node test/messages-spike.js
const m = require("../messages");

const QUERIES = process.argv.slice(2).length ? process.argv.slice(2) : [
  "Find the email about Copilot adoption",
  "What was said in Teams about the Claude rollout",
  "Pull up the recap from the last AI meeting",
  "Find the meeting chat about the AI intake gate"
];

(async () => {
  // Unit checks that need no network.
  const bad = m.safeLink("http://evil.example.com/x") === "" && m.safeLink("https://evil.example.com/x") === "" && m.safeLink("javascript:alert(1)") === "";
  const good = m.safeLink("https://outlook.office.com/mail/id/abc") !== "" && m.safeLink("https://teams.microsoft.com/l/message/1") !== "";
  console.log(`link guard: ${bad && good ? "PASS" : "FAIL"} (rejects http, non-Microsoft hosts, javascript:; accepts Outlook and Teams)`);
  const sendTools = m.ALLOW.filter((t) => /send|delete|create|update|reply|forward|upload|move|rename|trash|modify|respond/i.test(t));
  console.log(`allowlist has no write-looking tool: ${sendTools.length === 0 ? "PASS" : "FAIL " + sendTools.join(",")}  (${m.ALLOW.length} allowed, ${m.DENY.length} explicitly denied)`);

  m.warmup();
  console.log("spare spawned; waiting 20 s so the connector can connect before the first search...");
  await new Promise((r) => setTimeout(r, 20000));
  for (const q of QUERIES) {
    const t0 = Date.now();
    try {
      const { promise } = m.search(q, { onProgress: () => {} });
      const r = await promise;
      console.log(`\n"${q}"\n  ${r.items.length} items in ${(r.ms / 1000).toFixed(1)} s (first tool call at ${r.firstToolMs == null ? "-" : (r.firstToolMs / 1000).toFixed(1) + " s"}), tools: ${r.tools.join(", ") || "none"}, connector=${r.m365Status}, ${r.warm ? "warm spare" : "COLD"}${r.retried ? ", RETRIED" : ""}${r.denials.length ? ", DENIED: " + r.denials.join(",") : ""}`);
      if (r.note) console.log("  note:", r.note);
      r.items.slice(0, 5).forEach((i, n) => console.log(`  ${n + 1}. [${i.kind}] ${i.title.slice(0, 44)} | ${i.from.slice(0, 22)} | ${i.when.slice(0, 10)} | ${i.link ? new URL(i.link).hostname : "no link"}`));
    } catch (e) { console.log(`\n"${q}" FAILED after ${((Date.now() - t0) / 1000).toFixed(1)} s: ${e.message}`); }
    await new Promise((r) => setTimeout(r, 12000));   // let the next spare connect, as it would between real requests
  }
  m.stopWarm();
  process.exit(0);
})();
