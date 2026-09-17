# Codebase Structure

**Analysis Date:** 2026-09-16

## Directory Layout

```
C:/Users/awashington/my-agent/
├── CLAUDE.md                                # Boot config — Jarvis identity & startup rules
├── .claude/                                 # Framework container (committed to git)
│   ├── agents/                              # Agent role definitions
│   │   ├── gsd-codebase-mapper.md          # Maps codebase for specific focus areas
│   │   ├── gsd-planner.md                  # Plans implementation phases
│   │   ├── gsd-executor.md                 # Executes code changes
│   │   └── gsd-*.md                        # Other specialized agent roles (50+ files)
│   ├── commands/                            # CLI command definitions
│   │   ├── gsd-map-codebase.md             # /gsd-map-codebase command
│   │   ├── gsd-plan-phase.md               # /gsd-plan-phase command
│   │   ├── gsd-execute-phase.md            # /gsd-execute-phase command
│   │   └── gsd-*.md                        # Other commands (80+ files)
│   ├── gsd-core/                            # Core framework library
│   │   ├── bin/                             # Compiled Node.js utilities
│   │   │   ├── gsd-tools.cjs               # Main CLI shim (runtime detection, tool discovery)
│   │   │   ├── gsd_run                     # Shell wrapper for gsd_run command
│   │   │   └── lib/                        # Node.js modules (.cjs)
│   │   │       ├── agent-command-router.cjs
│   │   │       ├── capability-ledger.cjs
│   │   │       ├── capability-lifecycle.cjs
│   │   │       ├── claude-orchestration.cjs
│   │   │       └── ~100 other .cjs utilities
│   │   ├── workflows/                       # Procedural workflows (Markdown + Bash)
│   │   │   ├── map-codebase.md             # Orchestrate parallel codebase mappers
│   │   │   ├── plan-phase.md               # Plan implementation phase
│   │   │   ├── execute-phase.md            # Execute code changes & tests
│   │   │   ├── complete-milestone.md       # Finish milestone, write summary
│   │   │   └── ~60 other workflows
│   │   ├── references/                      # Documentation & patterns
│   │   │   ├── agent-skills-bootstrap.md   # How agents load project skills
│   │   │   ├── agent-contracts.md          # Agent role definitions
│   │   │   ├── context-budget.md           # Token budgeting rules
│   │   │   ├── debugger-*.md               # Debugging patterns & RCA techniques
│   │   │   ├── ai-frameworks.md            # Framework patterns (MVC, layered, etc.)
│   │   │   └── ~100 reference documents
│   │   ├── templates/                       # Templates for new projects/analyses
│   │   │   ├── codebase/                   # Templates for codebase documents
│   │   │   │   ├── STACK.md                # Technology stack template
│   │   │   │   ├── INTEGRATIONS.md         # External integrations template
│   │   │   │   ├── ARCHITECTURE.md         # System architecture template
│   │   │   │   ├── STRUCTURE.md            # Directory structure template
│   │   │   │   ├── CONVENTIONS.md          # Coding conventions template
│   │   │   │   ├── TESTING.md              # Testing patterns template
│   │   │   │   └── CONCERNS.md             # Technical debt template
│   │   │   └── research-project/           # Templates for research projects
│   │   └── contexts/                        # Context definitions
│   │       ├── dev.md                      # Development context
│   │       ├── research.md                 # Research context
│   │       └── review.md                   # Review context
│   ├── hooks/                               # Validation gates & lifecycle hooks
│   │   ├── gsd-read-guard.js               # Validates file reads (blocks .env, etc.)
│   │   ├── gsd-secret-read-guard.js        # Blocks secret file reads
│   │   ├── gsd-write-guard.js              # Validates file writes
│   │   ├── gsd-cursor-pre-tool.js          # Pre-tool validation (Cursor runtime)
│   │   ├── gsd-cursor-post-tool.js         # Post-tool validation
│   │   ├── gsd-session-state.sh            # Session lifecycle hooks
│   │   ├── gsd-validate-commit.sh          # Pre-commit validation
│   │   ├── managed-hooks-registry.cjs      # Central hook registration
│   │   └── lib/                            # Hook utilities
│   ├── scripts/                             # Utility scripts
│   │   ├── gen-capability-registry.cjs     # Generate capability ledger
│   │   ├── gen-loop-host-contract.cjs      # Generate loop contract
│   │   └── changeset/                      # Changelog management
│   ├── .gsd-staging/                       # Staging area for in-progress artifacts
│   │   └── user-artifacts/                 # Temporary agent outputs
│   ├── skills/                             # (Optional) Project-specific skills
│   │   └── [project-skills]/               # Custom skill definitions if present
│   └── settings.json                       # Framework configuration (committed)
│
├── .planning/                               # Output directory for planning docs
│   ├── STATE.md                            # Project state, current phase, progress
│   ├── config.json                         # Project config (workflow timeouts, model selection)
│   └── codebase/                           # Codebase analysis documents
│       ├── STACK.md                        # Technology stack (generated by tech mapper)
│       ├── INTEGRATIONS.md                 # External integrations (generated by tech mapper)
│       ├── ARCHITECTURE.md                 # System architecture (generated by arch mapper)
│       ├── STRUCTURE.md                    # Directory structure (generated by arch mapper — this file)
│       ├── CONVENTIONS.md                  # Coding conventions (generated by quality mapper)
│       ├── TESTING.md                      # Testing patterns (generated by quality mapper)
│       └── CONCERNS.md                     # Technical debt & issues (generated by concerns mapper)
│
├── backtalk/                                # Voice interface (Python)
│   ├── backtalk/                           # Python package
│   │   ├── main.py                         # Entry point
│   │   ├── ptt.py                          # Push-to-talk keyboard listener
│   │   ├── stt.py                          # Speech-to-text (faster-whisper)
│   │   ├── tts.py                          # Text-to-speech (Kokoro or ElevenLabs)
│   │   ├── session.py                      # Claude Code session bridge
│   │   └── config.py                       # Configuration loading
│   ├── pyproject.toml                      # Python project metadata
│   ├── backtalk.json                       # Runtime config (voice key, API keys, etc.) [gitignored]
│   ├── backtalk.json.example               # Example config template
│   ├── logs/                                # Session logs
│   │   └── backtalk.log
│   ├── run.sh / run.bat                    # Launch scripts
│   └── TROUBLESHOOTING.md
│
├── ai-visualizer/                           # Visual feedback system (JavaScript/Python)
│   ├── index.html                          # Gallery of all faces
│   ├── server.py                           # Tiny HTTP server (no dependencies)
│   ├── core.js                             # Core visualization engine
│   ├── faces/                              # Four visualizer implementations
│   │   ├── circuit-board.html              # Living PCB circuit board
│   │   ├── radial.html                     # 80-bar starburst with particle orb
│   │   ├── face-in-code.html               # Matrix rain with surfacing face
│   │   └── neural-core.html                # Constellation brain
│   ├── assets/                              # Images, audio, shader code
│   │   ├── thinking.wav                    # Processing sound
│   │   ├── face.png                        # Portrait for face-in-code (optional)
│   │   └── shaders/
│   ├── ai-visualizer.json                  # Runtime config
│   ├── ai-visualizer.json.example          # Example config
│   ├── run.sh / run.bat                    # Launch scripts
│   └── TROUBLESHOOTING.md
│
├── fullstack-agent/                         # Another specialized agent project
│   ├── CLAUDE.md                           # Agent-specific config
│   └── [structure mirrors backtalk pattern]
│
├── tools/                                   # Utility tools
│   ├── copilot-design-import/              # Design file importer
│   │   └── README.md
│   └── [other tools]
│
├── ai-memory-vault/                         # (Reference only) Obsidian vault structure
│   └── README.md                           # Points to ~/Projects/personal/second-brain
│
└── graphify-out/                            # Workspace graph visualization output
    └── [generated by /graphify command]
```

