# Backend / Admin Pages — Build Spec

How to actually build the five backend-ish pages found in the Aug screenshots (**Agent Assignment**, **Signal Integrations**, **Workflows In Action**, **Context**, **End of Day / Human Intelligence**) into the app, plus a new **Settings** tab the source material never had — designed to match everything already established in `MATTAR-DEMO-MAP.md`, `HUB-DIAGRAM-SPEC.md`, `OTHER-HUB-DIAGRAMS-SPEC.md`, and `BACKEND-SYSTEM-MAP.md` rather than bolted on.

**One page needs no separate spec:** "Mattar Command Centre" (Aug build) and "Operational Awareness" (Sep build) are the same page — you already have that pixel-precise in `HUB-DIAGRAM-SPEC.md`. Just reskin it gold/amber if you want the Aug-era theme instead of the Sep-era green/blue one; the structure is identical.

---

## 0. Where everything sits in the nav

The current live rail (documented in `MATTAR-DEMO-MAP.md`) has 11 items under one flat "EXECUTIVE" section. Rebuild it as the Aug build actually had it — **three labeled sections**, which is also where the 5 backend pages and the new Settings tab slot in:

```
INTELLIGENCE HIERARCHY™                    (icon: eye)          → Operational Intelligence / Operational Awareness
  Operational Intelligence   (icon: activity/pulse)               "Understand what is happening."
  Business Intelligence      (icon: bar-chart)                    "Understand why it is happening."
  Strategic Intelligence     (icon: compass)                      "Decide what to focus on next."

ORGANISATIONAL EXECUTION™
  Agent Assignment           (icon: briefcase)                    "Assign work to AI agents."
  Workflows In Action        (icon: gear)                         "Monitor work as it happens."
  Mattar Command Centre      (icon: target/radar)                 "Coordinate execution."

MATTAR ECOSYSTEM™
  Interactive Demo           (icon: play, highlighted/accent)     "Experience Mattar in action."
  Build Your Own Mattar™     (icon: layers)                       (external link)

SYSTEM   ← new section, add this
  Signal Integrations        (icon: plug/radio)                   "Connect the tools you use."
  Context                    (icon: book-open)                    "Teach Mattar about your org."
  Settings                   (icon: sliders — NOT the gear used above, avoid icon collision)  "Configure your workspace."
```

Each top-level nav item keeps the pattern already established everywhere else: small-caps eyebrow label, big page title, one-line subtitle, a `RETURN TO AWARENESS` / `×` control top-right, and (where relevant) the 3-step breadcrumb bar at the top — `MATTAR <HIERARCHY-NAME>™` on the left, `CURRENT · <VERB PHRASE>.` on the right, three step-pills with arrows between them, current step highlighted gold/amber.

**Icon collision note:** the Aug build already uses the gear icon for "Workflows In Action." Don't reuse it for Settings — use a distinct sliders/toggles icon so the two are visually distinguishable at a glance in the collapsed icon-only rail.

---

## 1. Agent Assignment (the agent marketplace)

Source: `Agent-Main.png`. Full agent list already catalogued in `BACKEND-SYSTEM-MAP.md` §1 — 35 agents, 7 categories, 5 installed by default.

**Header block:**
- Title "Agent Installations" + subtitle "Install the agents that watch your business. Each agent turns live signals into operational intelligence inside Mattar."
- Inline counters: `N installed` / `M available` / a `Demo only` badge (amber outline, small caps)

**Filter bar:** a search input (magnifying-glass icon, no visible label) + pill-button category filters: `All`, `Core`, `Finance & Revenue`, `Operations & Supply`, `Customer & Support`, `Growth & Marketing`, `People & Workflow`, `Intelligence & Coordination`, `Automation`. Active filter pill gets the gold/amber fill; inactive pills are outlined only.

**Agent card** (4-column grid, responsive down to 1 column):
```
┌────────────────────────────────┐
│ [icon-badge]          [Popular] │  ← "Popular" badge only on standout agents, top-right
│                                  │
│ Agent Name                       │  ← bold, white
│ One-line description of the job  │  ← muted, 2 lines max
│                                  │
│ CATEGORY LABEL      [Install]    │  ← small-caps category bottom-left,
└────────────────────────────────┘     button bottom-right: "Install" (outlined) →
                                        "Uninstall" (filled gold) once installed
```
Icon badge: same `h-8 w-8` rounded-square (not circle, unlike the hub-diagram nodes) treatment, filled gold for installed/Core agents, outlined/muted for available ones — reuse the icon-badge component from the hub diagrams but square instead of round to visually distinguish "catalog item" from "live hub node."

