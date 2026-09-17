# External Integrations

**Analysis Date:** 2026-09-16

## APIs & External Services

**Claude AI Agent Runtime:**
- Claude API via Claude Agent SDK - Core AI agent backend
  - SDK: `claude-agent-sdk` >= 0.2.100 (`backtalk/backtalk/brain.py`)
  - Auth: Claude Code session credentials (no env var needed; SDK handles via local CLI)
  - Models: Default `claude-sonnet-5` (fast), optional `claude-opus-5` (deep reasoning)
  - Rate limit: Bound by Claude Pro subscription plan usage

**Speech-to-Text (STT):**
- OpenAI Whisper (via faster-whisper) - Local transcription
  - SDK: `faster-whisper` >= 1.0.0 (`backtalk/backtalk/ears.py`)
  - Models: `tiny.en` / `base.en` / `small.en` / `medium.en` (small.en recommended)
  - Device: Auto (CUDA if available, else CPU); configurable via `stt_device` / `stt_compute`
  - Auth: None (offline, no API key)
  - Cost: None (fully local)

**Text-to-Speech (TTS) - Primary:**
- Kokoro (Local) - Default voice engine
  - SDK: `kokoro` >= 0.9.0 (`backtalk/backtalk/mouth.py`)
  - Auth: None (offline, no API key)
  - Configuration: ~60 voices; set `voice` in `backtalk.json` (e.g., `bm_lewis` = British male butler)
  - Speed control: `speed` config (1.0 native, 1.15 brisker, 0.7–1.5 range sane)
  - Fallback: Yes, used when ElevenLabs fails
  - Cost: None (fully local)

**Text-to-Speech (TTS) - Premium:**
- ElevenLabs API - Natural voice option (optional, opt-in)
  - SDK: `httpx` >= 0.27.0 for API calls (via `backtalk/backtalk/mouth.py`)
  - Auth: API key from system keychain or environment variable (never in `backtalk.json`)
    - macOS: Keychain item `backtalk-elevenlabs` (seed: `security add-generic-password -a "$USER" -s backtalk-elevenlabs -T /usr/bin/security -w`)
    - Linux: secret-tool (seed: `secret-tool store --label backtalk service backtalk-elevenlabs`)
    - Windows: `ELEVENLABS_API_KEY` environment variable (last resort)
  - Model: `eleven_turbo_v2_5` (configurable in `backtalk.json` under `elevenlabs.model`)
  - Voice ID: User-selected from ElevenLabs voice library; saved in config
  - Fallback: Kokoro (automatic, voice degrades instead of going mute if cloud fails)
  - Cost: Per-character API usage (free tier for audition, paid starter plan for regular use)
  - Dependencies: `ffmpeg` on PATH (if using ElevenLabs)

**Audio Playback:**
- System Audio Device (via sounddevice & soundfile)
  - SDK: `sounddevice` >= 0.5.0, `soundfile` >= 0.12.0 (`backtalk/backtalk/mouth.py`)
  - Device selection: Auto (OS default) or pinned by name via `mic_device` config
  - Audio format: Kokoro outputs PCM, ElevenLabs outputs MP3 (ffmpeg converts)
  - Auth: None (system-level audio device)

## Data Storage

**Databases:**
- None - No persistent database
- Configuration files only: JSON configs (`backtalk.json`, `ai-visualizer.json`)

**File Storage:**
- Local filesystem only - Agent context, transcripts, and state files
  - `backtalk/` working directory: State files (`.voice_state`, `.voice_waveform`, `.voice_loading_pid`)
  - `backtalk/logs/` directory: `backtalk.log` file (voice session transcript)
  - `backtalk/` root: `backtalk.json` (configuration, user-specific, untracked)
  - Optional: `.backtalk_session` file (session resume ID, if `resume_last_session: true`)

**Caching:**
- Offline model cache (no cloud caching)
  - Whisper models: Downloaded on first STT use (~1 GB total); cached locally
  - Kokoro: Downloaded on first TTS use; cached locally
  - No cache invalidation needed; models are frozen versions

## Authentication & Identity

**Auth Provider:**
- Claude Code CLI session - Agent SDK delegates to local Claude Code authentication
  - Implicit: No explicit env vars; SDK reads credentials from `claude` CLI's logged-in state
  - Scope: Full agent permissions (whatever the local Claude Code session allows)
  - MFA: Handled by Claude.com account login (outside this codebase)

**API Keys (Voice):**
- ElevenLabs API key: Stored in system credential store, NOT in config files or env (best practice)
  - On Windows: `ELEVENLABS_API_KEY` environment variable as last resort
  - Kokoro does not require authentication (offline)

