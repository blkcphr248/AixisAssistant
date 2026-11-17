"use strict";
// Sensitive-path deny list. Enforced in code, not in a prompt. Applied to every candidate before ranking,
// before anything reaches Jev, and again right before open/reveal/copy/drag.
const cfg = require("../config");

const norm = (p) => String(p).replace(/\\/g, "/").toLowerCase();

// Returns the reason string when denied, or null when allowed.
function denyReason(p) {
  const n = norm(p);
  for (const [re, why] of cfg.denyRules) if (re.test(n)) return why;
  return null;
}
const isDenied = (p) => denyReason(p) !== null;

module.exports = { denyReason, isDenied, norm };
