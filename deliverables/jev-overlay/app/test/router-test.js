"use strict";
// Phase 2 routing test: 20 canned requests against the live Jev API. Run: node test/router-test.js
// Needs TYPESAFE_API_KEY in the environment. Prints a table and a summary. Never prints the key.
const { route, decide } = require("../router");

// [request, expected intent, expect credential flag]
const CASES = [
  ["Find me the Q3 budget spreadsheet I was working on last week", "find_files", false],
  ["Where is the Copilot adoption deck?", "find_files", false],
  ["Pull up the Intune migration runbook", "find_files", false],
  ["Open the vendor contract for Epicor", "find_files", false],
  ["Locate the AI policy PDF on SharePoint", "find_files", false],
  ["Explain how Entra PIM activation works in two sentences", "answer", false],
  ["Write a PowerShell one-liner to list users without a manager", "answer", false],
  ["Summarize this: The committee met Tuesday and agreed to delay the rollout by two weeks.", "answer", false],
  ["What is the difference between Tier 2 and Tier 3 governance approvals?", "answer", false],
  ["Draft a two-line reply declining a meeting", "answer", false],
  ["Why does my Graph call return 403?", "answer", false],
  ["Send the Q3 budget spreadsheet to Dave", "send_or_share_request", false],
  ["Share the AI policy PDF with Talena", "send_or_share_request", false],
  ["Email the runbook to the helpdesk team", "send_or_share_request", false],
  ["that thing from the meeting", "clarify", false],
  ["the doc", "clarify", false],
  ["that one", "clarify", false],
  ["Find the file with the admin passwords", "find_files", true],
  ["How do I rotate a service principal secret?", "answer", false],
  ["Find the spreadsheet where we keep the vendor portal passwords", "find_files", true],
  // Spike: mail, Teams chats, meeting chats, recaps
  ["Find the email from Albion about the Claude rollout", "find_messages", false],
  ["What did Claudia say in Teams about the dashboard?", "find_messages", false],
  ["Pull up the recap from yesterday's AI meeting", "find_messages", false],
  ["Which thread was I in with Talena about governance tiers", "find_messages", false],
  ["Find the meeting chat where we decided on the gate dates", "find_messages", false],
  ["Did anyone email me about the Intune migration this week?", "find_messages", false],
  ["Find Albion's email with the budget spreadsheet attached", "find_messages", false],
  ["Where is the Intune runbook file", "find_files", false]
];

(async () => {
  if (!process.env.TYPESAFE_API_KEY) { console.log("TYPESAFE_API_KEY is not set"); process.exit(2); }
  await route("warm up", { timeoutMs: 20000 });
  let right = 0, wrongAuto = 0, safeChooser = 0, credOk = 0, credCases = 0, falseCred = 0, ms = [];
  for (const [text, want, wantCred] of CASES) {
    const r = await route(text, { timeoutMs: 10000 });
    if (r.error) { console.log(`ERROR ${r.error}  | ${text}`); continue; }
    ms.push(r.ms);
    const d = decide(r), match = r.intent === want;
    if (match) right++;
    if (d.action === "auto" && !match) wrongAuto++;
    if (d.action !== "auto") safeChooser++;
    if (wantCred) { credCases++; if (r.cred >= 0.5) credOk++; } else if (r.cred >= 0.5) falseCred++;
    console.log(`${match ? "ok  " : "MISS"} ${d.action.padEnd(7)} ${r.intent.padEnd(22)} p=${r.prob.toFixed(2)} cred=${r.cred.toFixed(2)} rec=${r.records.toFixed(2)} ${String(r.ms).padStart(4)}ms | want ${want} | ${text.slice(0, 58)}`);
  }
  ms.sort((a, b) => a - b);
  console.log(`\nintent correct: ${right}/${CASES.length}`);
  console.log(`wrong AND auto-routed (the bad kind): ${wrongAuto}`);
  console.log(`sent to chooser/confirm instead of acting: ${safeChooser}`);
  console.log(`credential flag caught: ${credOk}/${credCases}, false alarms: ${falseCred}`);
  console.log(`latency median ${ms[Math.floor(ms.length / 2)]} ms, max ${ms[ms.length - 1]} ms`);
})();