**State toggle:** clicking `Install`/`Uninstall` should update the header counters live and move the card's badge state — this is the one place in the whole product where a genuinely stateful, non-decorative toggle makes sense to build for real (unlike "Ask Mattar" or "Add Agent," which the live demo left as no-ops).

---

## 2. Signal Integrations (the tool-connection marketplace)

Source: `Operrational Intelligence-Signal Intergration.png`. Full catalog in `BACKEND-SYSTEM-MAP.md` §2 — 44 tools, 7 categories, 4 connected by default (Gmail, Xero, Stripe, Shopify).

**Header block:** title "Signal Integrations" + subtitle "Connect the tools your business already uses. Every connection becomes a live signal feeding What Matters Today™." Same counter pattern: `N connected` / `M available` / `Demo only` badge.

**Filter bar:** `Search in...` input + category pills: `All`, `Email & Comms`, `Finance & Accounting`, `Sales & CRM`, `Commerce & Ops`, `Data & Productivity`, `Marketing`, `People & Workflow`.

**Integration card** (4-column grid) — near-identical to the agent card, but note two differences:
```
┌────────────────────────────────┐
│ [icon-badge]          [Popular] │
│                                  │
│ Tool Name                        │
│ One-line description             │
│                                  │
│ CATEGORY LABEL     [Connect]     │  ← "Connect" (outlined) → "Disconnect" (filled gold)
└────────────────────────────────┘
```
Connected tools' icon badges render **filled/branded** (the tool's own accent color, e.g. Gmail red, Xero blue, Stripe purple, Shopify green) rather than the uniform gold — that's the one visual tell distinguishing this page from Agent Assignment, where every installed agent uses the same gold treatment regardless of category.

**This is the page that gives every `SOURCE-TOOL` tag on the Alerts page (`XERO`, `SHOPIFY`, `ZENDESK`, `HUBSPOT`, `INTERCOM`, `DISPATCH CLOUD`) its meaning** — build the Alerts page's signal-source tag as a foreign key into this integration catalog, not a free-text string, so connecting/disconnecting a tool here actually changes what can show up as a signal source there.

---

## 3. Workflows In Action (execution monitor)

Source: `Workflows In Action-Main.png`. This is the busiest page in the whole product — 11 stacked sections, each its own component:

1. **4 stat tiles** — Active Workflows, Waiting for Human, Completed Today, Requires Attention.
2. **Live Execution Timeline** — named workflow rows (`Lead Qualification`, `Invoice Approval`, ...), each with a status line (`RUNNING · ETA 2 mins` / `WAITING FOR FINANCE`), a horizontal progress bar, and a % readout.
3. **Execution Pipeline** — 4-column Kanban (`Queued`/`Running`/`Waiting`/`Completed`), each column headed by its count, cards are just short labels.
4. **AI Workforce** — a compact live-status strip, one small card per agent: icon, name, one-word status, a colored dot (green=idle/done, amber=working). Reuse the agent-card component at its smallest size variant.
5. **Human Work Queue** — a list of named people (draw from the "Team Activity" roster in `BACKEND-SYSTEM-MAP.md` §7) each with a task label and a "Waiting Nm/Nh" readout.
6. **Cross-Organisational Flow** — a single vertical pipeline diagram: boxes joined by down-arrows, one highlighted (current step). This is the same "pill-chain" pattern used elsewhere (Cognition Flow, Growth-page pipelines) just rendered vertically instead of horizontally — same component, different `direction` prop.
7. **Execution Metrics** — 4 stat tiles: Workflows Running, Average Completion Time, AI Completion Rate, Human Bottlenecks.
8. **Execution Bottlenecks** — 4 labeled horizontal bars (`Waiting on Humans/Systems/Customers/AI`), each with a % value.
9. **Executive Attention** — 3 cards, each a named blocked item with a status pill (`Waiting`/`Blocked`) and an elapsed-time readout.
10. **Automation Health** — 4 stat tiles: Automation Health %, Failed Today, Average Runtime, Connected Systems (this last one should read live from the Signal Integrations connected-count).
11. **Organisational Throughput** — a 4-stage funnel readout: Work Started → Work Completed → Still Running → Average Flow Time.
12. **Live Activity Feed** — auto-scrolling timestamped one-liners, same ticker component used everywhere else (Alerts, Projects, Reports).

