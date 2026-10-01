# Technical Documentation — Jarvis Personal Agent Toolkit

## 1. Introduction

### 1.1 Purpose
This repository (`my-agent`) is a personal Claude Code agent workspace built around a persona called **Jarvis** — an operating partner that runs inside Claude Code and is extended by several companion sub-projects (voice interface, visual "face," desktop usage widget, install wizard) plus a set of internal reporting/dashboard scripts for IXS Coatings' Copilot/Claude adoption tracking. This document describes the technical shape of everything currently checked into the repo so a future session (human or AI) can install, configure, run, and maintain it without re-discovering the same facts.

### 1.2 Scope
Covers every subproject present in this repo as of the latest commit (`a629379`): `backtalk/`, `ai-visualizer/`, `fullstack-agent/`, `ai-memory-vault/`, `claude-usage-widget/`, `claude-for-legal-skills/`, `tools/`, `deliverables/`, `mattar-demo-map/`, `graphify-out/`, the ValueLens/Copilot dashboard scripts, and the `.claude/` GSD multi-agent framework. Explicitly **out of scope**: the external Obsidian vault at `C:/Users/awashington/Projects/personal/second-brain`, and the `barehands` gesture-control project (referenced by name but not present in this repo).

### 1.3 Audience
Anson Washington (repo owner/operator) and any future Claude Code session working in this directory. Assumes familiarity with Claude Code, PowerShell, and basic Python/Node tooling; does not assume prior context on this specific repo.

---

## 2. System Overview

### 2.1 Architecture
This is not a single application — it's a toolkit of independently runnable pieces that communicate through small local files rather than a network API:

