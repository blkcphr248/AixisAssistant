# Claude for Legal — install package

Installs the full "Claude for Legal" plugin marketplace (all 13 practice-area
plugins) from `anthropics/claude-for-legal`.

## What's in this folder

- **`.claude/settings.json`** — registers the `claude-for-legal` marketplace
  and lists all 13 plugins. Claude Code picks this up automatically once you
  trust this folder.
- **`install-claude-for-legal.ps1`** — PowerShell script that actually
  installs the marketplace and all 13 plugins in one run. (The settings.json
  above registers them but does not auto-install plugins that come from an
  external GitHub source — this script does that step.)

## Prerequisites

- **Claude Code CLI installed and logged in.** Check with `claude --version`
  in a terminal — if that fails, it's not installed. Install from
  https://claude.com/claude-code (or `npm install -g @anthropic-ai/claude-code`
  if Node is already set up), then run `claude` once and sign in with your
  Claude account before continuing.
- PowerShell (this is a Windows machine, so the built-in one is fine).

## How to install

1. Make sure Claude Code CLI is installed and you're logged in (see
   Prerequisites above — this is a one-time setup if you've never used
   Claude Code before).
2. Open this repo (`my-agent`) in Claude Code and trust the folder when
   prompted.
3. Open a PowerShell prompt in this folder and run:
   ```powershell
   .\install-claude-for-legal.ps1
   ```
4. Restart Claude Code.
5. For each plugin, run its cold-start interview so it learns your actual
   playbook, terminology, and escalation rules — skills read from this, so
   skipping it leaves everything generic. Example:
   ```
   /commercial-legal:cold-start-interview
   /privacy-legal:cold-start-interview
   ```
   Repeat for whichever plugins you're actually using. Each interview takes
   roughly 10-20 minutes.

## What this package does NOT automate

- **Cold-start interviews** — manual, per plugin, by design (this is where
  your firm/org-specific practices get encoded).
- **Connector authorization** — several plugins connect to real third-party
  systems (DocuSign, Box, Egnyte, iManage, Everlaw, Ironclad, Slack,
  Jira/Asana/Linear). Each connector needs a human to explicitly click
  "allow" the first time it's used — this can't be scripted, intentionally,
  so nothing gets silently authorized to touch those systems.
- **Deciding who authorizes what** — for a team-shared install, decide up
  front whether connectors are authorized centrally (one admin) or per user,
  before rolling this out broadly.

## The 13 plugins installed

| Plugin | Purpose |
|---|---|
| `commercial-legal` | Vendor/NDA/SaaS review, renewals, escalations |
| `corporate-legal` | M&A diligence, closing checklists, board consents |
| `employment-legal` | Hire/termination review, worker classification, investigations |
| `privacy-legal` | DPA review, DSAR response, PIA generation |
| `product-legal` | Launch review, marketing claims check, risk triage |
| `regulatory-legal` | Regulatory feed monitoring, policy diff, gap tracking |
| `ai-governance-legal` | AI use-case triage, impact assessments, vendor AI review |
| `ip-legal` | Trademark clearance, FTO, C&D, DMCA, OSS compliance |
| `litigation-legal` | Matter intake, portfolio status, demands, deposition prep |
| `legal-clinic` | Law clinic setup, student onboarding, intake, deadlines |
| `law-student` | Socratic drilling, case briefing, IRAC grading, bar prep |
| `legal-builder-hub` | Community skill discovery, installation with trust gates |
| `cocounsel-legal` | Thomson Reuters Westlaw Deep Research integration |

Source: https://github.com/anthropics/claude-for-legal