**Microsoft 365 Integration:**
- OAuth2 Client Credentials Flow (app-only, no interactive browser)
  - Entra ID app registration (`tools/Connect-M365Admin.ps1`)
  - Token endpoint: `https://login.microsoftonline.com/{TenantId}/oauth2/v2.0/token`
  - Scope: `https://outlook.office365.com/.default` (Exchange Online management)
  - Credentials: `ClientId`, `ClientSecret`, `TenantId` (passed at runtime, never hardcoded)
  - Implementation: PowerShell `ExchangeOnlineManagement` module (auto-installed)

## Monitoring & Observability

**Error Tracking:**
- None - No external error tracking service
- Local logging only: `backtalk/logs/backtalk.log` (voice session output and errors)

**Logs:**
- File-based: `backtalk/logs/backtalk.log` (created by `backtalk/backtalk/vlog.py`)
- Console: STDOUT/STDERR during voice session
- What's logged: Transcript, model loading, API call errors, audio device issues, permission decisions
- No external log aggregation

## CI/CD & Deployment

**Hosting:**
- Local machine only - No cloud deployment
- Standalone desktop application (Claude Code + backtalk + ai-visualizer)

**CI Pipeline:**
- None - No automated CI/CD in this codebase
- Manual git-based updates: `./fullstack-agent/update.sh` for tools, `git pull` for individual repos

**Build/Install:**
- `backtalk/install.sh` (Mac/Linux) or Claude Code wizard (Windows) - Sets up Python venv, downloads models
- `tools/copilot-design-import/spfx/copilot-agent-central/`: Gulp build (`npm run build`)
- No containerization or cloud deployment artifacts

## Environment Configuration

**Required Environment Variables:**
- None strictly required (SDK defaults and config files handle most)
- Optional:
  - `BACKTALK_CONFIG` - Path to alternate `backtalk.json` (for multiple agent configs)
  - `ELEVENLABS_API_KEY` - ElevenLabs API key (Windows; keychain preferred on Mac/Linux)
  - `PHONEMIZER_ESPEAK_LIBRARY` - Path to system espeak-ng library (auto-detected on Linux/Mac; set on Windows if espeak-ng not in standard path)
  - `PYTHONPATH` - For backtalk development (normally handled by `uv`)

**Secrets Location:**
- System keychain (macOS): `backtalk-elevenlabs` entry
- Secret-tool (Linux): Service `backtalk-elevenlabs`
- Environment variable (Windows fallback): `ELEVENLABS_API_KEY`
- **NO secrets in `backtalk.json`** (config file is user-owned but readable; plaintext secrets go in credential store)

**Configuration Files:**
- `backtalk/backtalk.json` - Agent name, voice, TTS engine, STT model, microphone mode, permission policy
- `ai-visualizer/ai-visualizer.json` - UI display name, visualizer style, port, signal bus integration
- `tools/copilot-design-import/spfx/` - SharePoint Framework build and manifest configs

## Webhooks & Callbacks

**Incoming:**
- None - No webhook endpoints
- Backtalk is a consumer of Claude API only; it does not expose any listening ports or HTTP endpoints for external services

**Outgoing:**
- None - No external webhooks or callbacks triggered by backtalk
- ElevenLabs API calls are one-way requests (synchronous TTS synthesis, no callbacks)

**Signal Bus (Internal):**
- State files shared locally with visualizers (`ai-visualizer`, `barehands`):
  - `.voice_state` - Current state: idle | listening | thinking | speaking
  - `.voice_waveform` - PCM audio ring buffer for waveform display
  - `.voice_loading_pid` - PID of voice playback process (collision detection)
  - `.backtalk_session` - Session ID for resume (if enabled)
  - Directory: `backtalk/` (or overridable via `signals_dir` config)

## Integration Points Summary

| Service | Type | Required | Auth | Cost | Fallback |
|---------|------|----------|------|------|----------|
| Claude API | Agent brain | Yes | Via SDK (local) | Subscription | None |
| Whisper (faster-whisper) | STT | Yes | None (offline) | Free | None |
| Kokoro | TTS default | Yes | None (offline) | Free | N/A (is the fallback) |
| ElevenLabs | TTS premium | No | API key (keychain) | Per-character | Kokoro |
| System audio | Output | Yes | None | Free | None |
| Exchange Online | M365 admin | Optional | OAuth2 app | Included in M365 | None |

---

*Integration audit: 2026-09-16*
