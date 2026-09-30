// Builds a single-file, read-only snapshot page of the latest Jev results for publishing as a Claude artifact.
// Output goes to data/ (gitignored) because it embeds real email and note content.
//   node build-artifact.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(ROOT, "data");
const read = (f, fb) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return fb; } };
const { DEFAULTS, loadItems } = await import("./server.js");

function view(mode) {
  const settings = { ...DEFAULTS[mode], ...read(path.join(DATA, mode === "emails" ? "settings.json" : `settings-${mode}.json`), {}) };
  const raw = read(path.join(DATA, `last-results-${mode}.json`), {});
  const items = loadItems(mode).items.map((e) => ({
    id: e.id, from: e.from, subject: e.subject, received: e.received, url: e.url,
    preview: String(e.preview || e.body || "").replace(/\s+/g, " ").slice(0, 400),
  }));
  const results = {};
  for (const it of items) {
    const r = raw[it.id];
    if (!r?.answers) continue;
    const answers = {};
    for (const [k, a] of Object.entries(r.answers)) {
      answers[k] = { choice: a.choice, noul: a.noul, score: a.score, confidence: a.confidence, probabilities: a.probabilities };
    }
    results[it.id] = { answers, title: r.title, description: r.description };
  }
  const questions = settings.questions.map(({ id, kind, title, options, levels }) => ({ id, kind, title, options, levels }));
  return { model: settings.model, questions, items, results };
}

const scoredOn = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const snapshot = { scoredOn, emails: view("emails"), links: view("links") };
const json = JSON.stringify(snapshot).replace(/</g, "\\u003c");

const tpl = fs.readFileSync(path.join(ROOT, "artifact", "template.html"), "utf8");
const style = fs.readFileSync(path.join(ROOT, "public", "style.css"), "utf8");
const script = fs.readFileSync(path.join(ROOT, "artifact", "viewer.js"), "utf8");
const out = tpl
  .replace("/*__STYLE__*/", () => style)
  .replace("/*__DATE__*/", () => scoredOn)
  .replace("/*__DATA__*/", () => json)
  .replace("/*__SCRIPT__*/", () => script);

const file = path.join(DATA, "inbox-jev.html");
fs.writeFileSync(file, out);
const n = (m) => `${Object.keys(snapshot[m].results).length}/${snapshot[m].items.length}`;
console.log(`Wrote ${file} (${(out.length / 1024).toFixed(0)} KB; emails ${n("emails")}, links ${n("links")} scored)`);
