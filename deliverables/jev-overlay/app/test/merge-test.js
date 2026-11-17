"use strict";
// Rolling-caption merge tests. Run: node test/merge-test.js
const { Transcript } = require("../listen/merge");
let pass = 0, fail = 0;
const eq = (got, want, label) => { const ok = got === want; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${ok ? "" : `\n      got:  ${got}\n      want: ${want}`}`); ok ? pass++ : fail++; };

// 1. Pure extension
let t = new Transcript();
t.push("Okay everyone thanks for joining");
t.push("Okay everyone thanks for joining today");
t.push("Okay everyone thanks for joining today Anson can you send the report");
eq(t.words.join(" "), "Okay everyone thanks for joining today Anson can you send the report", "window grows by extension");

// 2. Scrolling window (older words fall off the front)
t = new Transcript();
t.push("one two three four five six seven eight");
t.push("three four five six seven eight nine ten");
t.push("six seven eight nine ten eleven twelve");
eq(t.words.join(" "), "one two three four five six seven eight nine ten eleven twelve", "scrolling window does not repeat words");

// 3. Recognizer revises its last words
t = new Transcript();
t.push("we need Ansen to send the usage");
t.push("we need Anson to send the usage report by Friday");
eq(t.words.join(" "), "we need Anson to send the usage report by Friday", "revised word replaces the old one");

// 4. Identical snapshot is a no-op
t = new Transcript();
t.push("hello there team");
const added = t.push("hello there team");
eq(String(added) + "|" + t.words.join(" "), "0|hello there team", "identical snapshot adds nothing");

// 5. Window cleared after silence, new speech starts
t = new Transcript();
t.push("that is all for the budget");
t.push("next topic is the intune rollout schedule");
eq(t.words.join(" "), "that is all for the budget next topic is the intune rollout schedule", "new utterance after a pause is appended");

// 6. Repeated window already inside the tail is ignored
t = new Transcript();
t.push("alpha bravo charlie delta echo foxtrot");
t.push("alpha bravo charlie delta echo foxtrot golf hotel");
t.push("charlie delta echo foxtrot");
eq(t.words.join(" "), "alpha bravo charlie delta echo foxtrot golf hotel", "an older window replayed adds nothing");

// 7. Counting new words
t = new Transcript();
t.push("one two three");
const n = t.push("one two three four five");
eq(String(n), "2", "push returns the number of new words");

// 8. Long meeting stays bounded
t = new Transcript({ maxWords: 100 });
for (let i = 0; i < 300; i += 5) t.push(Array.from({ length: 10 }, (_, j) => "w" + (i + j)).join(" "));
eq(String(t.words.length <= 100), "true", "word list is capped");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
