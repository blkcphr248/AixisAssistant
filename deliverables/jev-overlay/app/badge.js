"use strict";
(() => {
  const stack = document.getElementById("stack");
  const LABEL = { ask: "ASK", assign: "TASK", decision: "DECIDE", followup: "FOLLOW-UP" };
  const ago = (t) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? `${s}s ago` : `${Math.round(s / 60)} min ago`; };
  const btn = (label, fn) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.addEventListener("click", () => fn(b)); return b; };
  let current = [];

  function render(items, hiddenCount) {
    current = items;
    stack.replaceChildren();
    for (const it of items) {
      const el = document.createElement("div"); el.className = "item";
      const top = document.createElement("div"); top.className = "top";
      const chip = document.createElement("span"); chip.className = "chip"; chip.textContent = LABEL[it.type] || "ACTION";
      const when = document.createElement("span"); when.className = "when"; when.textContent = ago(it.at); when.dataset.at = it.at;
      top.append(chip, when);
      const action = document.createElement("div"); action.className = "action"; action.textContent = it.action;
      el.append(top, action);
      if (it.detail) { const d = document.createElement("div"); d.className = "detail"; d.textContent = it.detail; el.append(d); }
      if (it.quote) { const q = document.createElement("div"); q.className = "quote"; q.textContent = "“" + it.quote + "”"; el.append(q); }
      const row = document.createElement("div"); row.className = "row";
      row.append(btn("Copy", async (b) => { await window.badge.copy(it.id); b.textContent = "Copied"; setTimeout(() => { b.textContent = "Copy"; }, 1500); }));
      row.append(btn("Done", () => window.badge.dismiss(it.id)));
      el.append(row);
      stack.append(el);
    }
    if (hiddenCount > 0) { const m = document.createElement("div"); m.className = "more"; m.textContent = `+${hiddenCount} more waiting`; stack.append(m); }
    requestAnimationFrame(() => window.badge.setHeight(stack.offsetHeight + 8));
  }
  window.badge.onItems((p) => render(p.items, p.hidden));
  setInterval(() => { document.querySelectorAll(".when").forEach((w) => { w.textContent = ago(Number(w.dataset.at)); }); }, 15000);
})();
