// Builds seed.json from the dashboard's data.js snapshot (use cases plus follow-ups named in the session records).
const fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "deliverables", "ai-champion-hub", "data.js"), "utf8");
const { DATA, FOLLOWUPS } = new Function(src + ";return {DATA,FOLLOWUPS};")();
fs.writeFileSync(path.join(__dirname, "seed.json"), JSON.stringify({ usecases: DATA, followups: FOLLOWUPS }, null, 1));
console.log("usecases:", DATA.length, "followups:", FOLLOWUPS.length);
