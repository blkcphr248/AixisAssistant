# Graph Report - my-agent  (2026-09-13)

## Corpus Check
- 54 files · ~164,640 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 20 file(s) not represented in the graph (top: (none) 11, .bat 5, .example 2)

## Summary
- 356 nodes · 505 edges · 43 communities (19 shown, 24 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 14 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- main.py
- backtalk (voice loop)
- WarmBrain
- signals.py
- Mouth
- mouth.py
- Ducker
- Templates (starter files)
- PTTListener
- ai-visualizer (repo)
- fullstack-agent (repo)
- server.py
- _typed_reader
- ai-visualizer setup wizard
- Signal bus contract (.voice_state, .voice_waveform, .voice_loading_pid)
- Phase 4: Wire the seams (config wiring)
- Face in the Code (rain) face
- Adoption policy (never delete/overwrite, adopt existing setups)
- ai-visualizer troubleshooting guide
- ai-visualizer/update.sh
- install.sh
- backtalk/run.sh
- backtalk/update.sh
- start.sh
- fullstack-agent/update.sh
- obsidian.json Registration Step
- AI Memory Vault (project)
- core.js
- ai-visualizer/run.sh
- Issue-Driven Contribution Workflow
- Part 1: Get Connected
- Part 2: Build The System
- AI Priming
- Living Profile
- Vault Rules for AI (template)
- Vault Backup Guidance
- Cloud Sync Conflict Risk
- face.png (Elderly Man Portrait)
- Voice Console Commands
- Habits That Compound
- Jarvis Tone Rules
- How The Vault Stays Healthy
- backtalk

## God Nodes (most connected - your core abstractions)
1. `log()` - 28 edges
2. `WarmBrain` - 17 edges
3. `amain()` - 17 edges
4. `Mouth` - 17 edges
5. `backtalk (voice loop)` - 13 edges
6. `Signal bus contract (.voice_state, .voice_waveform, .voice_loading_pid)` - 10 edges
7. `Ducker` - 9 edges
8. `warm()` - 9 edges
9. `speak_reply()` - 9 edges
10. `PTTListener` - 9 edges

## Surprising Connections (you probably didn't know these)
- `Adoption policy (never delete/overwrite, adopt existing setups)` --semantically_similar_to--> `Phase 3: Wire the voice`  [INFERRED] [semantically similar]
  fullstack-agent/README.md → ai-visualizer/ai-visualizer.md
- `Rules That Can't Lapse` --semantically_similar_to--> `Ask-First Permission Mode`  [INFERRED] [semantically similar]
  CLAUDE.md → backtalk/README.md
- `Issue-Driven Contribution Workflow` --semantically_similar_to--> `Issue-Driven Contribution Workflow`  [INFERRED] [semantically similar]
  backtalk/CONTRIBUTING.md → fullstack-agent/CONTRIBUTING.md
- `Issue-not-PR contribution policy` --semantically_similar_to--> `Adoption policy (never delete/overwrite, adopt existing setups)`  [INFERRED] [semantically similar]
  ai-visualizer/CONTRIBUTING.md → fullstack-agent/README.md
- `Phase 5.75: Leave a Desktop icon/launcher` --semantically_similar_to--> `macOS .command PATH export requirement`  [INFERRED] [semantically similar]
  ai-visualizer/ai-visualizer.md → fullstack-agent/fullstack-agent.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **fullstack-agent's install wizard phases 0-6** — fullstack_agent_fullstack_agent_phase0findhome, fullstack_agent_fullstack_agent_phase1menu, fullstack_agent_fullstack_agent_phase2interview, fullstack_agent_fullstack_agent_phase3installpieces, fullstack_agent_fullstack_agent_phase4wireseams, fullstack_agent_fullstack_agent_phase5firsthello, fullstack_agent_fullstack_agent_phase6handover [EXTRACTED 0.95]
- **The Jarvis stack: memory, voice, face, hands** — fullstack_agent_readme_aimemoryvault, fullstack_agent_readme_backtalk, fullstack_agent_readme_aivisualizer, fullstack_agent_readme_barehands [EXTRACTED 0.95]
- **The four visualizer faces sharing one signal bus** — ai_visualizer_readme_circuitboardface, ai_visualizer_readme_radialface, ai_visualizer_readme_faceinthecodeface, ai_visualizer_readme_neuralcoreface, ai_visualizer_readme_signalbuscontract [EXTRACTED 0.95]
- **Jarvis Full Stack (mind, mouth, face, hands)** — ai_memory_vault_ai_memory_vault_vault, backtalk_readme_backtalk, backtalk_readme_aivisualizer, backtalk_readme_barehands [EXTRACTED 1.00]
- **Memory Migration Redirect Pattern** — ai_memory_vault_ai_memory_vault_memorymigration, ai_memory_vault_templates_memory_redirect, ai_memory_vault_ai_memory_vault_claudemdbootconfig [EXTRACTED 1.00]
- **Two-File Boot Layer Pattern (CLAUDE.md + VAULT-INDEX.md)** — claude_startupsequence, ai_memory_vault_templates_claude_bootconfig, ai_memory_vault_templates_vaultindex_template, fullstack_agent_claude_installeridentity [INFERRED 0.85]

## Communities (43 total, 24 thin omitted)

### Community 0 - "main.py"
Cohesion: 0.06
Nodes (56): _apple_gpu_available(), check_microphone(), Ears, explain_audio_failure(), _mic_index(), _mic_message(), _mlx_repo(), _open_mic() (+48 more)

### Community 1 - "backtalk (voice loop)"
Cohesion: 0.07
Nodes (31): Discovery Interview Phase, Jobs (recurring-task master notes), Memory On Demand, The Vault (external AI memory), Rules That Can't Lapse (template), Desktop Launcher Icon, Deliberate Fast-Tier Model Choice, Phase 2: Find Their Agent (+23 more)

### Community 2 - "WarmBrain"
Cohesion: 0.09
Nodes (12): demo(), Live flip, no reconnect, conversation intact ("ask" maps to the SDK's…, The CLI's own context-window breakdown, or None., Persist the session id after a completed turn, so the next launch can reattach…, Session usage bookkeeping. Must never break a turn., Ask the CLI outright how much of the plan is spent. A DIRECT QUERY, not the…, The warm brain — a persistent Claude session via the Agent SDK, streaming. One…, Run a console slash command (/clear, /compact, /model, /effort) through the… (+4 more)

### Community 3 - "signals.py"
Cohesion: 0.10
Nodes (22): _expand(), load(), Configuration — backtalk.json in the repo root, merged over defaults. backtalk…, First sentence ships alone (fast start); the rest go in 2-sentence breaths —…, speak_reply(), emit(), direction(), feed_waveform() (+14 more)

### Community 4 - "Mouth"
Cohesion: 0.11
Nodes (12): Mouth, Queue text (split to sentences) for speech., Queue text as ONE TTS request, no sentence splitting — fuller chunks get…, Barge-in: stop current playback and flush everything queued., Exit path: stop playback and restore the music SYNCHRONOUSLY (the debounced…, Block until the queue is drained and playback finished., The long-lived stream (audio law #1). Reopened only when the sample rate…, Barge-in cut: stop feeding audio and pad the line with a beat of silence — the… (+4 more)

### Community 5 - "mouth.py"
Cohesion: 0.13
Nodes (20): _elevenlabs_ready(), _ensure_espeak(), _get_elevenlabs_key(), _is_orphan_espeak_tempdir(), _key_slot(), Delete espeak scratch dirs left behind by previous runs. phonemizer copies the…, Load the Kokoro pipeline (first call downloads the model to the HF cache).…, The mouth — streaming sentence-chunked TTS, played through one long-lived… (+12 more)

### Community 6 - "Ducker"
Cohesion: 0.19
Nodes (8): Ducker, _osa(), Synchronous restore for shutdown paths — the debounce timer is a daemon thread…, Spotify ducking (macOS) — music dips while the voice talks. Relative duck: if…, Duck (once) when speech starts; cancel any pending restore., Schedule a debounced restore; resumed speech cancels it., _set_volume(), _spotify_volume()

### Community 7 - "Templates (starter files)"
Cohesion: 0.18
Nodes (13): CLAUDE.md Boot Config Pattern, Daily Notes Pattern, Native MEMORY.md Migration (copy-never-move), VAULT-INDEX.md Operating Manual Pattern, Templates (starter files), Boot Config Template, Shipped Jarvis Identity (template), Daily Note Template (+5 more)

### Community 8 - "PTTListener"
Cohesion: 0.19
Nodes (6): PTTListener, Commit a release that has stood unchallenged for the grace window., Block until the key goes DOWN (one event per physical press)., Hold-to-talk — a global key listener. HOLD the key -> mic opens. RELEASE -> mic…, home' / 'f13' / 'right_alt' / any single character -> pynput key., resolve_key()

### Community 9 - "ai-visualizer (repo)"
Cohesion: 0.21
Nodes (12): Phase 2: Pick the face and the name, Circuit Board face implementation (index.html), CORTEX STATUS panel, Neural Core face implementation (index.html), Nine labeled brain-region clusters (PREFRONTAL, MOTOR, etc.), ai-visualizer gallery/picker page (index.html), Add-a-face extensibility pattern (faces/ folder, AV.init, core.js), ai-visualizer (repo) (+4 more)

### Community 10 - "fullstack-agent (repo)"
Cohesion: 0.24
Nodes (12): Phase 5.5: Explain the rest of the Jarvis stack, Phase 0: Find home and scan for existing installs, Phase 1: The menu (stack selection), Phase 2: The one interview, Phase 3: Install the pieces, Phase 5: The first hello (finale test), fullstack-agent setup wizard (Phases 0-6), AGPL-3.0-or-later license (+4 more)

### Community 11 - "server.py"
Cohesion: 0.26
Nodes (6): Handler, list_faces(), mock_bus(), ai-visualizer server. Python standard library only, nothing to install. Serves…, read_bus(), BaseHTTPRequestHandler

### Community 12 - "_typed_reader"
Cohesion: 0.21
Nodes (10): _clean_typed(), _join_paste(), Scrub terminal-copy artifacts: blockquote gutter glyphs and stray whitespace…, Pasted blob -> one clean message (gutters scrubbed, lines joined)., Non-tty stdin (pipes/tests): line assembly with paste markers., Windows (no termios): plain line input on a thread. Pastes work; they just echo…, Terminal stdin -> typed messages (daemon thread). Typed lines are first-class…, _typed_reader() (+2 more)

### Community 13 - "ai-visualizer setup wizard"
Cohesion: 0.22
Nodes (9): Phase 1: Prove the install, Phase 4: The thinking sound, Phase 5.75: Leave a Desktop icon/launcher, Phase 5: Test-fire, Phase 6: Hand it over, ai-visualizer setup wizard, ai-marketing-skills add-on offer, macOS .command PATH export requirement (+1 more)

### Community 14 - "Signal bus contract (.voice_state, .voice_waveform, .voice_loading_pid)"
Cohesion: 0.47
Nodes (6): Phase 3: Wire the voice, The Radial face implementation (index.html), Waveform-to-spectrum DFT (64 samples -> 32 bins), The Radial face, Signal bus contract (.voice_state, .voice_waveform, .voice_loading_pid), backtalk (the mouth)

### Community 15 - "Phase 4: Wire the seams (config wiring)"
Cohesion: 0.33
Nodes (6): Phase 4: Wire the seams (config wiring), "You are the mechanic" CLAUDE.md section, CLAUDE.md as agent identity file, Cross-piece troubleshooting guide, Signal bus wiring (bus_dir / signals_dir), update.sh update mechanism

### Community 16 - "Face in the Code (rain) face"
Cohesion: 0.50
Nodes (5): VT323 SIL Open Font License 1.1, assets/face.png luminance-mask face reveal, Face in the Code implementation (index.html), Face in the Code (rain) face, VT323 typeface credit

### Community 17 - "Adoption policy (never delete/overwrite, adopt existing setups)"
Cohesion: 0.40
Nodes (5): What makes an actionable issue report, Issue-not-PR contribution policy, Adoption policy (never delete/overwrite, adopt existing setups), Desktop shortcuts (Chat, Talk, Barehands), fullstack-agent install wizard

### Community 18 - "ai-visualizer troubleshooting guide"
Cohesion: 0.50
Nodes (4): Thinking sound deference mechanism, Screenshot harness (?shot=state&t=ms), ai-visualizer troubleshooting guide, Face URL debugging parameters (?demo, ?shot, ?fps, ?name)

## Knowledge Gaps
- **47 isolated node(s):** `AV`, `run.sh script`, `install.sh script`, `PATH`, `backtalk` (+42 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 165 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **24 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Mouth` connect `Mouth` to `main.py`, `signals.py`, `mouth.py`, `Ducker`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **Why does `log()` connect `main.py` to `WarmBrain`, `signals.py`, `Mouth`, `mouth.py`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Why does `WarmBrain` connect `WarmBrain` to `main.py`, `signals.py`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Mouth` (e.g. with `speak_reply()` and `Ducker`) actually correct?**
  _`Mouth` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `AV`, `run.sh script`, `install.sh script` to the rest of the system?**
  _47 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `main.py` be split into smaller, more focused modules?**
  _Cohesion score 0.0597567424643046 - nodes in this community are weakly interconnected._
- **Should `backtalk (voice loop)` be split into smaller, more focused modules?**
  _Cohesion score 0.07311827956989247 - nodes in this community are weakly interconnected._