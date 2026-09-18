# Mattar — Backend System Map

Synthesis of `C:\Users\awashington\Pictures\Mattar\` (screenshots from an **Aug 1–2 2026 build**) against the live crawl of the **Sep 17–18 2026 build** documented in `MATTAR-DEMO-MAP.md` and the two hub-diagram specs. These are two snapshots of the same product ~6 weeks apart — the older one exposes the marketplace/catalog screens and much deeper page content that the current live demo trims down to a shorter, punchier version. Together they show the whole machine, not just the parts the current public demo bothers to render.

## The one-sentence version

Every front-end panel you've already mapped is a **view onto three things**: a catalog of **30 installable agents**, a catalog of **44 tool integrations**, and a fixed **6-stage signal pipeline** (`Detected → Classified → Correlated → Agent Assigned → Influences Pursuit → Updates Awareness`) that's identical byte-for-byte between the Aug and Sep builds. That pipeline is the real spine of the product — everything else is presentation.

---

## 1. The agent catalog (`Agent Assignment` screen — not present in the live Sep demo)

35 total (5 installed by default, 30 more to install), across 7 categories. This is the actual roster the live demo's "Executive Agents" page only shows a curated ~10 of.

**Core (always installed):**
| Agent | Job |
|---|---|
| Finance Agent | Tracks invoices, cashflow, payments & receivables |
| Operations Agent | Monitors fulfilment, SLAs & warehouse health |
| Customer Agent | Listens to complaints, churn signals & support load |
| Growth Agent | Scans pipeline, revenue & expansion intent |
| Executive Agent | Coordinates agents & surfaces strategic risk |

**Finance & Revenue:** Receivables Agent (chases overdue invoices), Cashflow Agent (14/30/90-day forecasts), Payments Agent (recovers failed Stripe/card payments)

**Operations & Supply:** Supplier Agent (escalations & lead-time risk), Inventory Agent (stock/sell-through), Fulfilment Agent (SLA breaches & dispatch slippage)

**Customer & Support:** Sentiment Agent (complaint spikes & churn), Support Load Agent (ticket pressure), Retention Agent (at-risk accounts & save plays)

**Growth & Marketing:** Pipeline Agent (deal velocity), Marketing Agent (ad spend/ROAS/campaign health), Analytics Agent (traffic/conversion anomalies)

**People & Workflow:** People Agent (headcount/focus time/meeting load), Inbox Agent (email→operational pressure), Calendar Agent (focus time/meeting density), Docs Agent (policy/contract changes)

**Intelligence & Coordination:** Risk Agent (cross-function risk aggregation), Compliance Agent (regulatory/policy drift), Intelligence Agent (synthesizes signals into strategic narrative), Watchtower Agent (always-on radar), Observer Agent (long-horizon trend watching)

**Automation:** Automation Agent (triggers workflows on pressure thresholds), Responder Agent (drafts replies/next actions), Accelerator Agent (unblocks stalled deals/tickets/shipments), Org Agent (cross-team handoffs & ownership)

**What this means for the live demo:** the "Executive Agents" page you crawled (Executive, Finance, Operations, Growth, Focus, Recovery, Coordination, Care) is a **renamed, trimmed subset** of this catalog — "Focus/Recovery/Care" in the live build map roughly to "People Agent/Retention Agent/Sentiment Agent" here. The full 30-agent marketplace concept didn't survive into the September build's UI, but the underlying agent-card component (name, status word, one-liner, workload/activity/confidence) is identical.

## 2. The integration catalog (`Signal Integrations` screen — also cut from the live Sep demo)

44 total (4 connected by default: **Gmail, Xero, Stripe, Shopify**), across 7 categories:

- **Email & Comms:** Gmail, Outlook, Slack, MS Teams, Intercom, Zendesk
- **Finance & Accounting:** Xero, QuickBooks, Stripe, PayPal, Wise, GoCardless
- **Sales & CRM:** HubSpot, Salesforce, Pipedrive, LinkedIn Sales Nav
- **Commerce & Ops:** Shopify, WooCommerce, Amazon Seller, ShipStation, Dispatch Cloud
- **Data & Productivity:** Google Sheets, Microsoft Excel, Notion, Airtable, Google Drive, Dropbox, Google Calendar
- **Marketing:** Google Analytics, Google Ads, Meta Ads, Mailchimp, Search Console, Webflow
- **People & Workflow:** BambooHR, Deel, GitHub, Zapier, Make, Twilio

**This is the missing link you asked for.** Every `SOURCE-TOOL` tag on the Alerts page's Signal Stream (`XERO`, `SHOPIFY`, `ZENDESK`, `HUBSPOT`, `DISPATCH CLOUD`, `INTERCOM`, `SENTRY`, `EMAIL`) is literally one of these 44 catalog entries — confirmed matching exactly in the fully-scrolled Aug-build Alerts screenshot (`SHOPIFY`, `ZENDESK`, `DISPATCH CLOUD`, `HUBSPOT` all appear as live signal sources there too). `SENTRY` wasn't in the visible catalog grid — either further down the list (cut off in the screenshot) or added between builds; treat it as real either way since it shows up as a live signal source in both builds.

## 3. The Intelligence Hierarchy — the real backbone

Both builds share one structural idea, stated almost word-for-word on the Aug build's Architecture page and the Sep build's Architecture page: a **3-tier stack**, each tier a full page in the Aug build (`Operational Intelligence`, `Business Intelligence`, `Strategic Intelligence`), collapsed into one summary panel ("Intelligence Layers") in the Sep build.

| Tier | Question | Aug-build page sections |
|---|---|---|
| **Operational Intelligence** | "What is happening?" | Context (org profile, departments, leadership, priorities, products, customers, terminology, operating rhythm, uploaded docs) · Signals (raw events: emails, tickets, alerts, system events, customer issues, finance events) · Human Intelligence (submitted observations — see §4) · Operational Overview |
| **Business Intelligence** | "What does it mean?" | Trends · Patterns · Correlations · Department Intelligence · Business Overview → feeds a "Morning Briefing" (named greeting, £ impact estimate, effort-required estimate) → BI Score, £ revenue protected, £ cash recovered, risks prevented, hours saved → AI Intelligence Summary + Predicted Future (7/30/90-day confidence-scored predictions) → Top Actions (ranked, each with "if ignored" cost, recommended action, expected outcome, one-click "Execute action") → Cross-System Intelligence (explicitly names which 2+ integrations correlated to produce a finding) → Live Event Timeline → System Learning (a running list of process improvements the system claims to have identified) |
| **Strategic Intelligence** | "What should we do?" | Executive Briefing · Priorities · Risks · Opportunities · Decisions · Strategic Overview → "What Matters Long Term" (multi-year horizon) → Strategic Outlook, Strategic Priorities (each with confidence, supporting signals, recommendation, expected £ value) → Future Timeline (90 days/6 months/1 year/3 years) → Strategic Themes (progress bars) → Capabilities to Build (current % vs desired %) → Emerging Strategic Risks (confidence + expected timeframe) → Investment Recommendations (ROI/payback/impact) → Future Scenarios (A/B/C/D projected-revenue comparison) → "What The Organisation Has Learned" → Executive Questions |

**Mapping to the live Sep demo:** the current "Intelligence Hub" page is essentially the **Operational tier's Signals/Cognition machinery** (Cognition Flow, Correlation Engine, Prediction Engine, Pattern Recognition, Intelligence Memory) with the Business and Strategic tiers' content folded into "Executive Briefing" and "Architecture." The £-value action cards, the "if ignored / recommended action / expected outcome" pattern, and the confidence-scored predictions are the same component reused everywhere in both builds — build that card once.

## 4. Human Intelligence — the "End of Day" submission form

A page not present at all in the live Sep crawl (or possibly folded into "Calendar," which was a stub there — worth checking if it moved). This is the **manual signal-injection form**: name, department, date, priority, submission type, free-text "what happened today," plus optional structured fields (Observed Impact, Potential Risk, Suggested Action, Escalated To, Urgency, Related Department, Linked Client/Supplier, Estimated Business Impact) and a voice-input affordance (`"Mattar, log operational concern"`).

Right-hand side shows this feeding straight into the intelligence layer in real time:
- **Intelligence Pattern Detection** — recurring themes flagged across submissions (e.g. "Repeated Supplier Coordination Issues — 3 submissions in 5 days")
- **AI Correlation Engine** — pairs one human submission against live system signals and states an "AI Conclusion" (e.g. human note "Warehouse team overloaded today" + system signals "shipment delays +18%, SLA alerts in fulfilment, staffing reduction logged" → conclusion "Operational pressure confirmed across fulfilment systems")
- **Live Intelligence Feed** — a public log of submissions with detected themes, linked signals, and a stated "Potential Impact"

This is the concrete mechanism behind every "LEADERSHIP NOTE" / "TEAM OBSERVATION" quote you already saw surfacing in the live Alerts page's "Human Signals" panel — that panel is this form's output, not a separate thing.

## 5. Organisational Execution — Agent Assignment → Workflows In Action → Command Centre

A 3-step funnel in the Aug build, absent from the Sep nav (possibly replaced by "Projects/Engine Room"):

- **Agent Assignment** = the marketplace in §1.
- **Workflows In Action** = an execution-monitoring page: Active Workflows/Waiting for Human/Completed Today/Requires Attention counters → Live Execution Timeline (named workflows with ETA + progress bar, e.g. "Invoice Approval — Waiting for Finance — 61%") → Execution Pipeline (Kanban: Queued/Running/Waiting/Completed) → **AI Workforce** live-status strip (same agent-card pattern, tiny) → **Human Work Queue** (named people, e.g. "Kev Blackburn — Approve Supplier — Waiting 12m" — that name matches the real person behind the `kevblackburn.com` links in the live public demo funnel) → **Cross-Organisational Flow** (a literal vertical pipeline: Customer Email → Customer Success Agent → Finance Agent → Operations Agent → Warehouse → Customer Updated → Completed) → Execution Metrics → Execution Bottlenecks (Waiting on Humans/Systems/Customers/AI, as % bars) → Executive Attention queue → Automation Health (uptime %, failures, avg runtime, connected systems count) → Organisational Throughput (Work Started → Completed → Still Running → Avg Flow Time) → Live Activity Feed.
- **Mattar Command Centre** = exactly the same Input→Core→Output layout as the live "Operational Awareness" page, gold-themed instead of blue/green, with a literal disabled state on voice: `"Ask Mattar (Disabled in Demo)"` — direct proof that the decorative-chat finding from the live crawl was true from the start, not a regression.

## 6. What's deeper in the Aug build than what you crawled live

Three pages I confirmed go **much further** in the Aug full-scroll captures than what the Sep live crawl surfaced (the live crawl likely stopped scrolling before the true bottom, or this content was cut in the redesign):

- **Reports/Growth**: after the stats+hub+feed you already have, it continues into Growth Signals, a full Revenue Pipeline (Prospects/Qualified/Active Negotiations/Pending/Closed/Future — each with count, £ value, win rate, risk), Opportunity Engine, Expansion Windows, Marketing Intelligence, Customer Acquisition Focus, Revenue Forecasting at 30/60/90 days and 12 months (each with confidence % and a driver list), a Growth Correlation Engine (the same factor-chip pattern as Intelligence Hub), a "Growth Friction Detected" panel, Growth Pursuits, and a closing Growth Agent recommendations block with risks & predictions.
- **Projects/Engine Room**: continues into an Execution Heatmap (department-by-department activity grid), Fulfilment Operations, Delivery/client-satisfaction stats, a Workflow Engine (named workflows with owner, status, ETA), a Project Control Centre (named initiatives with risk level), Prediction Intelligence, Bottleneck Detection, an Operational Timeline (Past/Now/Soon/Future), Team Coordination (department-pair relationship cards — same pattern as Executive Agents' "Coordination Network"), Predictive Operations, Operational Pursuits, and an Operations Output block of per-agent recommendations.
- **Alerts/Signals**: confirmed identical Signal Journey 6-step pipeline and Signal Correlation clustering as the live build — this page didn't get trimmed, it's just genuinely this deep in both builds.

If you're rebuilding, treat the live Sep crawl as the **authoritative visual/color spec** (that's what the two hub-diagram spec files are pixel-precise about) and treat these Aug full-scrolls as the **authoritative content depth** — i.e. build each page's skeleton and top sections to the Sep spec, then extend each with the additional sections listed above rather than stopping short.

## 7. The mock cast of characters

Two separate small rosters get reused across the Aug build rather than randomizing per page — worth preserving if you're seeding realistic demo data, since a shuffling cast is one of the things that makes a mock feel fake.

- **"Team Activity" roster — Jake, Ron, Shyni, Kev (Blackburn)** — reused identically across three different widgets in the same session: the Workflow page's "Human Team" node row (wired directly into the architecture diagram, not just listed), the Workflows In Action page's "Human Work Queue" (e.g. "Kev Blackburn — Approve Supplier — Waiting 12m"), and the Executive Briefing page's "Team Activity" feed. "Kev Blackburn" is the same name behind the live public demo's `kevblackburn.com` links — the mock data was clearly seeded from the founder's own name.
- **"Human Team" roster — Avery (Engineering), Taylor (Finance), Morgan (Sales), Rowan (Organic Marketing)** — a *separate* set of 4, specific to the Architecture page's "Connected Systems" org-chart widget. Doesn't overlap with the Jake/Ron/Shyni/Kev set.

What doesn't stay stable is the **greeted user's name** on Executive Briefing / Architecture ("Good morning, Avery" / "Good afternoon, Morgan" / "Good morning, Alex" / "Good morning, Kev" all appeared across different captures) — that one field randomizes per load while the surrounding team rosters don't. Model it that way: a small number of fixed named-employee records feeding "activity" widgets, plus a separate randomized "current viewer" name for the greeting.

## 8. How it all actually connects — the real pipeline

Putting every source together, here's the one flow that's consistent across every page, every screenshot, and both builds:

```
Integration (one of 44 catalog tools, e.g. Xero)
   ↓ emits a raw event
