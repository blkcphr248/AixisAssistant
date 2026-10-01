# Copilot Resource: Day-One Plan

Draft, 2026-09-30. Sources: Anson's Outlook mail, Teams chats, Workflows/Facilitator meeting recaps (Aug 1 to Sep 30), and a full read of the second-brain vault. Jev scoring of the vault is pending Anson's approval (see the end).

**Assumption:** the plan is written for the role, not the person. Kunal's contract decision is open today, and the AI Leadership recap of Sep 29 has a new Copilot hire targeted for Oct 1. Swap the name when it settles.

## Decisions to make before day one

1. **Who fills the role.** Anson asked Claudia (Sep 30) whether to end Kunal today or extend 30 days. Claudia wants Kunal on Cash Forecasting and Contract Management. That conflicts with the Copilot-resource scope Anson drafted on Sep 3. Pick one. A person split across both does neither.
2. **Access.** Anson's own words on Sep 30: extending means more admin rights for Azure AI, Agent 365, and Copilot. Decide the scoped-down set first (read-only, sandbox-only). Nothing wider until Anson watches it run.
3. **License.** Yaritza's Sep 25 swap list included Kunal's Copilot seat going to Regina Salmon. Confirm whether that went through. A Copilot resource with no Copilot seat is dead on arrival.
4. **Ticket system.** The role draft says ServiceDesk Plus is the system of record. Mail shows ServiceNow now (INC and SCTASK numbers, migration war room). Fix the role doc.

## Week 1: nothing needs a new decision

Ordered by what unblocks the rest.

| Day | Work | Why it comes first | Source |
|---|---|---|---|
| 1 | Accounts, license check, Copilot Studio maker access in a **sandbox** environment, ServiceNow AI queue access | Prior devs lost days to licensing (Sep 2) | Teams, Sep 2 |
| 1 | Read the Aug 31 Canada Benefits action plan and Sep 1 reply | Best-documented open defect | Roderick email |
| 1-2 | Restore or confirm the Power Platform sandbox (request 130305) | No safe place to test today; live and WIP agents share one environment | Kunal, Aug 28 |
| 2-3 | Get Application Insights on the Benefits agents (request 130588) | Every reliability fix needs telemetry first | Siddharth, Sep 3 |
| 2-4 | Canada Benefits "drops the response" root cause, plus a "Something went wrong" screen and logging | HR hyper-care item; Roderick asked for a findings doc | Roderick, Aug 31 / Sep 1 |
| 3 | Fix IXS Tech Assist 2.0 org visibility and the duplicate-on-publish problem | Anson could not find it on Sep 16; still unresolved | Yaritza, Sep 16 |
| 4 | Verify the "IXS IT Public Knowledge Vault" Dataverse for Teams environment still exists | Deletion warning went out Sep 8; Tech Assist may depend on it | Kunal email, Sep 8 |
| 5 | Answer the open A2A question (does ServiceNow call Tech Assist, or the reverse?) and decide re-point vs. retire | Unanswered since Sep 23; seven-day window was floated | Kunal, Sep 23 |

## Weeks 2 to 4: build and enable

### A. Agent reliability and governance (owner: Copilot resource, approver: Anson, Tier 2 items with Talena)
- Central transaction logging and fallback messaging for both HR Benefits agents.
- US Benefits changes HR asked for: ask clarifying questions first, keep plans separated, remove form and document references.
- Late-Oct HR review prep (Brandon and Claudia want it; Anson and Roderick hold a placeholder).
- Agent registry cleanup: pull the Agent 365 inventory, tag each agent to an owner, feed the quarterly recertification.

### B. Champion enablement (the Sep 28 decisions, made concrete)
- Targeted 1-on-1s for waiting champions: Theo (financial data and a large deck), Greg (Copilot in PowerPoint follow-up), Joel (Snowflake approach).
- Record the Copilot webinars. First topic: new capabilities and roadmap. Fold the proposed Oct 16 and Oct 23 sessions into them.
- Write up every 1-on-1 solution once, as a reusable card.
- Address the "shyness with integrated systems" pain point Yaritza heard from Teresa. The fix is giving Copilot context, not more training.
- Use Copilot to document its own use cases per department. The discovery meetings (LINE-X, Quality, HR, IT, Process Engineering, Ultimate Linings, H&S, PMO) already produced the raw notes.

