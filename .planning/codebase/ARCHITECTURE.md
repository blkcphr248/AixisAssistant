<!-- refreshed: 2026-09-16 -->
# Architecture

**Analysis Date:** 2026-09-16

## System Overview

This is a **GSD (Getting Stuff Done) multi-agent orchestration framework** for Claude Code — a comprehensive system for managing AI-powered software development workflows. The architecture follows a parallel agent pattern where specialized subagents execute independently within isolated contexts, write documents directly, and report back to minimal orchestration.

```text
┌──────────────────────────────────────────────────────────────────────────┐
│                        User Interface Layer                               │
│  CLAUDE.md (Boot Config)  ← Commands (/.claude/commands/*.md)            │
│  "Jarvis" Identity        ← Entry points for /gsd-map-codebase, etc.    │
└────────────────┬─────────────────────────────────────────────────────────┘
                 │
                 ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                      Command Orchestration Layer                          │
│  /.claude/gsd-core/workflows/map-codebase.md                             │
│  ├─ Path validation (--paths flag support)                               │
│  ├─ Runtime capability detection (Agent tool availability)               │
│  ├─ Parallel agent spawning (up to 4 concurrent subagents)              │
│  └─ Result collection and documentation                                  │
└────────────────┬─────────────────────────────────────────────────────────┘
                 │
     ┌───────────┼───────────┬───────────┬──────────────┐
     │           │           │           │              │
     ▼           ▼           ▼           ▼              ▼
┌─────────┐ ┌────────┐ ┌────────┐ ┌──────────┐  ┌──────────────┐
│  Tech   │ │  Arch  │ │Quality │ │Concerns  │  │ Shared Tools │
│ Mapper  │ │ Mapper │ │ Mapper │ │  Mapper  │  │ (Utilities)  │
│(Focus: │ │(Focus: │ │(Focus: │ │(Focus:   │  │              │
│ tech)  │ │ arch)  │ │quality)│ │concerns) │  │ Hooks, Bins, │
│        │ │        │ │        │ │          │  │ Validators   │
└────┬───┘ └───┬────┘ └───┬────┘ └────┬─────┘  └──────────────┘
     │         │          │           │
     │ writes  │ writes   │ writes    │ writes
     │         │          │           │
     ▼         ▼          ▼           ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         Output Layer                                     │
│  .planning/codebase/                                                     │
│  ├─ STACK.md (from tech mapper)                                         │
│  ├─ INTEGRATIONS.md (from tech mapper)                                  │
│  ├─ ARCHITECTURE.md (from arch mapper — you are here)                  │
│  ├─ STRUCTURE.md (from arch mapper)                                     │
│  ├─ CONVENTIONS.md (from quality mapper)                                │
│  ├─ TESTING.md (from quality mapper)                                    │
│  └─ CONCERNS.md (from concerns mapper)                                  │
└─────────────────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| Boot Config | Defines "Jarvis" agent identity, startup sequence, and operational rules | `CLAUDE.md` |
| Commands | CLI entry points; define user-facing commands with tool access and required prerequisites | `.claude/commands/gsd-*.md` |
| Workflows | Procedural flow orchestration; spawn agents, collect results, validate state | `.claude/gsd-core/workflows/*.md` |
| Codebase Mapper Agents | Analyze codebase for a specific focus area (tech, arch, quality, concerns) and write documents | `.claude/agents/gsd-codebase-mapper.md` |
| GSD Tools (Node.js) | Low-level utilities for runtime detection, capability management, state tracking | `.claude/gsd-core/bin/*.cjs` |
| Hooks | Validation and safety gates (pre-tool, pre-commit, session-start) | `.claude/hooks/*.js` |
| Voice Interface (backtalk) | Speech-to-text and text-to-speech for Claude Code agent | `backtalk/` |
| Visualizer (ai-visualizer) | Real-time visual feedback for agent state (idle, listening, thinking, speaking) | `ai-visualizer/` |

## Pattern Overview

**Overall:** Distributed Multi-Agent Orchestration with Parallel Execution

**Key Characteristics:**
- **Parallel execution** — Multiple specialized agents run concurrently within isolated contexts
- **Direct document output** — Agents write results to `.planning/` without returning content to orchestrator (minimal context transfer)
- **Fresh context per focus** — Each agent spawned with focused scope reduces token contamination
- **Workflow-driven** — Procedural flows defined in Markdown + Bash, not hard-coded
- **Safety-first** — Hooks validate state before execution; capability ledger tracks permissions
- **Idempotent** — Workflows can be re-run safely; documents are refreshed/replaced, not merged

## Layers

**Entry Point Layer (Commands):**
- Purpose: Define CLI commands (`/gsd-map-codebase`, `/gsd-plan-phase`, `/gsd-execute-phase`, etc.)
- Location: `.claude/commands/gsd-*.md`
- Contains: Command metadata (name, description, allowed tools, prerequisites), execution context, process flow
- Depends on: Workflow definitions
- Used by: Claude Code session interpreter when user types `/command`

**Orchestration Layer (Workflows):**
- Purpose: Define procedural flows for executing work — handle branching, agent spawning, result collection, validation
- Location: `.claude/gsd-core/workflows/`
- Contains: Sequential and parallel steps (bash scripts, conditional logic, agent calls)
- Depends on: GSD Tools (Node.js utilities), agent definitions, configuration state
- Used by: Commands; workflows can invoke other workflows

**Agent Layer:**
- Purpose: Perform focused, domain-specific analysis or implementation work
- Location: `.claude/agents/gsd-*.md`
- Contains: Agent role definition, tools available, effort level, color coding for UI
- Depends on: Codebase, project context, and optionally project skills
- Used by: Workflows via `Agent()` tool calls with `subagent_type="gsd-codebase-mapper"` etc.

**Utility Layer (GSD Core):**
- Purpose: Low-level tooling — runtime detection, capability ledger, state management, validation
- Location: `.claude/gsd-core/bin/`, `.claude/gsd-core/references/`
- Contains: Compiled Node.js utilities (.cjs), reference documentation, templates, patterns
- Depends on: Node.js runtime, local filesystem
- Used by: Workflows via `gsd_run` command wrapper

**Safety Layer (Hooks):**
- Purpose: Validate state and prevent unsafe operations
- Location: `.claude/hooks/`
- Contains: Pre-tool validators (Read guard, Write guard, Secret read guard), pre-commit hooks, session hooks
- Depends on: Configuration state, permission ledger
- Used by: Claude Code runtime (automatically invoked before/after tool use)

**Voice & Visualization Layer (backtalk + ai-visualizer):**
- Purpose: Speech interface and real-time visual feedback for agent operations
- Location: `backtalk/` (Python), `ai-visualizer/` (JavaScript/HTML)
- Contains: Speech-to-text engine, text-to-speech output, animated state visualization
- Depends on: Claude Code agent context, local AI models
- Used by: User as voice console for agent control; visual feedback about agent state

## Data Flow

### Primary Request Path (User Command Execution)

1. **User types command** — `/gsd-map-codebase --focus arch` (`CLAUDE.md` → Command Interpreter)
2. **Command loads** — `.claude/commands/gsd-map-codebase.md` is read, tools/prerequisites checked
3. **Execution context loaded** — `map-codebase.md` workflow is loaded from `.claude/gsd-core/workflows/map-codebase.md`
4. **Initialize runtime** — `gsd_run query init.map-codebase` loads configuration, date, codebase paths (`gsd-tools.cjs`)
5. **Check existing** — If `.planning/codebase/` exists, prompt user to refresh/update/skip
6. **Spawn agents** (for `arch` focus):
   - Call `Agent(subagent_type="gsd-codebase-mapper", description="Map codebase architecture", prompt="Focus: arch\n...", run_in_background=true)`
   - Workflow suspends; agent runs in parallel with fresh context
7. **Agent explores** — Mapper agent reads codebase structure using Bash, Glob, Grep, Read tools
8. **Agent writes** — Mapper writes `ARCHITECTURE.md` and `STRUCTURE.md` to `.planning/codebase/`
9. **Agent returns** — Sends confirmation only (line counts, focus area)
10. **Orchestrator collects** — Reads agent output file, parses confirmation
11. **Workflow completes** — Verifies documents exist, optionally commits to git
12. **Next steps offered** — User guided to next phase (e.g., `/gsd-plan-phase`)

### Secondary Flow: Local Development (backtalk Voice Session)

1. **User holds PTT key** — `backtalk/ptt.py` captures audio
2. **Speech-to-text** — `faster-whisper` (offline) transcribes locally
3. **Send to agent** — Transcription sent to Claude Code session running CLAUDE.md agent ("Jarvis")
4. **Agent responds** — Same as normal session, but with voice output
5. **Text-to-speech** — Response synthesized (local Kokoro or cloud ElevenLabs)
6. **Visualizer updates** — `ai-visualizer` reads `.voice_state`, `.voice_waveform`, `.voice_loading_pid` files; renders animation in browser
7. **User hears + sees** — Speaking agent with live animation feedback

### State Management

**Global State (Filesystem):**
- `.planning/STATE.md` — Project state, current phase, completed work
- `.planning/.codebase/` — Latest codebase analysis documents
- `.claude/.gsd-staging/` — Staging area for in-progress artifacts
- `backtalk/logs/backtalk.log` — Voice session transcript and diagnostics
- Voice state files: `.voice_state`, `.voice_waveform`, `.voice_loading_pid` (read by visualizer)

**Runtime State (Memory + Capability Ledger):**
- Capability ledger (in `.claude/gsd-core/bin/capability-ledger.cjs`) — Tracks what tools agents can access
- Session state (hooks) — Tracks tools used, files read/written, validation failures
- Configuration state (`.planning/config.json`, `.claude/settings.json`) — User preferences, model selection, effort level

## Key Abstractions

**Workflow:**
- Purpose: Declarative procedural flow for complex operations
- Pattern: Markdown + Bash steps; conditions, loops, agent spawns
- Examples: `map-codebase.md` (multi-agent orchestration), `execute-phase.md` (code generation + testing)
- Reusable: Workflows can invoke other workflows

**Agent (Subagent Dispatch):**
- Purpose: Isolated execution context for a specialized role
- Pattern: Agent definition (`.claude/agents/`) + prompt passed to `Agent()` tool
- Focus area + tools determine what the agent can access
- Fresh context: Each agent receives only the prompt + available tools, not the full session history
- Output: Agents write documents directly or return confirmation

**Hook:**
- Purpose: Validation gate before/after tool execution
- Pattern: JavaScript validators in `.claude/hooks/` + registration in `managed-hooks-registry.cjs`
- Trigger: Automatically invoked by Claude Code runtime pre-tool or post-tool
- Examples: `gsd-read-guard.js` (validates file access), `gsd-secret-read-guard.js` (blocks .env reads)

**Capability:**
- Purpose: Explicit permission model for tool access
- Pattern: Stored in capability ledger; requested by agent, granted/denied by system
- Scope: Per agent, per session, per tool
- Override: `settings.json` `permissions.allow` / `permissions.deny` lists

**Skill:**
- Purpose: Project-specific patterns, conventions, and best practices
- Pattern: Optional `.claude/skills/` directory with per-skill `SKILL.md` + rule files
- Loaded: Mapper agents self-load via `agent-skills-bootstrap.md` pattern
- Applied: Conventions and patterns documented in codebase analysis

## Entry Points

**User-Facing (Commands):**
- Location: `.claude/commands/gsd-*.md`
- Examples: `/gsd-map-codebase` (analyze codebase), `/gsd-plan-phase` (plan implementation), `/gsd-execute-phase` (execute code changes)
- Trigger: User types `/command` in Claude Code session
- Each command: Defines allowed tools, required prerequisites, and execution workflow

**Programmatic (Agent Dispatch):**
- Location: `.claude/agents/gsd-*.md`
- Examples: `gsd-codebase-mapper`, `gsd-planner`, `gsd-executor`
- Trigger: Workflow calls `Agent(subagent_type="gsd-...")` with a prompt
- Each agent: Gets fresh context, isolated tool access, and clear focus

**Boot Entry Point:**
- Location: `CLAUDE.md`
- Trigger: At start of every Claude Code session
- Purpose: Load agent identity ("Jarvis"), operational rules, startup sequence

## Architectural Constraints

- **Single-threaded event loop:** Each agent session is single-threaded; parallelism achieved via concurrent independent agent processes (run_in_background=true), not threading
- **Context isolation:** Each agent spawned receives only its prompt + available tools, no session history transfer (by design, to reduce token contamination)
- **Workflow → Agent communication:** One-way: workflows call agents via `Agent()` tool; agents return confirmation/documents; workflows do NOT receive or process agent context
- **Filesystem as sync primitive:** Workflows coordinate via `.planning/STATE.md` and document existence checks; atomic writes assumed
- **Capability ledger is source of truth:** Hook validation always checks current ledger state; permission changes via `settings.json` edits take effect next execution
- **No persistent storage in .claude:** All state written to `.planning/`; `.claude/` is framework code only (committed to git, not modified during execution)

## Anti-Patterns

### Embedding Documents in Session Context

**What happens:** A workflow reads back a document it just wrote (e.g., reads `ARCHITECTURE.md` to parse it) while the agent that produced it is still active.

**Why it's wrong:** Documents are written for future use, not for orchestrator consumption. Reading them back reintroduces the context that parallel agents were designed to avoid. It also creates serialization bottlenecks — agents must finish before the document can be read.

**Do this instead:** Workflows collect only confirmations/line-counts from agents; documents are separate deliverables. If a document needs validation, delegate that to a subsequent specialized agent with fresh context (e.g., `gsd-doc-verifier` agent for reviewing generated docs).

### Synchronous Agent Chaining

**What happens:** A workflow spawns Agent 1 to generate a document, waits for it, then spawns Agent 2 to process that document.

**Why it's wrong:** Defeats the parallel-execution benefit. If Agent 2 needs the document, it should receive it via prompt context (embedded text), not by waiting for Agent 1 to finish.

**Do this instead:** Spawn independent agents in parallel; if Agent 2 needs Agent 1's output, embed it in the `prompt=` parameter of the Agent() call (read before spawning), or structure the work so agents operate on different codebases/domains.

### Mutable Capability Ledger During Execution

**What happens:** A hook dynamically grants a new capability during a tool call based on some runtime condition.

**Why it's wrong:** Hooks are for validation, not modification. The capability ledger should be known and static before execution begins. Dynamic changes create race conditions and make debugging deterministic failures impossible.

**Do this instead:** Capability decisions are made upfront via `settings.json` or configuration; hooks only validate against the current ledger. If new capabilities are needed mid-session, stop and ask the user to update `.planning/config.json`.

### Mixing Voice and CLI in Parallel

**What happens:** User runs a long-running CLI workflow while also speaking commands to backtalk in the same session.

**Why it's wrong:** Session state gets confused; results from voice commands interleave with workflow steps. Hooks meant for CLI validation trigger unexpectedly for voice input.

**Do this instead:** backtalk is a separate voice-driven session; CLI workflows are the primary session. If the user needs to interact with a long-running workflow, the workflow should expose pause/resume commands that can be invoked via voice.

## Error Handling

**Strategy:** Fail-fast with clear diagnostics

**Patterns:**

- **Workflow validation errors:** Exit with message before spawning agents. Example: "`.planning/codebase/` exists. Refresh? (yes/no)" — don't proceed without explicit answer.
- **Agent timeouts:** Tracked by `workflow.subagent_timeout` config (default 5 minutes). If agent does not complete, fail the workflow and suggest increasing timeout.
- **Capability denials:** Hooks return error message detailing which tool was blocked and why. Agent can request the capability be granted in `settings.json`.
- **File write conflicts:** If two agents try to write the same document, second write overwrites first (deterministic, but logged). Always write final confirmation to separate file.
- **Codebase analysis errors:** If mapper agent fails to analyze code (e.g., unknown language), return "Not detected" in document rather than failing the entire workflow.

## Cross-Cutting Concerns

**Logging:** Workflows print status to stdout; agents print confirmations. Full logs in `.planning/.gsd-staging/` or tool-specific log files (e.g., `backtalk/logs/backtalk.log`). No logs committed to git; session transcripts in Claude Code are the audit trail.

**Validation:** Pre-execution (command check prerequisites, workflow check state files), pre-tool (hooks validate file access), post-write (verify document exists and has content).

**Authentication:** Voice authentication via backtalk's permission prompt (agent asks in plain words before acting). CLI authentication via git identity (commits attributed to user + Claude Haiku 4.5). Cloud APIs (for voice synthesis) use environment variables or keychain (never hardcoded).

**Configuration:** Layered — `CLAUDE.md` (boot identity) → `.planning/config.json` (project config) → `.claude/settings.json` (framework config) → environment variables (runtime overrides). Later layers override earlier ones.

---

*Architecture analysis: 2026-09-16*
