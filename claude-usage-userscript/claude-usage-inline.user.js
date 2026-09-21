// ==UserScript==
// @name         Claude Usage Inline
// @namespace    ixscoatings.com/claude-usage-inline
// @version      1.0.0
// @description  Shows your personal Claude usage (session, weekly, spend) as a bar directly above the message box on claude.ai
// @match        https://claude.ai/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // ---------------------------------------------------------------------
  // Config
  // ---------------------------------------------------------------------
  const REFRESH_MS = 60 * 1000; // how often to re-fetch usage data
  const ORG_CACHE_MS = 10 * 60 * 1000; // how long to trust the org lookup
  const BAR_ID = 'cu-inline-bar';
  const STYLE_ID = 'cu-inline-style';
  const ORG_STORAGE_KEY = 'cuInlineOrgId';
  const ORG_CACHE_STORAGE_KEY = 'cuInlineOrgCache';

  // Candidate selectors for "the element right above which we insert the
  // bar". Tried in order; first match wins. claude.ai's markup changes
  // periodically — if the bar stops appearing, open DevTools on the compose
  // box, confirm the new structure, and update this list. Each entry should
  // resolve to the outermost wrapper of the message input area so the bar
  // sits as its own row directly above it, not squeezed inside.
  const COMPOSER_ANCHOR_SELECTORS = [
    'div[contenteditable="true"][aria-label]',
    'div[contenteditable="true"][data-placeholder]',
    'div[contenteditable="true"]',
    'fieldset textarea',
    'form textarea',
  ];

  // ---------------------------------------------------------------------
  // Styles
  // ---------------------------------------------------------------------
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${BAR_ID} {
        display: flex;
        align-items: center;
        gap: 14px;
        font-size: 11px;
        font-family: inherit;
        color: #a0a0a8;
        background: rgba(127, 127, 140, 0.08);
        border: 1px solid rgba(127, 127, 140, 0.18);
        border-radius: 8px;
        padding: 5px 10px;
        margin: 0 0 6px 0;
        box-sizing: border-box;
        width: 100%;
        max-width: 100%;
        overflow: hidden;
      }
      #${BAR_ID} .cu-item {
        display: flex;
        align-items: center;
        gap: 6px;
        white-space: nowrap;
      }
      #${BAR_ID} .cu-label {
        opacity: 0.75;
      }
      #${BAR_ID} .cu-track {
        position: relative;
        width: 52px;
        height: 5px;
        border-radius: 3px;
        background: rgba(127, 127, 140, 0.25);
        overflow: hidden;
      }
      #${BAR_ID} .cu-fill {
        position: absolute;
        left: 0;
        top: 0;
        bottom: 0;
        background: #34d399;
        border-radius: 3px;
      }
      #${BAR_ID} .cu-fill.cu-warn { background: #f59e0b; }
      #${BAR_ID} .cu-fill.cu-danger { background: #ef4444; }
      #${BAR_ID} .cu-value {
        font-variant-numeric: tabular-nums;
      }
      #${BAR_ID} .cu-error {
        opacity: 0.6;
        font-style: italic;
      }
      #${BAR_ID} .cu-org-picker {
        font-size: 11px;
        color: #a0a0a8;
        background: rgba(127, 127, 140, 0.12);
        border: 1px solid rgba(127, 127, 140, 0.3);
        border-radius: 5px;
        padding: 2px 4px;
        max-width: 140px;
      }
    `;
    document.head.appendChild(style);
  }

  // ---------------------------------------------------------------------
  // Org discovery — same filtering rule as the desktop widget: chat-capable
  // orgs only, prefer a Team org over a personal one. Cached in localStorage
  // so most page loads skip the network round trip entirely. Returns the
  // full list (not just the picked id) so the bar can offer a picker when
  // there's more than one — no DevTools/console needed for that case.
  // ---------------------------------------------------------------------
  async function resolveOrgs() {
    try {
      const cachedRaw = localStorage.getItem(ORG_CACHE_STORAGE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && Array.isArray(cached.orgs) && Date.now() - cached.at < ORG_CACHE_MS) {
          return cached.orgs;
        }
      }
    } catch (_) { /* ignore corrupt cache */ }

    const res = await fetch('https://claude.ai/api/organizations', { credentials: 'include' });
    if (!res.ok) throw new Error(`organizations fetch failed: ${res.status}`);
    const orgs = await res.json();
    if (!Array.isArray(orgs) || orgs.length === 0) throw new Error('no organizations returned');

    const chatOrgs = orgs
      .filter((o) => o.capabilities && o.capabilities.includes('chat'))
      .map((o) => ({ id: o.uuid || o.id, name: o.name, isTeam: o.raven_type === 'team' }));
    if (chatOrgs.length === 0) throw new Error('no chat-enabled organizations');

    try {
      localStorage.setItem(ORG_CACHE_STORAGE_KEY, JSON.stringify({ orgs: chatOrgs, at: Date.now() }));
    } catch (_) { /* storage full/unavailable — non-fatal */ }

    return chatOrgs;
  }

  function pickDefaultOrgId(orgs) {
    const saved = localStorage.getItem(ORG_STORAGE_KEY);
    if (saved && orgs.some((o) => o.id === saved)) return saved;
    const defaultOrg = orgs.find((o) => o.isTeam) || orgs[0];
    return defaultOrg.id;
  }

  // ---------------------------------------------------------------------
  // Usage fetch — same endpoint + personal `spend` field the desktop widget
  // uses (NOT the org-wide overage_spend_limit endpoint).
  // ---------------------------------------------------------------------
  async function fetchUsage(orgId) {
    const res = await fetch(`https://claude.ai/api/organizations/${orgId}/usage`, {
      credentials: 'include',
    });
    if (!res.ok) throw new Error(`usage fetch failed: ${res.status}`);
    return res.json();
  }

  function formatCurrency(amountCents, currencyCode) {
    if (amountCents == null) return '--';
    const amount = (amountCents / 100).toFixed(2);
    const symbols = { USD: '$', EUR: '€', GBP: '£' };
    const sym = symbols[currencyCode];
    return sym ? `${sym}${amount}` : `${amount} ${currencyCode || 'USD'}`;
  }

  function fillClass(pct) {
    if (pct >= 90) return 'cu-fill cu-danger';
    if (pct >= 70) return 'cu-fill cu-warn';
    return 'cu-fill';
  }

  // ---------------------------------------------------------------------
  // Bar building
  // ---------------------------------------------------------------------
  function buildItem(label, pct, valueText) {
    const item = document.createElement('div');
    item.className = 'cu-item';

    const labelEl = document.createElement('span');
    labelEl.className = 'cu-label';
    labelEl.textContent = label;
    item.appendChild(labelEl);

    const track = document.createElement('div');
    track.className = 'cu-track';
    const fill = document.createElement('div');
    fill.className = fillClass(pct);
    fill.style.width = `${Math.min(Math.max(pct, 0), 100)}%`;
    track.appendChild(fill);
    item.appendChild(track);

    const valueEl = document.createElement('span');
    valueEl.className = 'cu-value';
    valueEl.textContent = valueText;
    item.appendChild(valueEl);

    return item;
  }

  function getOrCreateBar() {
    let bar = document.getElementById(BAR_ID);
    if (!bar) {
      bar = document.createElement('div');
      bar.id = BAR_ID;
    }
    return bar;
  }

  // Only rendered when the account belongs to more than one chat-capable
  // organization — lets the user switch which one's usage is shown without
  // ever touching DevTools/console. Selection persists across page loads.
  function buildOrgPicker(orgs, currentOrgId, onChange) {
    const select = document.createElement('select');
    select.className = 'cu-org-picker';
    select.title = 'Which organization\'s usage to show';
    for (const org of orgs) {
      const opt = document.createElement('option');
      opt.value = org.id;
      opt.textContent = org.name || (org.isTeam ? 'Team' : 'Personal');
      opt.selected = org.id === currentOrgId;
      select.appendChild(opt);
    }
    select.addEventListener('change', () => onChange(select.value));
    // Stray clicks on the picker shouldn't get swallowed by claude.ai's own
    // composer click handlers if the bar ends up nested near it.
    select.addEventListener('click', (e) => e.stopPropagation());
    return select;
  }

  function renderBar({ orgs, currentOrgId, data, error, onOrgChange }) {
    const bar = getOrCreateBar();
    bar.innerHTML = '';

    if (orgs && orgs.length > 1) {
      bar.appendChild(buildOrgPicker(orgs, currentOrgId, onOrgChange));
    }

    if (error) {
      const msg = document.createElement('span');
      msg.className = 'cu-error';
      msg.textContent = `Usage unavailable (${error})`;
      bar.appendChild(msg);
      return bar;
    }

    const session = data.five_hour;
    const weekly = data.seven_day;
    const spend = data.spend;

    if (session && session.utilization != null) {
      bar.appendChild(buildItem('Session', session.utilization, `${Math.round(session.utilization)}%`));
    }
    if (weekly && weekly.utilization != null) {
      bar.appendChild(buildItem('Weekly', weekly.utilization, `${Math.round(weekly.utilization)}%`));
    }
    if (spend && spend.enabled && spend.used && spend.limit) {
      const pct = typeof spend.percent === 'number'
        ? spend.percent
        : (spend.used.amount_minor / spend.limit.amount_minor) * 100;
      const used = formatCurrency(spend.used.amount_minor, spend.used.currency);
      const limit = formatCurrency(spend.limit.amount_minor, spend.limit.currency);
      bar.appendChild(buildItem('Spent', pct, `${used}/${limit}`));
    }

    if (bar.children.length === (orgs && orgs.length > 1 ? 1 : 0)) {
      const msg = document.createElement('span');
      msg.className = 'cu-error';
      msg.textContent = 'No usage data';
      bar.appendChild(msg);
    }

    return bar;
  }

  // ---------------------------------------------------------------------
  // Placement — find the composer anchor and insert the bar as the
  // previous sibling of its outermost reasonable wrapper. Re-run on every
  // refresh tick and via MutationObserver, since the SPA re-renders the
  // composer on navigation (new chat, switching conversations, etc.) and
  // wipes out anything injected inside it.
  // ---------------------------------------------------------------------
  function findComposerAnchor() {
    for (const selector of COMPOSER_ANCHOR_SELECTORS) {
      const el = document.querySelector(selector);
      if (el) return el;
    }
    return null;
  }

  function placeBar(bar) {
    const anchor = findComposerAnchor();
    if (!anchor) return false;

    // Walk up to the anchor's form (or a few levels up) so the bar sits
    // above the whole composer card, not squeezed against the text box.
    const wrapper = anchor.closest('form') || anchor.parentElement;
    if (!wrapper || !wrapper.parentElement) return false;

    if (bar.nextSibling === wrapper && bar.parentElement === wrapper.parentElement) {
      return true; // already correctly placed
    }

    wrapper.parentElement.insertBefore(bar, wrapper);
    return true;
  }

  // ---------------------------------------------------------------------
  // Main loop
  // ---------------------------------------------------------------------
  let orgs = null;
  let currentOrgId = null;

  function onOrgChange(newOrgId) {
    currentOrgId = newOrgId;
    try { localStorage.setItem(ORG_STORAGE_KEY, newOrgId); } catch (_) { /* ignore */ }
    tick(); // refresh immediately with the newly picked org
  }

  async function tick() {
    try {
      if (!orgs) orgs = await resolveOrgs();
      if (!currentOrgId) currentOrgId = pickDefaultOrgId(orgs);
      const data = await fetchUsage(currentOrgId);
      const bar = renderBar({ orgs, currentOrgId, data, onOrgChange });
      placeBar(bar);
    } catch (err) {
      // Org may have changed / session expired — clear cache so the next
      // tick re-resolves instead of repeating a stale failure forever.
      orgs = null;
      currentOrgId = null;
      try { localStorage.removeItem(ORG_CACHE_STORAGE_KEY); } catch (_) { /* ignore */ }
      const bar = renderBar({ error: err.message || String(err) });
      placeBar(bar);
    }
  }

  function start() {
    injectStyles();
    tick();
    setInterval(tick, REFRESH_MS);

    // Re-place the bar whenever the composer area re-renders (route change,
    // new chat, etc.) — cheap check, no re-fetch.
    const observer = new MutationObserver(() => {
      const bar = document.getElementById(BAR_ID);
      if (bar) placeBar(bar);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    start();
  } else {
    window.addEventListener('DOMContentLoaded', start);
  }
})();