Signal ("Cashflow pressure detected · 14d horizon", tagged FINANCE · XERO)
   ↓ Signal Journey step 1-2
Detected → Classified  (Operational Intelligence tier)
   ↓ step 3
Correlated  (cross-referenced against other signals + human submissions —
             Business Intelligence tier's Correlation/Cross-System Intelligence)
   ↓ step 4
Agent Assigned  (one of the 30-agent catalog, e.g. Cashflow Agent / Finance Agent)
   ↓ step 5
Influences Pursuit  (feeds a Live Pursuit Engine card, e.g. "Margin Protection")
   ↓ step 6
Updates Awareness  (rolls up into the central hub diagram's health score,
                    the Executive Briefing's stat tiles, and — at the top —
                    Strategic Intelligence's priorities/risks/opportunities)
```

Every front-end panel you've already got specced is a window onto one stage of this pipeline. The hub diagrams are literally *Updates Awareness*, rendered. The Signal Stream and Correlation Engine panels are *Correlated*. The agent cards everywhere are *Agent Assigned*. Nothing on any page is inventing new data — it's all the same six-stage event moving through, viewed from a different angle per page. That's the actual "puzzle," and it fits together cleanly: build the pipeline once as your data model, then build each page as a filtered view + a themed hub-diagram render of the same underlying signal/agent/pursuit records.
