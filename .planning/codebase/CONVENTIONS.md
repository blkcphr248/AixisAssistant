# Coding Conventions

**Analysis Date:** 2026-09-16

## Naming Patterns

**Files:**
- Python: `snake_case.py` (e.g., `main.py`, `vlog.py`, `config.py`)
- PowerShell: `Verb-Noun.ps1` (e.g., `Connect-M365Admin.ps1`, `New-IXSUSEmployeesDynamicDL.ps1`)
- JavaScript: `camelCase.js` (e.g., `core.js`)
- HTML: `index.html` for entry points

**Functions/Methods:**
- Python: `snake_case` for function names (e.g., `_claim_single_instance()`, `_norm_speech()`, `make_permission_gate()`)
- Python: Private functions prefixed with single underscore (e.g., `_deny_pending()`, `_write_config_key()`)
- PowerShell: Verb-Noun pattern (e.g., `Connect-M365ExchangeOnline`, `Install-Module`)
- JavaScript: camelCase (e.g., `applyConfig()`, `dotted()`, `demoUpdate()`)

**Variables:**
- Python: `snake_case` for local variables and module-level constants (e.g., `DEFAULTS`, `CFG`, `_MIC`, `_YES`)
- Python: ALL_CAPS for module-level constants (e.g., `PERM_TIMEOUT_S = 75`)
- PowerShell: PascalCase for variables (e.g., `$TenantId`, `$TokenBody`, `$GroupName`)
- JavaScript: camelCase (e.g., `raw`, `demoT`, `samples`)

**Types/Classes:**
- Python: PascalCase for class names (e.g., `WarmBrain`)
- JavaScript: camelCase for object literals (e.g., object `A` in `core.js`)

## Code Style

**Formatting:**
- No enforced auto-formatter (no `.prettierrc`, `.eslintrc`, or `pyproject.toml` style configs)
- Python: 4-space indentation (standard Python convention)
- JavaScript: 2-space indentation (observed in `core.js`)
- Line length: Follows natural readability, no hard limit enforced

**Linting:**
- Not enforced in any language
- Code quality is maintained through review and careful design

## Import Organization

**Python Order:**
1. Standard library imports (e.g., `import asyncio`, `import json`, `import sys`)
2. Third-party imports (e.g., `from pathlib import Path`)
3. Local imports (e.g., `from backtalk import signals`)

**Example from `main.py` (`backtalk/main.py`):**
```python
import asyncio
import json
import queue
import re
import socket
import sys
import threading
import time

from backtalk import signals
from backtalk.brain import WarmBrain
from backtalk.config import CFG
from backtalk.ears import (Ears, explain_audio_failure, record_held,
                           warm as warm_ears)
```

**Path Aliases:**
- Not used — absolute imports from package root (e.g., `from backtalk.config import CFG`)

## Error Handling

**Patterns:**
- Broad exception catches where system stability is critical (never let a single failure crash)
- Silent failures acceptable for non-critical operations (logging, file writes)
- Example from `vlog.py`:
  ```python
  try:
      LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
      with LOG_PATH.open("a", encoding="utf-8") as f:
          f.write(f"{datetime.datetime.now():%Y-%m-%d %H:%M:%S} {line}\n")
  except Exception:
      pass  # a broken log file must never take the voice down
  ```
- Explicit error handling for critical paths with context (e.g., permission gates in `main.py` lines 238-259 use `asyncio.TimeoutError` and custom `PermissionResultDeny`)

**Best Practice:**
- Catch `Exception` only when the operation is non-critical or defensive
- Provide context in logs when catching errors (e.g., `log(f"[perm] timed out, denied")`)

## Logging

**Framework:** `print()` and custom `log()` function

**Implementation:** `backtalk/vlog.py` provides a `log(line: str)` function that:
- Writes to stdout with UTF-8 handling
- Appends to `logs/backtalk.log` with timestamp
- Handles Unicode gracefully (degrades to ASCII on console failure)

**Pattern:**
- Use square-bracket prefixes for categories: `[backtalk]`, `[perm]`, `[you]`, `[console]`, `[ears]`, `[turn]`
- Examples from `main.py`:
  ```python
  log(f"[perm]   asking: {what}")
  log(f"[perm]   denied: {answer!r}")
  log(f"[backtalk] up — agent={NAME} dir={CFG['agent_dir']}")
  log("[turn] interrupted mid-reply by new input")
  ```

**When to Log:**
- Entry/exit of critical operations
- State changes (mode switches, permission decisions)
- User interactions (spoken input, approvals)
- Errors and exceptions
- Resource allocation/cleanup

