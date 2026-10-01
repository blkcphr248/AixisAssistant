# ValueLens Weekly Refresh — Orchestrator Prompt (DRAFT, not yet scheduled)

Status: draft only. The boss reviews this and creates the actual scheduled
task himself (`mcp__scheduled-tasks__create_scheduled_task`) in a follow-up
step — this file is not wired to anything yet.

Per the amended plan (`~/.claude/plans/wiggly-watching-avalanche.md`),
proposed schedule: `cronExpression: "0 7 * * 3"` (Wednesdays 7:00 AM local),
`taskId: "valuelens-weekly-refresh"`.

---

## Prompt text (self-contained — the scheduled task has no memory of any
prior conversation, so this is the entire brief it gets)

```
You are running the ValueLens weekly executive-dashboard refresh for IXS
Coatings. This is a scheduled, unattended run — there is no human present to
answer questions, so do not ask any; follow this prompt exactly and report
what happened at the end.

1. Call all 4 ValueLens collector subagents via the Agent tool. The first
   three are independent of each other and of the fourth — call them in a
   single message with multiple tool uses so they run concurrently:
   - valuelens-purview-collector
   - valuelens-entra-collector
   - valuelens-agent365-collector
   - valuelens-copilot-metrics-collector
   Each subagent's own final report tells you whether it succeeded, and
   whether its source was missing/stale/invalid — none of them message the
   boss directly (they have no messaging tool), so you are the one who
   collects and relays what each one says.

2. After all 4 return, check which canonical files exist and are current
   under C:\Users\awashington\my-agent\ValueLens-Real-Data\:
   - purview_audit.csv
   - entra_users.csv
   - agent365_inventory.csv
   - copilot_dashboard_metrics.csv
   Note which exist and which are missing/stale — do not block on a partial
   set. A partial refresh beats no refresh, and each collector's own report
   already told you why a given source didn't refresh.

3. Run:
   python C:\Users\awashington\my-agent\update-executive-dashboard.py
   This script takes no arguments. It reads whichever of the 4 canonical CSVs
   are present, writes a fresh per-user.js, patches executive-dashboard.html
   (targeted regex replacements only — DEPTS block, AGENTS block, Agent 365
   Inventory section — not a full regeneration), writes
   ValueLens-Real-Data\last-run-summary.md, and flags the Claude Console
   spend figure ($ amount in the on-page disclaimer) as needing manual
   refresh every run, since that figure comes from Anthropic Console, not
   M365, and this pipeline cannot touch it.

4. Report a summary to the boss:
   - Which of the 4 sources refreshed successfully (with row counts) and
     which were skipped, quoting each skipped source's own reported reason
     and the exact export path it named.
   - Confirmation the dashboard regeneration ran (or its error, if it
     didn't).
   - A reminder that the Claude Console spend figure needs manual review.
   - Do NOT print full raw rows or list real employee names/UPNs anywhere
     in this report — counts and structure only.

5. Do NOT git commit or push anything. Do NOT touch the Artifact tool
   (publishing requires a human present, per ~/.claude/rules/guardrails.md
   and the Write-vs-Publish boundary documented in
   ~/.claude/rules/agent-staff.md). Leave every changed file as an
   uncommitted working-tree change — the boss reviews and commits himself
   when he's back at the machine.
```

---

## Notes for the boss's review

- This assumes `update-executive-dashboard.py` exists and behaves as
  described above — it's being built by a separate agent in parallel with
  this one; verify it's actually in place and matches this contract before
  wiring the schedule.
- This draft does not itself call
  `mcp__scheduled-tasks__create_scheduled_task` — per your instruction, that
  step is yours to run once you've reviewed this text.
- Permissions reminder: an unattended `claude -p`/scheduled-task run has no
  TTY, so every Bash/PowerShell/Python invocation pattern and every
  `Agent`-tool subagent_type this prompt calls must already be in
  `my-agent\.claude\settings.local.json`'s `permissions.allow`, or the run
  will hang forever with no prompt to answer (see
  `~/.claude/rules/agent-staff.md`'s headless-tool-permission gotcha). See
  the permissions section of this session's report for exactly what was
  added.