- **Claude Code + `.claude/`** — the orchestration layer. Contains the GSD ("Getting Stuff Done") multi-agent framework: subagent definitions (`.claude/agents/gsd-*.md`), slash commands (`.claude/commands/gsd-*.md`), safety hooks (`.claude/hooks/*.js` — read-guard, secret-read-guard, write-guard, workflow-guard), and runtime state (`.claude/gsd-core/`).
- **backtalk** — a local voice front-end for a Claude Code session (push-to-talk mic in, local TTS out).
- **ai-visualizer** — a localhost-only browser UI that renders an animated "face" reacting to backtalk's state.
- **Signal bus** — the integration mechanism between backtalk and ai-visualizer: backtalk writes small state files (`.voice_state`, `.voice_waveform`, `.voice_loading_pid`, `.voice_alert`) into its own folder; ai-visualizer polls/reads them. No sockets, no message queue — just a shared directory read by both processes.
- **fullstack-agent** — a conversational installer/wizard (no application code of its own) that clones and wires together ai-memory-vault, backtalk, and ai-visualizer (and optionally barehands, from a separate repo).
- **ai-memory-vault** — a build script/spec that scaffolds an external Obsidian vault used as Jarvis's long-term memory; the vault itself lives outside this repo.
- **claude-usage-widget** — a standalone Electron desktop app (unrelated to the voice/face stack) that displays live Claude.ai usage against limits. Internally rebranded for IXS Coatings (`ixs-claude-usage`).
- **Reporting scripts** (root-level `.ps1`/`.py` files, `valuelens-*.html`, `executive-dashboard.html`, `ValueLens-Real-Data/`, `ValueLens-Sample-Data/`) — one-off, no-server dashboards and transform scripts for internal Copilot/Claude seat-utilization reporting. Not connected to the Jarvis agent stack.
- **claude-for-legal-skills** — an install package for Anthropic's official "Claude for Legal" plugin marketplace; independent of the rest of the repo.
- **deliverables/, mattar-demo-map/, graphify-out/** — static output artifacts (HTML/SVG diagrams, architecture specs, a generated knowledge-graph) from prior work sessions, not runnable services.

There is no central server and no shared database. Each piece is either a local CLI/desktop process or a static file bundle.

### 2.2 Technologies used

| Subproject | Language/runtime | Key frameworks & libraries |
|---|---|---|
| backtalk | Python 3.11–3.12 (`uv`-managed) | `claude-agent-sdk`, `faster-whisper` (local STT), `kokoro` (local TTS), `sounddevice`, `soundfile`, `pynput`, `httpx`, `numpy`, `webrtcvad` |
| ai-visualizer | Python 3 (stdlib only, server) + vanilla JS/HTML/Canvas | None — zero external dependencies by design |
| fullstack-agent | Shell/PowerShell + Claude Code wizard scripts | None (orchestration only) |
| ai-memory-vault | Markdown wizard script + Obsidian templates | Targets Obsidian (external) |
| claude-usage-widget | Node.js ≥18, Electron 41.x | `chart.js` 4.x, `electron-store` 8.x, `electron-builder` 26.x, `@electron/notarize` |
| tools/copilot-design-import | TypeScript, SharePoint Framework (SPFx) | React 17.0.1, Fluent UI 8.106.4, Gulp 4.0.2 |
| ValueLens / dashboard scripts | PowerShell, Python, static HTML/JS | None (no framework — hand-rolled HTML dashboards) |

### 2.3 Dependencies
- **External services:** Claude.ai / Claude Code CLI session (implicit auth for backtalk, ai-visualizer, fullstack-agent); ElevenLabs API (optional, for backtalk's premium TTS voice); Claude.ai's internal usage endpoints (`/api/organizations`, `/api/organizations/{id}/usage`) consumed by claude-usage-widget; Microsoft 365 / Exchange Online (OAuth2 client-credentials) consumed by `tools/Connect-M365Admin.ps1`.
- **Package managers:** `uv` (Python, backtalk/ai-visualizer), `npm` (Node, claude-usage-widget), no package manager for the pure-script pieces.
- **No shared/internal dependency** links the subprojects together at the code level — the only cross-project dependency is the file-based signal bus between backtalk and ai-visualizer.

---

## 3. Installation Guide

### 3.1 Prerequisites
- Claude Code CLI installed and logged in (required by backtalk, ai-visualizer, fullstack-agent, ai-memory-vault, claude-for-legal-skills).
- Python 3.11–3.12 and `uv` installed (backtalk, ai-visualizer).
- Node.js ≥18 and `npm` (claude-usage-widget).
- PowerShell (Windows) for the M365/ValueLens scripts.
- **This machine specifically:** CrowdStrike Falcon is installed and blocks execution of freshly-written, unsigned binaries (see § 9.3 Known Issues) — installation for backtalk and any `uv tool install`-based CLI must use the documented workaround below, not the projects' standard instructions as-is.

### 3.2 System requirements
- Windows 11 (this machine: Windows 11 Enterprise 10.0.26200), no discrete GPU — all local STT/TTS in backtalk must run CPU-only.
- Microphone and speakers/headset for backtalk.
- Local disk space for Whisper/Kokoro model downloads (backtalk) and for Electron build artifacts if building claude-usage-widget from source.

### 3.3 Installation steps

**backtalk (this machine's known-working method — do not use the documented `uv venv` flow, it is blocked by CrowdStrike):**
```bash
cd backtalk
uv pip install --python "C:/Users/awashington/AppData/Roaming/uv/python/cpython-3.12.14-windows-x86_64-none/python.exe" --break-system-packages -e .
```
Run with:
```bash
set PIP_BREAK_SYSTEM_PACKAGES=1
"C:/Users/awashington/AppData/Roaming/uv/python/cpython-3.12.14-windows-x86_64-none/python.exe" -m backtalk.main
```
Never run `uv run` or let a project-local `backtalk/.venv` be recreated — delete it if it reappears.

**ai-visualizer:**
```bash
cd ai-visualizer
python server.py
```
(or `run.bat` on Windows). Add `--mock` to demo without a live backtalk session.

**claude-usage-widget (from source):**
```bash
cd claude-usage-widget
npm install
npm start
```
Packaged builds: `npm run build:win` / `build:mac` / `build:linux` (electron-builder). Pre-built installers are also published via this fork's own GitHub Releases process (see `RELEASE_PROCESS.md`).

**fullstack-agent (fresh machine bootstrap of the whole voice/face stack):** run the documented one-liner clone-and-run command for your OS, which ultimately invokes `claude "set me up"` — this loads `fullstack-agent/CLAUDE.md` and its wizard script `fullstack-agent.md`, which clone and configure ai-memory-vault, backtalk, and ai-visualizer together and create Desktop shortcuts.

**claude-usage CLI tool (separate from claude-usage-widget, a `uv tool install`):** the compiled launcher stub is also blocked by CrowdStrike. Working fix already applied on this machine: a batch shim at `C:\Users\awashington\.local\bin\claude-usage.bat` that invokes the tool's venv `python.exe` directly against its `cli.py`.

**claude-for-legal-skills:** run `install-claude-for-legal.ps1` after Claude Code is installed and logged in; restart Claude Code afterward. Each plugin's `/*-legal:cold-start-interview` must then be run manually per plugin — this step is explicitly not automatable, nor is authorizing any third-party connector (DocuSign, Box, Egnyte, iManage, Everlaw, Ironclad, Slack, Jira/Asana/Linear).

---

## 4. Configuration Guide

### 4.1 Configuration parameters

| File | Belongs to | Key parameters |
|---|---|---|
| `backtalk/backtalk.json` (from `.example`, untracked) | backtalk | `agent_dir`, `name`, `ptt_key`, `voice`, `speed`, `resume_last_session`, `thinking_sound`, `mic_device`, ElevenLabs settings, permission mode (`ask` / `bypassPermissions`) |
| `ai-visualizer/ai-visualizer.json` (from `.example`) | ai-visualizer | `name`, `face` (default visualizer), `port` (default 8790), `bus_dir`/`signals_dir` (path to backtalk's state files), `thinking_sound`, `badge` |
| `.ua/config.json` | unidentified small tool | 24 bytes — contents not yet inventoried; flag for follow-up if this tool becomes load-bearing |
| `.claude/settings.json`, `.claude/settings.local.json` | Claude Code / GSD framework | permissions, hooks, marketplace registrations (e.g. Claude for Legal) |

### 4.2 Environment setup
- `BACKTALK_CONFIG` — override path to backtalk's config file.
- `ELEVENLABS_API_KEY` — Windows fallback for the ElevenLabs key (macOS/Linux prefer OS keychain/`secret-tool`); never store this key in `backtalk.json` itself.
- `PHONEMIZER_ESPEAK_LIBRARY` — backtalk TTS dependency path.
- `PIP_BREAK_SYSTEM_PACKAGES=1` — required on this machine when installing/running backtalk against uv's shared base interpreter (see § 3.3).

### 4.3 External services integration
- **ElevenLabs** (optional) — premium TTS voice for backtalk. Key stored in OS keychain/secret-tool or `ELEVENLABS_API_KEY`, never in JSON config.
- **Claude.ai** — claude-usage-widget authenticates via an in-app browser login flow (`https://claude.ai/login`) that captures the `sessionKey` cookie through Electron's session API and stores it encrypted via `electron-store`. Supports `--profile=<name>` for multiple isolated accounts.
- **Microsoft 365 / Exchange Online** — `tools/Connect-M365Admin.ps1` uses OAuth2 client-credentials against `https://login.microsoftonline.com/{TenantId}/oauth2/v2.0/token`, scope `https://outlook.office365.com/.default`, via the `ExchangeOnlineManagement` module.
- **GitHub Releases** — claude-usage-widget checks `/releases/latest` for update notifications.

---

## 5. Usage Guide

### 5.1 User interface overview
- **backtalk** is a console/voice interface — no GUI of its own; push-to-talk key (configurable, `ptt_key`) starts/stops listening.
- **ai-visualizer** is a full-screen browser page served at `http://127.0.0.1:8790` (default) with four selectable visualizations (Circuit Board, Radial, Face in the Code, Neural Core) that react to backtalk's state.
- **claude-usage-widget** is a floating always-available Electron widget with a system tray icon, showing session and weekly usage, credits, and per-model breakdowns with a usage-history chart.

### 5.2 User authentication
- backtalk, ai-visualizer, fullstack-agent, ai-memory-vault: no login of their own — they inherit whatever Claude Code CLI session is already authenticated on the machine.
- claude-usage-widget: in-app "Login to Claude" browser flow; supports multiple profiles, each with its own isolated session/settings.

### 5.3 Core functionality
- Speak to backtalk via push-to-talk → local Whisper transcribes → Claude Agent SDK session processes the request → local Kokoro (or ElevenLabs) speaks the response, while writing state to the signal bus.
- ai-visualizer reflects that state (idle/listening/thinking/speaking) visually in real time.
- claude-usage-widget polls Claude.ai's usage endpoints and displays remaining session/weekly limits, alerting near thresholds.

### 5.4 Advanced features
- claude-usage-widget: multiple account profiles via `--profile=<name>`; historical usage graph (7-day) via Chart.js.
- backtalk: configurable permission mode (`ask` vs `bypassPermissions`) and session resume (`resume_last_session`).
- `.claude/` GSD framework: slash commands (`/gsd-*`) for multi-agent planning/execution workflows layered on top of any Claude Code session in this repo.

### 5.5 Troubleshooting
- **backtalk fails to launch / "Permission denied" on `python.exe`:** CrowdStrike is quarantining a freshly-written venv binary. Use the shared-interpreter workaround in § 3.3; delete any regenerated `backtalk/.venv`.
- **`claude-usage` CLI fails to run:** same CrowdStrike class of issue on the `uv tool install` launcher stub — use the `.local\bin\claude-usage.bat` shim, not the raw `Scripts\claude-usage.exe`.
- **ai-visualizer shows no reaction to voice:** confirm `bus_dir`/`signals_dir` in `ai-visualizer.json` points at the same folder backtalk is writing `.voice_state`/`.voice_waveform` into.
- **claude-usage-widget SSO login hangs:** documented and fixed in commit `4dcfde5` ("fix SSO login hang"); an "MFA-nag hang" issue is noted as fixed/worked-around in commit `b2732e6` but its detail wasn't re-verified in this pass — see that commit for specifics if it recurs.
- Each subproject also ships its own `TROUBLESHOOTING.md` (backtalk, ai-visualizer) or `INSTALL.md`/`QUICKSTART.md` (claude-usage-widget) with tool-specific detail beyond this summary.

---

## 6. API Documentation

None of the subprojects in this repo expose a public or internal API server. This section documents the external APIs they **consume**:

### 6.1 Endpoints (external, consumed only)
- `GET https://claude.ai/api/organizations` — list orgs (claude-usage-widget)
- `GET https://claude.ai/api/organizations/{organizationId}/usage` — usage/limits: session, weekly, credits, overage, per-model (claude-usage-widget)
- `POST https://login.microsoftonline.com/{TenantId}/oauth2/v2.0/token` — OAuth2 client-credentials token (tools/Connect-M365Admin.ps1)
- `GET https://api.github.com/.../releases/latest` and `/releases` — update checks (claude-usage-widget)

### 6.2 Request and response formats
Not documented beyond what's inferable from `main.js` in claude-usage-widget — these are Claude.ai's undocumented internal endpoints, subject to change without notice from Anthropic. No OpenAPI/schema exists for them in this repo.

### 6.3 Authentication and authorization
- Claude.ai endpoints: browser-captured `sessionKey` cookie, replayed via Electron's session/cookie API.
- Microsoft Graph/Exchange Online: OAuth2 client-credentials flow, scope `https://outlook.office365.com/.default`.
- No API keys or endpoints are exposed by any tool in this repo to outside callers.

---

## 7. Database Schema

**Not applicable.** No relational or document database exists anywhere in this repo. Persistence is limited to:
- Local JSON config files (`backtalk.json`, `ai-visualizer.json`, `.ua/config.json`)
- Local log files (`backtalk/logs/backtalk.log`, `ai-visualizer/server.log`)
- Local signal-bus state files (`.voice_state`, `.voice_waveform`, `.voice_loading_pid`, `.voice_alert`)
- `electron-store`'s local encrypted key-value store (claude-usage-widget) for credentials, settings, and cached usage history

There is no ERD, table definition, or relational constraint to document.

---

## 8. Testing

**No automated test suite exists for any subproject in this repo** (backtalk, ai-visualizer, claude-usage-widget, fullstack-agent, ai-memory-vault) — confirmed by absence of any `*test*` files or test-runner config.

### 8.1 Test plan
Not applicable — no test plan exists. `backtalk/.planning/codebase/TESTING.md` contains a *recommended, hypothetical* pytest structure that has not been implemented; treat it as a proposal, not a plan in force.

### 8.2 Test cases
Not applicable — none exist.

### 8.3 Test results
Not applicable. The only testing-adjacent artifacts in the repo are `deliverables/*.visual-check.*` files — automated visual-regression screenshots (light/dark, two resolutions) generated by the Archify diagramming skill to QA the static HTML diagram deliverables. These verify rendered documentation output, not application logic, and are not a substitute for a test suite.

---

## 9. Deployment

### 9.1 Deployment process
- **backtalk, ai-visualizer, fullstack-agent, ai-memory-vault:** no hosted deployment — these run entirely on the local machine. "Deployment" means pulling the latest git commit and re-running the install/run steps in § 3.3 (each ships an `update.sh`/`update.bat`).
- **claude-usage-widget:** the only piece with real CI/CD. `.github/workflows/{build-windows,build-macos,build-linux}.yml` build platform installers, triggered by git tags per the strict branching model in `RELEASE_PROCESS.md`: RC builds tagged off `develop` (`vX.Y.Z-rc.N`), formal releases merge `develop`→`main`, bump version, tag `vX.Y.Z`, then all three workflows run and publish artifacts to GitHub Releases (NSIS + portable exe for Windows, notarized DMG for macOS arm64/x64, AppImage for Linux x64/arm64).
- **No other subproject has any CI/CD** — confirmed no `.github/` directory exists anywhere else in the repo.

### 9.2 Release notes
- claude-usage-widget maintains `RELEASE_NOTES_1.7.X.md` and a rolling `STAGED_CHANGES.md` (cleared after each formal release) — treat those as the authoritative release notes for that subproject; not duplicated here.
- No other subproject maintains formal release notes; git commit history is the closest equivalent (see § 11).

### 9.3 Known issues and limitations
- **CrowdStrike Falcon blocks freshly-built, unsigned Windows binaries** on this machine — affects any project-local Python venv (`backtalk/.venv`) and any `uv tool install` launcher stub (`claude-usage`). Symptom: "Permission denied," not a missing-file error. Working fix: install into / run through an already-trusted interpreter directly, bypassing the freshly-written wrapper exe (see § 3.3). Durable fix (not yet done): a CrowdStrike exclusion for the affected paths, pending a request to the security team.
- **claude-usage-widget SSO/MFA login hangs** — SSO hang fixed in `4dcfde5`; an "MFA-nag hang" is referenced in commit `b2732e6` but not independently re-verified in this documentation pass.
- **`tools/copilot-design-import`** has a documented concern: a hard-coded Copilot URL in `CopilotAgentCentralWebPart.ts` line 21 (per existing `.planning/codebase/` notes) — not re-verified directly in this pass.
- **barehands** (gesture-control "hands") is referenced by backtalk/fullstack-agent as an optional companion but is **not present in this repo** — it lives in a separate GitHub repo and must be cloned independently if wanted.

---

## 10. Support and Maintenance

### 10.1 Troubleshooting guide
See § 5.5 above for cross-cutting issues. Each subproject also carries its own dedicated troubleshooting doc:
- `backtalk/TROUBLESHOOTING.md`
- `ai-visualizer/TROUBLESHOOTING.md`
- `claude-usage-widget/INSTALL.md`, `QUICKSTART.md`

### 10.2 Frequently asked questions (FAQs)
No dedicated FAQ document exists in this repo. Common questions are answered inline in each subproject's `README.md` and `CONTRIBUTING.md`.

### 10.3 Contact information
This is a single-operator personal toolkit (Anson Washington). No support desk or shared ownership exists. Upstream open-source pieces (backtalk, ai-visualizer, fullstack-agent, ai-memory-vault) are authored by `jaredrhod` on GitHub — file issues against those upstream repos for bugs unrelated to this machine's local configuration. claude-usage-widget is an internal IXS Coatings fork of a third-party open-source project (`phuryn`-adjacent lineage) — internal changes are tracked via this repo's own git history and `RELEASE_PROCESS.md`.

---

## 11. Change Log

### 11.1 Version history
Root repo, most recent commits (`git log --oneline -20`):

```
a629379 revert: remove Claude Usage Inline userscript
d8f80cf feat: add Claude Usage Inline userscript
fe82e14 chore: add Claude for Legal install package
c1b3f8e docs: add Mattar demo site map, backend build specs, and architecture diagrams
336caad feat: per-person drill-down (pseudonymous) with People and Seat Candidate views
0613142 feat: reframe dashboard on seat utilization; drop the value model
77b8433 fix: correct Copilot figures overstated 7.6x by transform script
86b4a22 feat: rebuild Executive Dashboard in single-screen fintech layout
a49a682 feat: add Claude adoption tab to Executive Dashboard
a1bc070 feat: enhanced interactive ValueLens dashboard with 5 analysis tabs
948612d feat: ValueLens real data transformation and interactive dashboard
28d40d6 chore: add ValueLens sample data for Power BI local CSV setup
4a9afd2 chore: add tools and utilities directory structure
8a9ecd7 docs: add project configuration and agent setup
ef80cf3 docs: map existing codebase
```

claude-usage-widget (nested repo), notable recent commits:
```
b2732e6 bake wordmark into icons + document MFA-nag hang
66e855c rebrand to IXS Coatings (restore IXS logo palette, run like a service)
fdce58f restyle to GFX Solutions brand colors
4dcfde5 fix SSO login hang / remove coffee button / personalize "Usage Spent"
a1941c5 Release v1.7.6
```

### 11.2 Change summary
- Repo started as agent tooling setup + codebase mapping, then absorbed ValueLens/Copilot adoption reporting (with a corrected 7.6x overstatement bug), an Executive Dashboard rebuild, a Mattar demo site spec, a Claude for Legal install package, and (briefly, then reverted) a Claude Usage Inline userscript.
- claude-usage-widget went through three rebrand passes (GFX Solutions → IXS Coatings) and one SSO/login stability fix on top of its upstream OSS base.

---

## 12. Glossary

### 12.1 Terms and definitions
- **Jarvis** — the persona/operating-partner identity this Claude Code session runs under in this repo, defined in root `CLAUDE.md`.
- **backtalk** — the local voice (speech-in/speech-out) interface subproject.
- **ai-visualizer** — the localhost browser "face" subproject that visualizes agent state.
- **Signal bus** — the shared local state files (`.voice_state`, `.voice_waveform`, etc.) that let backtalk and ai-visualizer communicate without a network connection.
- **fullstack-agent** — the conversational installer/wizard that assembles the other subprojects.
- **ai-memory-vault** — the scaffold/spec for the external Obsidian-based long-term memory vault.
- **GSD ("Getting Stuff Done")** — the multi-agent orchestration framework living under `.claude/` (agents, commands, hooks) used for structured planning/execution workflows in Claude Code.
- **ValueLens** — the internal Copilot/Claude seat-utilization and adoption reporting effort (scripts + dashboards at repo root and in `ValueLens-*-Data/`).
- **Vault** — the external Obsidian second-brain at `C:/Users/awashington/Projects/personal/second-brain`; explicitly out of scope for this document.