### C. Demand and seat evidence (feeds the FY26-27 budget)
- Build a Copilot seat-request intake agent. It captures department, business case, and current Copilot Chat usage. Vault fact: 572 people use Copilot Chat without a seat, 34 departments have demand and zero seats, 135 of 136 seats are active.
- Monthly refresh of Copilot Agent Central metrics (adoption, active users, prompts per user). Today Anson edits the web part properties by hand.

## Ideas mined from the vault (Copilot software dev)

Read manually. Jev has not scored these.

| Idea | Where it lives | Copilot fit | Notes |
|---|---|---|---|
| Copilot Agent Central metrics auto-refresh | copilot-agent-central-v2-deployment | High | SPFx web part properties are hand-set now; drive from the ValueLens/PAX pipeline |
| Seat-request intake agent | valuelens-data-correction | High | Turns the 572-person demand finding into a governed workflow |
| Copilot impact dashboard feature-engagement view | link-shortlist-2026-09-29 (item 3) | High | Microsoft feature; configure and report, no build |
| M365 Copilot configuration checklist | link-shortlist (item 1) | High | Admin guide for adoption and governance settings; a fast checklist deliverable |
| Champion prompt library and playbooks | 45-day-ai-adoption-cycle (WS2, folder 02) | High | Prompt library already exists in the cycle folder |
| ServiceNow AI ticket trend as adoption metric | connector-roadmap (SDP `A.I` group trend) | Medium | Same idea, new system; re-point the saved query |
| License and shelfware report via Graph `subscribedSkus` | connector-roadmap | Medium | PowerShell, read-only; helps seat-reallocation authority decision |
| Message Center and Service Health feed | connector-roadmap | Medium | Would have caught the Shadow AI page not shipping |
| AI Command Center KnowledgeBase integrity fixes | ai-command-center | Medium | Content assertions, refuse-to-grade-empty-set; unresolved since Aug 1 |
| Ujigami device-URL database rebuild | gfx-ujigami-rebuild | Low | Not Copilot; only as a Power Platform/Dataverse candidate |
| LINE-X service classification | line-x-classification-tool | Low | Design assumes a Claude API key. IXS has none. Needs a redesign (Azure OpenAI or AI Builder) before it counts |
| Cash forecasting | Teams, Sep 4 / Sep 30 | Not Copilot | Claudia wants Claude + Snowflake MCP, prompt-based, human in the loop. Keep it off the Copilot resource's plate unless Anson decides otherwise |
| Chief of Staff (Copilot + Claude) | Teams, Sep 21 | Partial | Kunal delivered flow doc and mockups Sep 23. No go-ahead since. The Copilot Studio custom-connector half fits; the FastAPI backend needs hosting and Tier 3 review |

## Guardrails that bind this role

- Tiering: Tier 1/2 approvals are Anson's, Tier 3 is joint with Talena. Any write-back, custom connector, or new data source is at least Tier 2.
- No customer PII, financial account data, HR records, or regulated data in prompts, retrieval indexes, or connectors without a named exception. The HR Benefits agents are general knowledge for that reason.
- Delivery path: triage, security review, IT leadership review, CCB, pilot, test, document, production.
- New agents and automations start manual or plan mode.
- M365 tenant guardrails belong to Albion. Ask before touching them.

## Open blockers to raise, not solve

- AI policy sits with Francis; Agent Builder controls and premium-automation spend controls wait on it.
- Copilot automation pricing is unclear, with a risk of unexpected charges.
- The Sep 30 question on whether tenant guardrails need a CCB.
- No customer-portal connections (GM, Ford, Stellantis) for anything cash-related.

## Corrections to what came back from the research pass

- The research agent found no Sep 3 message assigning the Copilot role. The Sep 3 role draft exists: it is a Teams message from Anson to Claudia, written for Kunal. It is a draft sent for review, not an issued assignment.
- "Akshay" and "Mohammed Ashik" are unconfirmed as the same person. Check the name before it goes in any document.
- Skills for Kunal were never self-reported by email. Only Siddharth's skills email exists (Aug 7: Power Platform expert, Copilot Studio advanced).

## Not verified

- The Loop-page recaps (Facilitator "complete rundown" posts) could not be opened. Summaries only.
- Meeting transcripts were not pulled.
- Whether Kunal's Copilot seat was actually reassigned on Sep 25.
