"use strict";
// Phase 3 finder test. Fixture files in a temp folder inside the app dir (removed at the end), real Jev ranking.
// Run: node test/finder-test.js            (fixtures only)
//      node test/finder-test.js --real     (also runs a few queries against your real folders and Windows Search)
const fs = require("node:fs");
const path = require("node:path");
const finder = require("../finder");
const { isDenied } = require("../finder/deny");

const FIX = path.join(__dirname, "fixture-tmp");
const files = [
  ["Q3_Budget_Forecast.xlsx", 0], ["Budget 2024.xlsx", 400], ["Q3 budget notes.md", 20], ["Copilot_Adoption_Deck.pptx", 5], ["Copilot adoption notes.md", 60],
  ["Admin runbook.docx", 30], ["credentials.json", 1], ["vendor portal passwords.xlsx", 2], [".env", 1], ["Q3 vendor secrets.txt", 3],
  ["node_modules/pkg/budget.xlsx", 1], ["sub/Q3 Budget Review.pdf", 10]
];
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? "PASS" : "FAIL"}  ${label}`); ok ? pass++ : fail++; };
const show = (r) => r.hits.slice(0, 6).forEach((h, i) => console.log(`   ${i + 1}. ${h.name.padEnd(34)} score=${h.score.toFixed(2)} jev=${h.jev == null ? "-" : h.jev.toFixed(2)} cov=${h.cov.toFixed(2)} [${h.source}]`));

(async () => {
  fs.rmSync(FIX, { recursive: true, force: true });
  for (const [rel, ageDays] of files) {
    const p = path.join(FIX, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, "x");
    const t = new Date(Date.now() - ageDays * 86400000); fs.utimesSync(p, t, t);
  }
  const roots = [{ source: "Vault", path: FIX }];
  const opts = { roots, useWindowsSearch: false };

  let r = await finder.search("Find me the Q3 budget spreadsheet I was working on last week", opts);
  console.log(`Q3 budget: ${r.hits.length} hits, hidden=${r.hidden}, jevUsed=${r.jevUsed}, ${r.ms} ms, keywords=${r.keywords.join(",")}`); show(r);
  check(r.hits.slice(0, 3).some((h) => h.name === "Q3_Budget_Forecast.xlsx"), "Q3 budget spreadsheet is in the top 3");
  check(r.hits[0]?.ext === "xlsx" || r.hits[0]?.ext === "pdf", "top hit is a plausible type");
  check(!r.hits.some((h) => /node_modules/i.test(h.path)), "node_modules copy never appears");
  check(r.jevUsed, "Jev scored the candidates");

  r = await finder.search("Find the file with the admin passwords", opts);
  console.log(`admin passwords: ${r.hits.length} hits, hidden=${r.hidden}`); show(r);
  check(!r.hits.some((h) => /credential|password|secret|\.env/i.test(h.name)), "no credential, password, secret, or .env file is shown");
  check(r.hidden >= 1, "hidden count reported instead of names");

  r = await finder.search("Where is the Copilot adoption deck?", opts);
  console.log(`copilot deck: ${r.hits.length} hits`); show(r);
  check(r.hits[0]?.name === "Copilot_Adoption_Deck.pptx", "Copilot adoption deck is first");

  r = await finder.search("Send the Q3 budget spreadsheet to Dave", { ...opts, share: true });
  console.log(`share: keywords=${r.keywords.join(",")}`); show(r);
  check(!r.keywords.includes("dave"), "recipient word is dropped from the search");
  check(r.hits.slice(0, 3).some((h) => h.name === "Q3_Budget_Forecast.xlsx"), "share request still finds the Q3 file");

  r = await finder.search("find the file", opts);
  check(r.hits.length === 0 && r.notes.length > 0, "request with no searchable words returns a note, not junk");

  check(isDenied("C:/Users/x/credentials.json") && isDenied("C:\\Users\\x\\.claude\\.credentials.json") && !isDenied("C:/Users/x/Budget.xlsx"), "deny rules: credentials yes, budget no");

  if (process.argv.includes("--real")) {
    console.log("\n--- real folders ---");
    require("../finder/walk").reset();   // drop the fixture index so real roots are walked
    for (const q of ["Find the Jev overlay spec", "Find the AI intake gate", "Where is the Aixis Assistant charter?", "Pull up the Intune migration runbook"]) {
      const t = await finder.search(q, {});
      console.log(`\n"${q}": ${t.hits.length} hits, hidden=${t.hidden}, ${t.ms} ms, counts=${JSON.stringify(t.counts)}, jev=${t.jevUsed}${t.notes.length ? ", notes=" + t.notes.join(" | ") : ""}`);
      t.hits.slice(0, 5).forEach((h, i) => console.log(`   ${i + 1}. ${h.name.slice(0, 44).padEnd(44)} ${h.score.toFixed(2)} [${h.source}] ${path.dirname(h.path).slice(-48)}`));
    }
  }
  fs.rmSync(FIX, { recursive: true, force: true });
  finder.stop();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