## Comments

**When to Comment:**
- Module docstrings: Always (extensive, explains purpose, usage, caveats)
- Function docstrings: For complex or public functions; internal helpers less critical
- Inline comments: For non-obvious logic, workarounds, or platform-specific behavior

**JSDoc/TSDoc:**
- Not used in this codebase
- Python docstrings used instead (triple quotes at module/function level)

**Example Module Docstring** from `main.py`:
```python
"""backtalk — talk to your Claude Code agent out loud.

Flow: hold the key and speak -> local transcription -> your agent's warm
Claude session streams the reply -> sentences go to the mouth the moment
they complete (~1-2s to first audio on warm turns). The greeting plays
over a hidden warmup query so the first real turn is already hot.

Typing in this terminal is a first-class turn too: same conversation,
spoken reply, and typing while it talks interrupts it.
...
"""
```

**Comment Style:**
- Block comments use `# ---- SECTION NAME ----` for visual separation (e.g., line 76 in `main.py`)
- Inline comments explain "why" not "what" (the code shows what; comments explain design decisions)

## Function Design

**Size:**
- Keep functions focused on one responsibility
- Complex logic (e.g., permission gating, state management) documented at the top
- Example: `make_permission_gate()` in `main.py` (lines 213-295) is 83 lines but well-commented with clear phases

**Parameters:**
- Explicit over implicit — pass state rather than relying on globals when possible
- Type hints used where they aid clarity (e.g., `str | None` in `WarmBrain.__init__`)
- Defaults documented in config objects (e.g., `DEFAULTS` dict in `config.py`)

**Return Values:**
- Async generators for streaming results (e.g., `brain.ask_stream(text)` yields sentences)
- Futures/Tasks for async operations (e.g., `speak_task = asyncio.create_task(...)`)
- Dictionaries for structured data (e.g., `session = {"turns": 0, "out_tokens": 0, ...}`)

**Async Patterns:**
- Heavy use of `async`/`await` in backtalk's main loop (`main.py` lines 641-1062)
- `asyncio.create_task()` for concurrent operations (line 936)
- `asyncio.wait()` for multiplexing I/O (line 979)
- Cancellation handled explicitly (`speak_task.cancel()`)

## Module Design

**Exports:**
- Modules export a mix of classes, functions, and configuration objects
- No explicit `__all__` used; all public-looking names are importable
- Example: `backtalk/config.py` exports `CFG` (the loaded config dict) and `DISCIPLINE` (string constant)

**Barrel Files:**
- Not used; each module focused on one concern

**Module Organization:**
- `backtalk/main.py`: Entry point, event loop, permission gate, voice console
- `backtalk/config.py`: Configuration loading, defaults, spoken discipline
- `backtalk/brain.py`: Claude agent SDK integration, session management
- `backtalk/ears.py`: Microphone recording, Whisper transcription
- `backtalk/mouth.py`: TTS output (Kokoro or ElevenLabs), audio ducking
- `backtalk/signals.py`: Signal bus (state files read/written for visualizers)
- `backtalk/vlog.py`: Logging with file persistence

## License Headers

**Required:**
All source files start with an AGPL-3.0-or-later license header. Examples:

**Python:**
```python
# backtalk: talk to your Claude Code agent out loud.
# Copyright (C) 2026 Jared Rhodenizer
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU Affero General Public License as published
# by the Free Software Foundation, either version 3 of the License, or
# (at your option) any later version.
#
# ... (full header as in files)
# SPDX-License-Identifier: AGPL-3.0-or-later
```

**JavaScript:**
```javascript
/*
 * ai-visualizer: give your AI agent a face.
 * Copyright (C) 2026 Jared Rhodenizer
 * ... (same structure, block comment form)
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
```

## Language-Specific Patterns

**Python:**
- Use `pathlib.Path` for all file operations (e.g., `REPO = Path(__file__).resolve().parent.parent`)
- Type hints with `|` for unions (e.g., `str | None`, `ClaudeSDKClient | None`)
- Defensive programming: catch broad exceptions when stability matters
- Extensive docstrings for non-obvious logic

**JavaScript:**
- "use strict" mode required (line 55 in `core.js`)
- Closure-based modules (Immediately Invoked Function Expression pattern)
- Block comments with dashes for section markers

**PowerShell:**
- Mandatory parameters marked `[Parameter(Mandatory)]`
- PascalCase for all variables (`$TenantId`, `$TokenResponse`)
- Backticks for line continuation
- Native cmdlet names preferred (e.g., `Install-Module`, `Connect-ExchangeOnline`)

---

*Convention analysis: 2026-09-16*