Build sections 7–11 as configurable/reorderable dashboard widgets if you want this page to double as the template for a future custom-dashboard feature — they're already visually modular (each is its own bordered card with a "SECTION 0N" eyebrow label).

---

## 4. Context (organization onboarding / knowledge base)

Source: `Operrational Intelligence-Content.png`. This is Mattar's onboarding form — "teach the system about your business" — and it's the one page that should NOT follow the card-grid pattern; it's a linear settings-form page, numbered by section (`01 Overview` → `10 Documentation` → `11 Current business goals`):

1. **Organisation Overview** — name, industry, employee-count range, operated countries, revenue range, business model, free-text "describe your organisation" box.
2. **How is your organisation structured?** — a repeatable Department block (Department name, Owner, Responsibilities, Success Metrics) + quick-add chips (`+ Sales`, `+ Marketing`, `+ Technology`, `+ HR`, `+ Procurement`, `+ Custom Department`).
3. **Leadership Team** — repeatable person cards (initials avatar, name, title, scope) + quick-add role chips (`+ CEO +COO +CTO +CMO +CFO + Operations Director + Custom Leader`).
4. **What matters most this year?** — a drag-reorderable ranked list (numbered 1–5) + quick-add chips (`Cash Flow`, `Litigation`, `Profits`, `Compliance`).
5. **Products & Services** — repeatable cards: name, status pill (e.g. `CRITICAL`), description, target customer, + "Add Product/Service" button.
6. **Who are your customers?** — ideal-customer free text, segment dropdown, primary industries, largest customer types.
7. **Company language** — a glossary table: acronym → definition (e.g. `FBA → Fulfilment by Amazon`), + "Add Item."
8. **Operating rhythm** — repeatable cadence cards (name, day/time, attendees) — Daily Stand-up, Weekly Leadership, Monthly Board Review, Quarterly Planning, Annual Strategy Review, + "Add Operating Rhythm."
9. **Documentation** — a drop-zone ("Teach Mattar using your existing knowledge — drop SOPs, policies, process maps, key strategy docs, annual reports, meeting notes, playbooks or training material") + a small stats row (docs count, pages, topics, a `Ready` status pill).
10. **Current business goals** — a checklist of goal statements with checkboxes + "Add Objective."
11. **Future knowledge sources** — a grid of not-yet-connected integration logos specifically for *knowledge* ingestion (Google Drive, SharePoint, Notion, Confluence, Slack, Microsoft Teams, HubSpot, Salesforce, OneDrive) — a filtered subset of the same Signal Integrations catalog, category `Data & Productivity` + `Sales & CRM` overlap.

**Bottom summary bar (sticky or end-of-page):** "What Mattar Understood" — a generated paragraph synthesizing everything entered, plus an "Organisation Understanding Score" progress bar (e.g. 86%) and an "Improve Understanding →" CTA. This score should visibly go up as more of sections 1–11 get filled in — it's the one place in the product that should feel like a literal completion meter, not a themed re-skin of something else.

---

## 5. End of Day / Human Intelligence (manual signal submission)

Source: `Operrational Intelligence-Human Intelligence.png`. Two-column layout: a submission form (left, ~65% width) and a live results rail (right, ~35% width).

**Form fields** (all in a bordered card, title "Submit Operational Intelligence"):
- Submitted By (text) · Department (select)
- Date (date picker, defaults today) · Priority (select: Low/Medium/High)
- Submission Type (select — "Categorise the signal")
- "What happened today?" (large free-text box)
- A voice-input affordance next to the title: a pill button reading `🎤 Voice: "Mattar, log operational concern"` — same decorative-until-wired treatment as the "Ask Mattar" voice bar elsewhere; don't over-invest in making this functional unless you're building real speech-to-text.
- Collapsible "Structured Intelligence Fields" sub-section (optional, labeled "adds precision for AI correlation"): Observed Impact, Potential Risk, Suggested Action, Escalated To, Urgency Level (select), Related Department, Linked Client/Supplier, Estimated Business Impact — 8 fields in a 2-column layout.
- Footer buttons: `Save Draft` (outlined) / `✨ Submit Signal` (filled gold).

**Right rail, top-to-bottom:**
- **Intelligence Pattern Detection** — cards for recurring themes the system claims to have noticed across submissions, each with a trend-type badge (`Recurring`/`Trend`/`Watch`) and a one-line frequency stat.
- **AI Correlation Engine** — one worked example: a quoted human submission, a bullet list of "Live System Signals" it correlates against, and a highlighted "AI Conclusion" box (amber border) stating what the correlation implies.