## Directory Purposes

**`.claude/`** — Framework container (everything here is committed to git, never modified during execution)
- This is the beating heart of the system. It contains all definitions (agents, commands, workflows) and utilities (Node.js tools, hooks, validation).
- All Markdown files here are declarative definitions, not documentation. They define behavior.

**`.claude/agents/`** — Agent role definitions
- Each file is a YAML frontmatter + Markdown prompt that defines a specialized agent's capabilities.
- Example: `gsd-codebase-mapper.md` defines the mapper role, allowed tools (Read, Bash, Glob, Grep, Write, Skill), and effort level.
- Agents are spawned by workflows via `Agent(subagent_type="gsd-codebase-mapper", ...)` calls.

**`.claude/commands/`** — CLI command definitions
- Each file defines a user-facing command: `/gsd-map-codebase`, `/gsd-plan-phase`, etc.
- Includes: command name, description, argument hints, allowed tools, required prerequisites, execution context (workflow to run).
- When user types `/gsd-map-codebase`, the command definition is loaded, prerequisites checked, and referenced workflow is executed.

**`.claude/gsd-core/bin/`** — Compiled Node.js utilities
- `gsd-tools.cjs` is the main shim — provides runtime detection, agent dispatch, capability ledger lookup.
- All other `.cjs` files are modules loaded by `gsd-tools.cjs` to perform low-level operations.
- Wrapped by shell `gsd_run` function so workflows can call `gsd_run query init.map-codebase` etc.

