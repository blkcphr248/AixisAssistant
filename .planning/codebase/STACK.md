# Technology Stack

**Analysis Date:** 2026-09-16

## Languages

**Primary:**
- Python 3.11–3.12 - Voice agent system (`backtalk/`)
- JavaScript (ES6+) - Visualizer and agent UI (`ai-visualizer/`, `.claude/hooks/`)
- TypeScript 4.7.4 - SharePoint Framework web parts (`tools/copilot-design-import/spfx/copilot-agent-central/`)
- PowerShell - Microsoft 365 admin operations (`tools/`)

**Secondary:**
- HTML5/CSS3 - Web UI for visualizers and agent interfaces

## Runtime

**Environment:**
- Python 3.11–3.12 (for backtalk)
- Node.js 18.17.1–18.x (for SharePoint Framework)
- Windows 11 Enterprise (primary OS)
- PowerShell (for M365 integration scripts)

**Package Managers:**
- `uv` - Python package manager (Windows and cross-platform) - manages backtalk dependencies
- `npm` / `npm workspaces` - Node.js package management (SharePoint Framework)

## Frameworks

**Core:**
- Claude Agent SDK (`claude-agent-sdk` >= 0.2.100) - Core AI agent runtime via Python
- SharePoint Framework 1.20.2 - SPFx web parts for Microsoft 365

**Audio/Voice:**
- `faster-whisper` >= 1.0.0 - Local speech-to-text transcription
- `kokoro` >= 0.9.0 - Local text-to-speech (primary voice engine)
- `elevenlabs` (optional) - Premium TTS integration via API key
- `mlx-whisper` >= 0.4.0 - Apple Silicon GPU acceleration (macOS ARM64 only)
- `sounddevice` >= 0.5.0 - Audio I/O and device management
- `soundfile` >= 0.12.0 - WAV file handling
- `webrtcvad` / `webrtcvad-wheels` - Voice activity detection (VAD)
- `pynput` >= 1.8.0 - Global keyboard listener for push-to-talk key

**Frontend:**
- React 17.0.1 - SPFx web part UI
- Fluent UI (`@fluentui/react`) 8.106.4 - Microsoft design system components
- Vanilla JavaScript - `ai-visualizer/` (no framework)

**Testing & Build:**
- Gulp 4.0.2 - SPFx build automation
- Jest (implicit via SPFx configuration)

## Key Dependencies

**Critical:**
- `claude-agent-sdk` >= 0.2.100 - Enables all voice-agent functionality; Jarvis's brain
- `faster-whisper` >= 1.0.0 - Offline speech recognition; core to voice-input path
- `kokoro` >= 0.9.0 - Local TTS; offline fallback when ElevenLabs unavailable
- `httpx` >= 0.27.0 - Async HTTP client for API calls (Kokoro, ElevenLabs, Claude SDK)
- `numpy` >= 1.26.0 - Audio signal processing for VAD and normalization

**Infrastructure:**
- `sounddevice` >= 0.5.0 - Audio device enumeration and streaming
- `soundfile` >= 0.12.0 - WAV I/O for audio files
- `setuptools` < 81 - Package build support (Python)
- Microsoft ExchangeOnlineManagement PowerShell module - M365 admin API access

## Configuration

**Environment:**
- `agent_dir` (backtalk.json) - Path to agent's folder (where CLAUDE.md lives)
- `BACKTALK_CONFIG` (environment variable) - Allows multiple agent configs from one install
- `ELEVENLABS_API_KEY` (environment variable or system keychain) - ElevenLabs authentication
- `PHONEMIZER_ESPEAK_LIBRARY` (environment variable) - System espeak-ng library path for Kokoro phonemization

**Build:**
- `backtalk/pyproject.toml` - Python project metadata and dependencies
- `tools/copilot-design-import/spfx/copilot-agent-central/package.json` - SPFx build config
- `.claude/hooks/package.json` - Minimal CommonJS config for hook scripts

## Configuration Files

**Agent Configuration:**
- `backtalk/backtalk.json` - Voice agent settings (name, model, TTS engine, mic mode, permission mode)
- `ai-visualizer/ai-visualizer.json` - Visualizer UI config (port 8790, bus integration)
- `tools/copilot-design-import/spfx/copilot-agent-central/gulpfile.js` - SPFx Gulp build configuration

**Secrets (NOT in repository):**
- `.env` files (if present) - Environment variables (never committed)
- System keychain entries - ElevenLabs API keys (macOS/Linux)
- Windows Credential Manager - ElevenLabs API keys (Windows)

## Platform Requirements

**Development:**
- Claude Code (required, Pro plan minimum) - IDE and runtime
- Windows 11 Enterprise with PowerShell 5.1+
- Python 3.11+ with `uv` package manager
- Node.js 18.17.1+ (for SPFx development)
- espeak-ng (system library) - Phonemization for Kokoro TTS
- ffmpeg (on PATH) - Optional, required only for ElevenLabs TTS integration
- Git (for cloning repositories)

**Production/Voice Runtime:**
- Claude Code instance running backtalk
- Python 3.11–3.12 interpreter
- Audio input/output devices (microphone + speakers or headset)
- ~1 GB disk space (for cached Whisper and Kokoro models on first run)

**Microsoft 365 Admin Operations:**
- Entra ID app registration with OAuth2 client-credentials flow
- Service principal with Exchange Online admin role group membership
- `ExchangeOnlineManagement` PowerShell module (auto-installed on first use)

## Known Constraints

**Audio:**
- Single long-lived OutputStream required for playback continuity (see `backtalk/mouth.py` HARD-WON AUDIO LAW #1)
- ~0.75s pre-buffer needed to prevent audio underrun on slow machines (HARD-WON AUDIO LAW #2)
- Kokoro model serves as automatic fallback if ElevenLabs API fails

**CrowdStrike Falcon Quirk (Windows):**
- Standard `uv venv` creates blocked `.venv/python.exe` (unsigned binary quarantined)
- **Fix applied:** Dependencies installed into uv's own base interpreter instead
- See `CLAUDE.md` "CrowdStrike blocks backtalk's normal Python setup" for details

**Windows Binary Execution:**
- Freshly-compiled launcher stubs (e.g., `uv tool install` output) may be blocked by CrowdStrike
- **Workaround:** Invoke via system interpreter directly (e.g., batch shim for `claude-usage`)

## External Service Dependencies

**Requires Subscription:**
- Claude API / Claude Pro subscription (for agent runtime and token usage)
- ElevenLabs API (optional, for premium voice; default Kokoro is free/offline)

**Never Required:**
- Speech recognition API (Whisper models are fully local)
- TTS APIs (Kokoro is fully local; ElevenLabs is opt-in)
- Database (no persistent data store required)

---

*Stack analysis: 2026-09-16*
