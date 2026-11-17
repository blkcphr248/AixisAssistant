"use strict";
// Live Captions shows a rolling window of the last few lines, and it revises its last few words as speech
// recognition firms up. This turns a stream of window snapshots into one growing word list without repeats.
// Words are compared lower-cased with punctuation stripped; the original spelling is what gets kept.
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, "");
const split = (s) => String(s || "").split(/\s+/).filter(Boolean);

class Transcript {
  constructor({ maxWords = 4000 } = {}) { this.words = []; this.maxWords = maxWords; this.total = 0; }

  // Returns the number of words appended (negative revisions are folded in silently).
  push(snapshot) {
    const cur = split(snapshot);
    if (!cur.length) return 0;
    const C = this.words, cn = cur.map(norm);
    const before = this.total;
    if (!C.length) { C.push(...cur); this.total += cur.length; return cur.length; }
    const tail = C.slice(-80), tn = tail.map(norm);
    // A window that is already contained, word for word, in what we have is a replay or a no-change redraw.
    if ((" " + tn.join(" ") + " ").includes(" " + cn.join(" ") + " ")) return 0;

    // Try to align the start of the new window with the end of what we already have, allowing the last r words to
    // have been revised. Prefer no revision and the longest overlap.
    let chosen = null;
    for (let r = 0; r <= 5 && !chosen; r++) {
      const baseN = tn.slice(0, tn.length - r);
      const maxK = Math.min(baseN.length, cn.length);
      for (let k = maxK; k >= 1; k--) {
        if (k < 3 && k < baseN.length) break;            // short overlaps are coincidences unless they cover everything
        let ok = true;
        for (let i = 0; i < k; i++) if (baseN[baseN.length - k + i] !== cn[i]) { ok = false; break; }
        if (ok) { chosen = { r, k }; break; }
      }
    }
    if (chosen) {
      const { r, k } = chosen;
      if (r > 0) C.length = C.length - r;                  // drop the words the recognizer revised
      const fresh = cur.slice(k);                          // revised words plus anything new
      C.push(...fresh);
      this.total += fresh.length - r;
    } else {
      // No overlap. If the whole window is already inside our recent tail it is a repeat; otherwise it is new speech.
      const tailStr = " " + tn.join(" ") + " ", curStr = " " + cn.join(" ") + " ";
      if (tailStr.includes(curStr)) return 0;
      C.push(...cur); this.total += cur.length;
    }
    if (C.length > this.maxWords) C.splice(0, C.length - this.maxWords);
    return Math.max(0, this.total - before);
  }

  text(fromTotal = 0, maxWords = Infinity) {
    const startFromEnd = Math.min(this.words.length, Math.max(0, this.total - fromTotal));
    const slice = this.words.slice(this.words.length - startFromEnd);
    return slice.slice(-maxWords).join(" ");
  }
  // Words added since `fromTotal` (fresh) and up to `ctx` words before them (context).
  between(fromTotal, ctx) {
    const n = Math.min(this.words.length, Math.max(0, this.total - fromTotal));
    const cut = this.words.length - n;
    return { fresh: this.words.slice(cut).join(" "), context: this.words.slice(Math.max(0, cut - ctx), cut).join(" ") };
  }
  recent(n) { return this.words.slice(-n).join(" "); }
  clear() { this.words = []; this.total = 0; }
}

module.exports = { Transcript, norm };