**`.claude/gsd-core/workflows/`** — Procedural workflows
- Markdown + Bash script combinations that orchestrate complex operations.
- Example: `map-codebase.md` defines steps to: validate paths, check runtime capabilities, spawn 4 parallel agents, collect confirmations, validate output.
- Workflows are referenced by commands and can invoke other workflows.

**`.claude/gsd-core/references/`** — Documentation & patterns
- Reference materials: agent contracts, framework patterns, debugging techniques, token budgeting rules.
- Not executed; consulted by agents and humans trying to understand how the system works.
- Useful for: onboarding, agent prompt construction, pattern reference.

**`.claude/gsd-core/templates/`** — Templates for generated documents
- `codebase/` folder contains Markdown templates for the 7 codebase analysis documents.
- Mappers fill these templates with findings. Each template has clear sections: [Placeholder text] to replace.

**`.claude/hooks/`** — Validation gates
- Pre-tool and pre-commit hooks that validate state before execution.
- Example: `gsd-read-guard.js` checks file paths and blocks reads of `.env`, `.env.*`, credential files.
- Hooks are automatically invoked by Claude Code runtime; workflows do NOT call them directly.

**`.planning/`** — Project state and output
- Everything here is generated during execution; NOT committed to git (usually ignored).
- `STATE.md` — Current project phase, completed milestones, open work.
- `config.json` — Project configuration (workflow timeouts, model tier for agents, effort level).
- `codebase/` — The 7 codebase analysis documents (generated by mappers, consumed by planners/executors).

**`backtalk/` & `ai-visualizer/`** — External tools (separate repos, git submodules or clones)
- Independent projects integrated into this workspace.
- `backtalk` provides voice interface; `ai-visualizer` provides visualization.
- Each has its own pyproject.toml or package.json and can be updated independently.

## Key File Locations

**Entry Points:**
- `CLAUDE.md` — Boot sequence; defines agent identity and startup rules
- `.claude/commands/gsd-*.md` — User-facing commands (/gsd-map-codebase, /gsd-plan-phase, etc.)
- `backtalk/backtalk.py` or `backtalk/main.py` — Voice agent entry point
- `ai-visualizer/server.py` — Visualization server entry point

**Configuration:**
- `CLAUDE.md` — Identity, startup sequence, operational rules (committed, shared)
- `.claude/settings.json` — Framework defaults (committed, shared)
- `.planning/config.json` — Project configuration (not committed, user-specific)
- `backtalk/backtalk.json` — Voice config (not committed)
- `ai-visualizer/ai-visualizer.json` — Visualizer config (not committed)

**Core Logic:**
- `.claude/gsd-core/bin/gsd-tools.cjs` — Runtime detection, agent dispatch
- `.claude/gsd-core/bin/lib/capability-ledger.cjs` — Permission/capability tracking
- `.claude/gsd-core/bin/lib/claude-orchestration.cjs` — Agent spawning logic
- `.claude/hooks/gsd-read-guard.js` — File read validation
- `.claude/hooks/gsd-write-guard.js` — File write validation

**Testing & Validation:**
- `.claude/gsd-core/references/edge-probe-fixtures/` — Test cases for probe validation
- `.claude/gsd-core/references/prohibition-probe-fixtures/` — Test cases for safety validation

**Documentation & Patterns:**
- `.claude/gsd-core/references/agent-skills-bootstrap.md` — How agents discover project skills
- `.claude/gsd-core/references/agent-contracts.md` — Role definitions and expectations
- `.claude/gsd-core/references/debugger-philosophy.md` — Debug session patterns

## Naming Conventions

**Files:**
- Commands: `gsd-*.md` (e.g., `gsd-map-codebase.md`)
- Agents: `gsd-*.md` (e.g., `gsd-codebase-mapper.md`)
- Workflows: `<workflow-name>.md` (e.g., `map-codebase.md`, `execute-phase.md`)
- Node.js utilities: `*.cjs` (CommonJS to avoid ES module loader complexity)
- References: `<topic>*.md` (e.g., `agent-skills-bootstrap.md`, `debugger-rca-branching.md`)
- Hooks: `gsd-<hook-type>.js` (e.g., `gsd-read-guard.js`, `gsd-secret-read-guard.js`)

**Directories:**
- Agent-related: `agents/`, `gsd-core/agents/` (None here; agents defined inline in agents/ folder)
- Workflow-related: `gsd-core/workflows/`, `gsd-core/workflows/<workflow-name>/` (for multi-step workflows)
- Utility-related: `gsd-core/bin/`, `gsd-core/bin/lib/`
- Documentation-related: `gsd-core/references/`, `.claude/skills/`
- Output-related: `.planning/`, `.planning/codebase/`

