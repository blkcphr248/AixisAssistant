# Mattar™ Interactive Demo — Full Map for Rebuild

Source: `https://mattar.dev/demo` → "Interactive Demo" tile → embeds `https://mattar.dev/demo-preview?demo=1` in an iframe (that URL also works standalone — that's how this crawl was done, so scrolling/DOM tools work normally).

Stack fingerprint: React SPA bundled by Vite, Tailwind CSS (utility classes, no CSS framework component names), lucide-react icons (each icon is its own chunk), custom-built floating/radial-diagram canvas (no recognizable drag library in the HTML — likely hand-rolled with inline `style` positioning). No real backend for demo actions — see "What's real vs decorative" below.

## Global shell (present on every page)

- **Left icon rail** (collapsed sidebar, ~64px wide, hover/click reveals label): 11 nav destinations, top to bottom:
  1. Operational Awareness (eye icon)
  2. Executive Briefing (grid icon)
  3. Intelligence Hub (brain icon)
  4. Executive Agents (network/nodes icon)
  5. Workflow (network/nodes icon, variant)
  6. Architecture (brain icon, variant)
  7. People (users icon) — **not implemented**, see below
  8. Projects (rocket icon) — internally labeled "Engine Room"
  9. Calendar (calendar icon) — **not implemented**
  10. Reports (bar-chart icon) — internally labeled "Future Revenue / Growth"
  11. Alerts (warning-triangle icon)
- **Persistent animated background**: a full-bleed radial "radar" canvas (concentric circles, drifting dots, glow color shifts by system state — green/amber/red) sits behind *every* page at z-index 0. Short pages (e.g. Alerts) visibly show it bleeding through below their content — confirmed this isn't a glitch, it's a permanent ambient layer.
- **Bottom-fixed "Ambient Intelligence" voice bar**: WAKE / Mute / STOP / "ASK MATTAR™" buttons + a message textbox + Send button + a small "Workspace · 0 Source" badge + Hide button. **Decorative**: typing a message and clicking Send does nothing (no response, no state change, field doesn't even clear).
- Each nav destination renders as a **full-screen modal overlay** on top of the awareness canvas ("RETURN TO AWARENESS" / "CLOSE" / "×" to dismiss), not a route change — the URL doesn't change between them.
- A live clock + date (e.g. `09:38:12 · FRIDAY, SEP 18`) is pinned bottom-left on most pages.
- First load always shows a **pre-wake state**: an orb + "PRESS ENTER TO WAKE MATTAR™" pill. Pressing Enter (with the page focused) or waiting triggers a short color-flash animation; the underlying dashboard content is already in the DOM regardless — the "wake" gate is cosmetic, not a real loading state.

## What's real vs. decorative (important for rebuild priorities)

| Feature | Behavior |
|---|---|
| "ASK MATTAR™" chat input | **Decorative.** No response ever fires. |
| "Agent Creation Studio" Add Agent | **Decorative.** Typed name stays in the field; no agent is added. |
| Signal Stream cards (Alerts page) | **Functional.** Clicking a signal populates the "Signal Detail" / "Signal Journey" panel with real content tied to that signal. |
| Insight Stream cards (Intelligence Hub) | Content auto-rotates on a timer through a small set of canned templates — not user-triggered, but does change. |
| All stats/numbers | Client-side mock data (`mockData-*.js` chunk seen in network capture) — cosmetic, re-randomizes/cycles on reload, not wired to anything real. |

## Page-by-page

### 1. Operational Awareness (home / default state)
Screenshots: `01-operational-awareness.png`, `00-prewake-orb.png` (pre-wake state)

- Center: SVG radial diagram, "MATTAR™ CORE" — nodes for 11 domains arranged in a circle: Finance, Operations, Communication, Growth, Energy, Focus, Health, Relationships, Recovery, Calendar, Strategy.
- Top badge: "AWARENESS FIELD" + a dynamic status phrase (cycles: "Momentum Building" / "Escalation Forming" / "Revenue Expansion Window").
- **Agent Presence** panel: 7 agent cards, each with name, one-word status (COORDINATING / MONITORING / STABLE / SCANNING / LISTENING / SENSING), a subtitle, and a one-line dynamic insight:
  - Executive Agent — Strategic readiness
  - Finance Agent — Cashflow · Payments
  - Operations Agent — Fulfilment · SLA
  - Growth Agent — Expansion timing
  - Focus Agent — Deep work windows
  - Recovery Agent — Energy · workload balance
  - Coordination Agent — Communication load
- **Input / Streaming** panel: live-feed ticker of one-liners, each tagged with a severity (CRITICAL / WARNING / HEALTHY / INTELLIGENCE) and a category (FINANCE / OPERATIONS / GROWTH / CUSTOMER / STRATEGY / FOCUS / ENERGY / CALENDAR). Examples: "Tier 1 customer payment failed · £48k" [CRITICAL·FINANCE], "Pipeline movement · 5 deals advanced" [INTELLIGENCE·GROWTH].
- **Contextual Awareness** panel: 3 counters (Critical / Pressure / Healthy) + "Operating Environment" name + one-line description.
- **Coordination** panel: 4 short cross-agent relationship lines (e.g. "Finance ↔ Recovery — pressure absorption").
- **Live Pursuit Engine** panel: a 4-card KPI/goal tracker, each with a label, target, status (ON TRACK / AHEAD), a progress bar, and "N actions · M awaiting":
  - Margin Protection — +£100K Cashflow
  - Fulfilment Stability — 99.5% SLA
  - Growth Pursuit — Revenue Expansion
  - Stability Pursuit — Customer Retention
  - Plus a "Predicted Trajectory" status word (REPRIORITISING / HOLDING PLAN / ACCELERATING GROWTH — cycles).
- All these cards are **floating/absolutely-positioned panels** scattered over the radar background with visible corner resize-handle glyphs — visually a freeform canvas, though no drag library fingerprint was found in the HTML (likely custom pointer-event code).

### 2. Executive Briefing
Screenshots: `02-executive-briefing-top.png`, `02-executive-briefing-bottom.png`

- Header: personalized greeting — **"Good morning, Avery"** (name varies elsewhere — see Architecture page, which greets "Alex"; not a persisted identity, just mock copy).
- "Daily Executive Briefing" button (top right) + date/time.
- **Today's Executive Summary**: 4 stat tiles — New Signals, Intelligence Events, Strategic Opportunities, Requires Attention — each with a vs-yesterday delta.
- **Top Priority** card: one headline initiative (e.g. "Launch AI Executive Team webinar"), a description, an impact tag (£ value), and a status chip.
- **Executive Team Recommendations**: 4 role-based agent cards (CGO/Growth, CFO/Finance, COO/Operations, CEO/Strategic), each with: status chip (Opportunity/Healthy/Requires Attention), one-line finding, a "Recommendation" box, a confidence % progress bar, and a right-aligned outcome tag (e.g. "Above Plan", "Save ~£210/mo").
- **Executive Team Overview**: a hub-and-spoke node diagram — "MATTAR" (Executive Core) in the center connected to 5 role nodes (CGO/Growth, CX/Customer, CFO/Finance, CEO/Strategic, COO/Operations) — plus a floating **"Agent controlling… [Interrupt]"** pill, implying an automation is mid-action and can be stopped.
- Same 4 agent cards repeat in a denser list format lower on the page (confidence %, "Last: <recommendation text>").

### 3. Intelligence Hub
Screenshots: `03-intelligence-hub-top.png`, `03-intelligence-hub-bottom.png`

- Header: "MATTAR™ · COGNITION / Intelligence" — "Connecting signals, context, history, goals, and human observations into operational understanding."
- Stats bar (7 tiles): Intelligence Health, Insights Today, Predictions Running, Correlations, Confidence, Learning Velocity, Awareness Accuracy.
- **Intelligence Core** hub diagram — 5 spokes: Signals (raw events), Observations (leadership voice), Context (operating environment), Goals (desired outcomes), History (past patterns).
- **Cognition Flow** — the core architecture pipeline, drawn as a horizontal chain: **Signals → Context → Correlation → Prediction → Recommendation → Awareness**.
- **Insight Stream**: filterable (All/Operational/Strategic) card grid — each card: category tag, confidence word (Very High/High/Medium), a one-line insight, and a "Goal · X" tag. Auto-rotates through ~8 canned insights.
- **"Why Mattar™ Believes This"** explainability panel (changes with whichever insight is showing): a confidence badge + two/four sub-panels: Signals Used (bullet list), Historical Patterns, Human Context, Agents Contributing.
- **Correlation Engine**: "Relationships humans miss" — factor-chip chains joined by `+` leading to a named correlation with a severity tag, e.g. `Customer complaints rising + Supplier delays + Warehouse bottlenecks → Fulfilment Risk Increasing [HIGH]`.
- **Prediction Engine**: "What is likely to happen next" — list of predicted events, each with an icon, title, time horizon (~N days), one-line rationale, and a confidence % + progress bar.
- **Cause & Effect Map**: chain-of-consequence diagrams, e.g. `Supplier delay → Inventory shortage → Dispatch slowdown → Customer complaints`.
- **Pattern Recognition**: "Rhythms the system has learned" — list of named patterns (Weekly/Monthly/Event-driven/Conditional/Recovery) each with a 0–100 score.
- **Intelligence Memory**: "What was predicted vs what actually happened" — 4 historical cards (e.g. "Tier 1 Churn Risk · April" — Predicted vs Occurred vs Accuracy %).

### 4. Executive Agents
Screenshots: `04-executive-agents-top.png`, `04-executive-agents-creation-studio.png`

- Header: "MATTAR™ · AI WORKFORCE" — "…continuously operating AI workforce monitoring, coordinating, and pursuing outcomes."
- Stats bar (7 tiles): Agents Online, Active Tasks, Coordinations Today, Recommendations, Risks Monitored, Pursuits in Progress, Workforce Health.
- **Agent Command Core** hub diagram — spokes: Executive, Finance, Health, Focus, Operations, Coordination, Growth, Care (8 total; overlaps with the personal-life domains from page 1).
- **Workforce Roster**: filterable (All/Business/Personal) agent card list — each card: name, role subtitle, status word, one-line current task, and Workload/Activity/Confidence stats. Agents seen: Executive, Finance, Operations, Growth, Focus, Recovery, Coordination, Care.
- **Activity Stream**: a live-scrolling ticker of what agents are "doing right now", each timestamped.
- **Per-agent detail card** (Executive Agent shown by default): Business/Personal tag, mission one-liner, Tasks/Completed/Awaiting/Pursuits/Escalations stat row, "Monitors" list, "Can Detect" list, and an Accuracy/Accepted/Ignored/Prevented stat row.
- **Reasoning Feed**: left-column list of short first-person-style reasoning statements per agent (e.g. "GROWTH AGENT: Holding expansion outreach for 7 days — context unfavourable.").
- **Coordination Network**: "Who is working with whom" — pairwise relationship cards (e.g. "Finance ↔ Operations — Supplier ↔ receivables").
- **Recommendations list**: ranked action items per agent with priority (HIGH/MEDIUM), one-liner, and impact tag + confidence %.
- **Agent Creation Studio**: "Add a new operator to the workforce" — a name input + "Add Agent" button (decorative, see table above) + 8 "Suggested" preset chips: Amazon, Property, Marketing, Recruitment, Health, Travel, Wellbeing, Research Agent.

### 5. Workflow
Screenshot: `05-workflow-architecture-diagram.png`

This is the **full system architecture schematic** — the single most useful page for a rebuild. Header: "MATTAR™ · OPERATIONAL INTELLIGENCE WORKFLOW — Revealing intelligence architecture."

- **Inputs** (left column, 4 grouped categories):
  - Business Systems: Xero, Stripe, Shopify, Amazon, CRM, Warehouse
  - Communication: Gmail, Slack, Teams, Support
  - Human Context: EOD Submissions, Leadership Obs., Team Friction, Strategic Concern
  - Personal Context: Energy, Focus, Recovery, Calendar
- **Awareness** band: Operational Weather, Business Intelligence, Input, Risk States
- **Mattar™ Core — Operational Intelligence Engine** (center radial diagram), 8 processing stages: Signal Detection, Classification, Correlation, Pressure Mapping, Operational Weather, Agent Coordination, Pursuit Alignment, Recommended Action
- **Live Example Trace** (auto-playing walkthrough overlay): a concrete worked example chaining through the pipeline — `Xero · Overdue Invoice → Classifying · Cashflow Pressure → Finance Agent · Activating → Op. Weather · Pressure Forming → What Matters · Payment Recovery → Cashflow Pursuit · Updated`.
- **Outputs** (right column, 4 grouped categories):
  - Decisions: What Matters Today, Recommended Priorities, Executive Briefing, Predicted Outcomes
  - Output (agents): Finance, Operations, Executive, Growth, Focus, Recovery, Coordination Agent
  - Actions: Escalations, Draft Replies, Payment Chase, Workflow Triggers, Human Approvals
  - Pursuits: Cashflow, Growth, SLA, Recovery Pursuit

### 6. Architecture
Screenshot: `06-architecture-summary-page.png`

Functions as a condensed **one-page executive pitch summary**, combining elements of pages 2–4. Header greets **"Good morning, Alex"** (different mock name than page 2's "Avery" — confirms names are randomized copy, not a real session identity).

- **Intelligence Layers**: a 3-tier model —
  - Strategic Intelligence — "What should we do?" — Decisions·Priorities / Opportunities·Risks
  - Business Intelligence — "What does it mean?" — Patterns·Trends / Analysis·Insights
  - Operational Intelligence — "What happened?" — Events·Alerts / Monitoring·Updates
- **Intelligence Network**: org-chart-style diagram — "MATTAR" (Executive Intelligence Core) center, connected to COO Agent (Operations), CGO Agent (Growth), CFO Agent (Finance).
- **Human Team** roster: Avery (Engineering), Taylor (Finance), Morgan (Sales), Rowan (Organic Marketing).
- **Connected Systems** list + "Add Connection" button: Gmail, Calendar, Xero, Stripe, LinkedIn, YouTube, Meta Ads, CRM, Slack, Notion.
- **Today's Executive Summary**: New Signals, Intelligence Events, Strategic Opportunities, Requires Attention (same shape as page 2, different numbers).
- **Top Priority** card (same pattern as page 2).
- **Executive Agent Insights**: one-liner per agent (CGO/CFO/COO).
- **Team Activity**: 3 human-team activity lines with "On Track" status (names here — Riley, Avery, Rowan — don't fully match the "Human Team" roster above; another sign this is randomized mock copy, not consistent state).
- **Intelligence Flow**: a simpler linear restatement of the Workflow page's pipeline — `Signals → Operational Intelligence → Business Intelligence → Strategic Intelligence → Executive Agents → Actions & Results`.
- Footer tagline: "MATTAR™ AI EXECUTIVE OS · Turning Intelligence Into Impact."

### 7. People — **not implemented**
Clicking this nav item highlights its icon but the content area stays on whichever page you were already viewing. No unique screen exists behind it in this build.

### 8. Projects (internally "Engine Room" / Operations)
Screenshot: `07-projects-engine-room.png`

- Header: "MATTAR™ · ENGINE ROOM — Operations" — "…real-time visibility into execution, delivery, workflows and operational performance."
- Stats bar (7 tiles): Operational Health, Active Workflows, Projects Running, Tasks Today, SLA Performance, Bottlenecks, Op Efficiency.
- **Operations Core** hub diagram — spokes: Warehouse, Care, Support, Finance, People.
- **Live Operations Feed**: timestamped ticker, e.g. "Warehouse · Shipment arrived · 312 units inbound", "Operations · Supplier escalation created · contract review", "Project · Milestone completed · System migration phase 2."

### 9. Calendar — **not implemented**
Same behavior as People: nav icon highlights, no distinct content renders.

### 10. Reports (internally "Future Revenue" / Growth)
Screenshot: `08-reports-growth.png`

- Header: "MATTAR™ · FUTURE REVENUE — Growth" — "…scoring opportunities, momentum and future revenue."
- Stats bar (7 tiles): Growth Momentum, Pipeline Value (£), Revenue Opportunity Score, Opportunities Active, Acquisition Velocity, Expansion Windows, Revenue Growth Forecast (%).
- **Growth Core** hub diagram — spokes: Leads, Partners, Pipeline, Markets, Conversion.
- **Live Growth Feed**: e.g. "Strategy Agent · New expansion window forming · DACH region", "Growth Agent · Enterprise opportunity detected · Northbank Group", "Marketing Agent · Conversion rate improved across paid funnel."

### 11. Alerts
Screenshot: `09-alerts-signal-detail.png`

- **Signal Origin Map**: a radar with a center "Health" score (0–100) and 5 domain nodes (Finance, Human Context, Customers, Personal, Sales), plus an "Escalation Forming" badge.
- **Signal Stream**: filterable by 11 category tabs (All, Customer, Finance, Operations, Growth, Team, Leadership, Warehouse, Technology, Supplier, Personal, Human Context) with a "LIVE" indicator. Each card: icon, title, severity tag (WARNING/PRESSURE/HEALTHY/ESCALATION FORMING), and a source line — **`CATEGORY · SOURCE-TOOL · time · STATUS`** — the source tools named are fake integrations matching the Architecture page's "Connected Systems": XERO, SENTRY, INTERCOM, SHOPIFY, EMAIL.
- **Signal Detail** (functional — populates on click): shows a **Signal Journey** — a real 6-step vertical pipeline per signal: `Detected → Classified → Correlated → Agent Assigned → Influences Pursuit → Updates Awareness` (this is the same conceptual pipeline as the Cognition Flow / Workflow diagrams, restated per-signal).
- **Human Signals**: quoted notes attributed to a source type, e.g. `"Supplier relationship feels unstable." — LEADERSHIP NOTE`, `"Team morale seems low this week." — TEAM OBSERVATION`.
- **Signal Correlation**: groups related signals into a named cluster, e.g. "Operational Pressure Cluster" bundling "Webhook latency elevated" with several "Cashflow pressure detected" signals.

## Recurring visual/component patterns worth extracting as shared components

1. **Hub-and-spoke radial diagram** — reused on every page (Operational Awareness, Executive Briefing, Intelligence Hub, Executive Agents, Projects, Reports) with a labeled center node and 4–11 orbiting labeled nodes connected by thin lines. Only the node set and center label change.
2. **Stat tile row** — 4–7 tiles across the top of nearly every page: big number/word, small caption label, optional vs-yesterday delta with arrow glyph.
3. **Agent card** — icon + name + role subtitle + status word/color + one-line note + optional Workload/Activity/Confidence trio with a progress bar.
4. **Ranked recommendation/insight card** — category tag + severity/confidence badge + headline + supporting one-liner + right-aligned metric or outcome tag.
5. **Ticker/feed list** — timestamped one-liners with a colored dot and category tag, auto-scrolling or capped-height with inner scroll.
6. **Pipeline/flow diagram** — a left-to-right chain of labeled pill nodes joined by arrows, used identically (with different labels) on Intelligence Hub, Workflow, and Architecture.
7. **Modal page shell** — every nav destination is a full-screen overlay with a consistent header block (small caps eyebrow label · big page title · one-line subtitle) and a "return/close" control top-right.