**Below the form, full-width — Live Intelligence Feed:** "Live" badge, then a list of submitted-entry cards, each: submitter avatar+name+department, timestamp, a category/severity badge pair top-right (`Warehouse Issue` / `⚠ Warning`), the submission text, a "Detected Themes" tag row, a "Linked Signals" bullet list, and a highlighted "Potential Impact:" line at the bottom.

**This page is the actual mechanism behind the live Alerts page's "Human Signals" panel** — every quoted note there (`"Supplier relationship feels unstable." — LEADERSHIP NOTE`) is this form's output. Wire them to the same underlying `human_submissions` table rather than treating Alerts' Human Signals as a separately-seeded list.

---

## 6. Settings — new page, designed to fit (not sourced from screenshots)

None of the 22 screenshots show a Settings page — it doesn't exist in either build. Here's a design that slots into the established visual language rather than looking bolted on, covering the configuration surface every other page implies but never exposes directly.

**Nav placement:** new `SYSTEM` section at the bottom of the rail (see §0), below `MATTAR ECOSYSTEM™`. Icon: sliders/toggles, distinct from the Workflows-In-Action gear.

**Page shell:** same modal-overlay pattern as every other page — small-caps eyebrow `MATTAR™ · WORKSPACE SETTINGS`, title "Settings", subtitle "Configure how Mattar watches and works for your organisation." `RETURN TO AWARENESS` top-right.

**Left sub-nav within the page** (this page is the one place a secondary in-page nav makes sense, since it's inherently a settings-panel pattern, not a dashboard):
```
General
Agents          → deep-links to Agent Assignment (reuse that page's component, don't duplicate)
Integrations    → deep-links to Signal Integrations (same — reuse, don't duplicate)
Notifications
Team & Access
Appearance
API & Webhooks
Billing
Danger Zone
```

**General:** workspace name, timezone, week-start day, default currency, language — plain label/input rows in a single bordered card, matching the Context page's form-row styling.

**Notifications:** a table of signal severities (`Critical`/`Warning`/`Healthy`/`Intelligence`) × delivery channels (`In-app`/`Email`/`Slack`/`SMS`) with toggle switches at each intersection — reuses the same severity color-coding already established on the Alerts page (`red`/`amber`/`green`/`blue`) so a Critical row reads red across the whole table. Add a "Quiet hours" time-range picker below it.

**Team & Access:** a member list (avatar, name, email, role dropdown: `Owner`/`Admin`/`Member`/`Viewer`, last-active timestamp, remove button) + an "Invite teammate" email input + button. Populate the demo seed with the same stable roster from `BACKEND-SYSTEM-MAP.md` §7 (Jake, Ron, Shyni, Kev Blackburn, Avery, Taylor, Morgan, Rowan) so Settings' team list, Workflows In Action's Human Work Queue, and Executive Briefing's Team Activity all reference the *same* underlying people table — that consistency is exactly what the source material was missing (two disconnected mock rosters) and worth fixing in a real build.

**Appearance:** theme toggle (the product is dark-only in every capture — keep it dark-only, or add a light mode as a genuinely new capability if you want one), and a state-color picker for the Awareness Field / hub-diagram theme (green/amber/red/blue per `HUB-DIAGRAM-SPEC.md` §"state color" note) — this is where you'd expose the "swap the gradient per status" behavior documented there as an actual user-facing setting rather than a hardcoded value.

**API & Webhooks:** an API key row (masked value + regenerate/copy buttons) + a webhook-endpoints list (URL, event types subscribed, status dot) + "Add endpoint" — mirrors the integration-card list pattern but for outbound instead of inbound connections.

**Danger Zone:** bordered in red/critical, not gold — export workspace data, transfer ownership, delete workspace. This is the one card on the whole page that should break the gold-accent convention on purpose, matching the `CRITICAL` severity red used everywhere else in the product.

**Billing:** current plan card, usage meters (matches the "Automation Health"/stat-tile pattern — e.g. "Signals processed this month: 1,250 / 5,000"), payment method, invoice history table.

Every section on this page reuses a component that already exists somewhere else in the product (stat tile, toggle row, card list, form row, ticker) — deliberately, so Settings doesn't require inventing new UI, just recombining what the rest of the app already established.