**Functions/Variables (in Markdown + Bash):**
- Bash variables: `SCREAMING_SNAKE_CASE` (e.g., `INIT_CONTEXT`, `PATH_SCOPE_HINT`)
- Functions: `kebab-case` (e.g., `gsd_run query init.map-codebase`)
- Agent focus areas: lowercase (e.g., `tech`, `arch`, `quality`, `concerns`)

## Where to Add New Code

**New Command:**
- Add `.claude/commands/gsd-<command-name>.md` with YAML frontmatter + execution context
- Define: name, description, argument-hint, allowed-tools, requires (prerequisites), execution context (workflow to run)
- Example: `.claude/commands/gsd-map-codebase.md`

**New Workflow:**
- Add `.claude/gsd-core/workflows/<workflow-name>.md`
- Define steps in Markdown: purpose, available agents, process steps, success criteria
- Can invoke other workflows via `@reference` or direct execution
- Example: `.claude/gsd-core/workflows/map-codebase.md`

**New Agent Role:**
- Add `.claude/agents/gsd-<agent-name>.md` with YAML frontmatter
- Define: name, description, tools, color, effort level
- Include: `<role>` section describing the agent's job, `<why_this_matters>` section explaining impact
- Example: `.claude/agents/gsd-codebase-mapper.md` (which you are reading as inspiration)

**New Node.js Utility (Low-Level):**
- Add `.claude/gsd-core/bin/lib/<utility-name>.cjs`
- Export CommonJS module: `module.exports = { functionName };`
- Can be invoked by workflows or other utilities via `gsd_run` wrapper
- Example: `.claude/gsd-core/bin/lib/capability-ledger.cjs`

**New Validation Hook:**
- Add `.claude/hooks/gsd-<hook-type>.js` with hook function export
- Must match hook interface expected by `managed-hooks-registry.cjs`
- Register in registry: add entry to hooks array with matcher and command/logic
- Executed automatically by Claude Code runtime before/after tool use
- Example: `.claude/hooks/gsd-read-guard.js`

**New Codebase Analysis Document:**
- Template lives in `.claude/gsd-core/templates/codebase/`
- Generated by mapper agents to `.planning/codebase/`
- Consumed by planners/executors to guide code generation
- Do NOT manually add here; they're generated by running `/gsd-map-codebase`

**New Project Skill (Optional):**
- If the project has custom patterns, create `.claude/skills/<skill-name>/`
- Structure: `SKILL.md` (index) + `rules/*.md` (specific rules)
- Agents auto-discover via `agent-skills-bootstrap.md` pattern
- Not always present; only when project needs custom patterns beyond framework defaults

**New Voice Integration:**
- Modify `backtalk/backtalk/session.py` to change how backtalk sends messages to Claude Code
- Or add new voice provider: edit `backtalk/backtalk/tts.py` to add ElevenLabs/other alternatives
- Config lives in `backtalk.json` (user-specific, not committed)

**New Visualizer Face:**
- Add `.html` file to `ai-visualizer/faces/`
- Must read from three signal files: `.voice_state`, `.voice_waveform`, `.voice_loading_pid`
- Register in `ai-visualizer/index.html` gallery
- Example: `ai-visualizer/faces/circuit-board.html`

## Special Directories

**`.claude/.gsd-staging/`:**
- Purpose: Temporary staging area for in-progress agent artifacts
- Generated: Yes (created by workflows during execution)
- Committed: No (usually .gitignored)
- Cleanup: Safe to delete after workflow completes; regenerated on next run

**`.planning/codebase/`:**
- Purpose: Output directory for codebase analysis documents
- Generated: Yes (written by mapper agents)
- Committed: No (can be committed if desired, but usually refreshed frequently)
- Usage: Consumed by `/gsd-plan-phase` and `/gsd-execute-phase` to guide code changes

**`backtalk/logs/`:**
- Purpose: Voice session transcripts and diagnostics
- Generated: Yes (written by backtalk runtime)
- Committed: No (user-specific, contains PII)
- Retention: Keep for current session; archive or delete after review

**`ai-visualizer/assets/`:**
- Purpose: Images, audio, shader code for visualizations
- Generated: No (hand-authored or downloaded)
- Committed: Yes (part of repository)
- Customization: Add custom `face.png` here for personal portrait in face-in-code visualizer

**`graphify-out/`:**
- Purpose: Knowledge graph visualization output
- Generated: Yes (created by `/graphify` command)
- Committed: No
- Usage: Visual representation of project architecture and dependencies

---

*Structure analysis: 2026-09-16*
