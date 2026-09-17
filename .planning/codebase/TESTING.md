# Testing Patterns

**Analysis Date:** 2026-09-16

## Test Framework

**Status:** Not implemented

No test framework is currently configured in this codebase. No files matching `*test*.py`, `*spec*.py`, `*test.js`, `conftest.py`, `pytest.ini`, `jest.config.*`, `vitest.config.*`, or similar test infrastructure exist.

**Observed Context:**
- Python projects use standard library and third-party packages, not test frameworks
- No linting or format checkers configured (no `.eslintrc`, `.prettierrc`, `setup.cfg`, `tox.ini`)
- Quality is maintained through code review, careful design, and defensive error handling

## Test File Organization

**Current Status:** Not applicable — no test files exist

**Recommended Pattern (for future implementation):**
- Co-located: Place test files alongside source in the same directory
- Naming: `test_<module>.py` for Python (e.g., `test_main.py`, `test_config.py`)
- Naming: `<module>.test.js` for JavaScript

**Recommended Directory Structure:**
```
backtalk/
├── backtalk/
│   ├── main.py
│   ├── test_main.py         (co-located test)
│   ├── config.py
│   ├── test_config.py
│   ├── brain.py
│   └── test_brain.py
├── pyproject.toml
└── tests/                   (or separate test/ directory)
    ├── conftest.py
    └── integration/
```

## Test Structure

**No Test Structure Currently Exists**

### Recommended Pattern (Future Implementation)

For Python, use `pytest` with this pattern:

```python
# test_main.py
import pytest
from backtalk.main import _norm_speech, _claim_single_instance, console_match

class TestNormalization:
    """Test _norm_speech normalization logic."""
    
    def test_norm_speech_lowercase(self):
        """Lowercase all letters."""
        assert _norm_speech("YES") == "yes"
    
    def test_norm_speech_punctuation(self):
        """Replace non-letters with spaces."""
        assert _norm_speech("yes, please") == "yes please"
    
    def test_norm_speech_collapse(self):
        """Collapse multiple spaces."""
        assert _norm_speech("yes    please") == "yes please"

class TestConsoleVerbs:
    """Test console_match for voice commands."""
    
    def test_exact_match_only(self):
        """Exact matches only; no prefixes."""
        assert console_match("clear the session") == "clear"
        assert console_match("clear") is None  # partial doesn't match
    
    def test_case_insensitive(self):
        """Normalization handles case."""
        assert console_match("CLEAR THE SESSION") == "clear"

@pytest.fixture
def mock_socket(mocker):
    """Mock the instance lock socket."""
    mock = mocker.patch('backtalk.main.socket.socket')
    return mock
```

**Setup/Teardown:**
- Use `@pytest.fixture` for setup/teardown
- Module-level fixtures for expensive operations (config loading, mock servers)
- Function-level fixtures for isolated tests

**Assertion Pattern:**
```python
assert actual == expected
assert condition, "helpful message"
pytest.raises(SpecificException, function, *args)
```

## Mocking

**Recommended Framework:** `pytest-mock` (plugin for pytest)

**Pattern:**

For operations that are expensive or require external services (SDK calls, file I/O, network), use mocks:

```python
# Example: test permission gate timeout
@pytest.mark.asyncio
async def test_permission_timeout(mocker):
    """Timeout after 75 seconds with no answer."""
    # Mock the loop.time() to control elapsed time
    mock_loop = mocker.MagicMock()
    mock_loop.time.side_effect = [0.0, 74.0, 76.0]  # crossed timeout
    
    # Mock mouth to capture spoken output
    mock_mouth = mocker.MagicMock()
    
    # Call the gate
    gate = make_permission_gate(mock_mouth)
    result = await gate("Write", {"file_path": "test.py"}, None)
    
    # Assert timeout was enforced
    assert isinstance(result, PermissionResultDeny)
    assert "timeout" in result.message.lower()
    mock_mouth.say.assert_called_with("No answer, so I didn't do it.")
```

**What to Mock:**
- External APIs (Claude SDK, ElevenLabs)
- File system operations in unit tests (keep unit tests fast)
- System calls (socket operations, subprocess)
- Time/clock (for timeout tests)

**What NOT to Mock:**
- Core business logic functions (test real implementations)
- Data validation (test actual validation)
- Configuration loading (test with real config files in fixtures)

## Fixtures and Factories

**Test Data:**

Recommended pattern using `pytest` fixtures:

```python
# conftest.py (shared across all tests)
import pytest
from backtalk.config import DEFAULTS

@pytest.fixture
def base_config():
    """Fresh copy of default config."""
    return dict(DEFAULTS)

@pytest.fixture
def mock_cfgfile(tmp_path, base_config):
    """Temporary config file for testing."""
    cfg_file = tmp_path / "backtalk.json"
    import json
    cfg_file.write_text(json.dumps(base_config))
    return cfg_file

@pytest.fixture
def mock_mouth(mocker):
    """Mock Mouth with say() and wait_done() methods."""
    mock = mocker.MagicMock()
    mock.speaking = False
    mock.say = mocker.MagicMock()
    mock.wait_done = mocker.MagicMock()
    return mock

@pytest.fixture
async def mock_brain(mocker):
    """Mock WarmBrain with session state."""
    mock = mocker.MagicMock()
    mock.model = "claude-sonnet-5"
    mock.session = {"turns": 1, "out_tokens": 100, "in_tokens": 50, "cost": 0.001}
    return mock
```

**Location:**
- `conftest.py` at project root for shared fixtures
- `tests/fixtures/` directory for complex factory functions

## Coverage

**Current Status:** Not required or tracked

**Recommended Policy (for future):**
- Minimum 70% coverage for new code
- 100% coverage for critical paths (permission gates, error handling)
- Use `pytest-cov`: `pytest --cov=backtalk --cov-report=term-missing`

**View Coverage:**
```bash
pytest --cov=backtalk --cov-report=term-missing
pytest --cov=backtalk --cov-report=html  # generates htmlcov/index.html
```

## Test Types

**Unit Tests:**
- Scope: Individual functions and classes
- Approach: Fast, isolated, mock dependencies
- Location: `test_<module>.py` co-located with source
- Example: Test `_norm_speech()`, `console_match()`, `_write_config_key()`

**Integration Tests:**
- Scope: Multiple modules working together (e.g., permission gate + brain)
- Approach: Use real file system (temporary directories), mock only external APIs
- Location: `tests/integration/`
- Example: Test full voice session startup, config loading + console verb parsing

**E2E Tests:**
- Not used — this is a voice application with hardware dependencies
- Would require: Real microphone, speaker, Claude API account, real file system
- Could be tested manually or with mocks in CI

## Run Commands

**Recommended (for future implementation):**

```bash
# Run all tests
pytest

# Run with verbose output
pytest -v

# Run specific test
pytest tests/test_main.py::TestNormalization::test_norm_speech_lowercase

# Watch mode (pytest-watch)
ptw

# Coverage report
pytest --cov=backtalk --cov-report=term-missing

# Stop on first failure
pytest -x
```

## Common Patterns

**Async Testing:**

Since backtalk uses extensive `async`/`await`, tests must handle async:

```python
# Using pytest-asyncio
import pytest

@pytest.mark.asyncio
async def test_permission_gate_approval():
    """Permission gate returns Allow on 'yes'."""
    mock_mouth = mocker.MagicMock()
    gate = make_permission_gate(mock_mouth)
    
    # Simulate approval by setting future result
    result = await gate("Write", {"file_path": "test.py"}, None)
    # (would need more setup to actually test this)
    
    assert isinstance(result, PermissionResultAllow)

@pytest.mark.asyncio
async def test_speak_reply_empty_response(mocker):
    """speak_reply handles zero-sentence response gracefully."""
    mock_brain = mocker.AsyncMock()
    mock_brain.ask_stream.return_value = []  # async generator
    mock_mouth = mocker.MagicMock()
    
    await speak_reply(mock_brain, mock_mouth, "test")
    
    # Verify state was reset to idle (line 632 in main.py)
    # (assertion would depend on what speak_reply sets on signals)
```

**Error Testing:**

```python
# Test error handling
@pytest.mark.asyncio
async def test_brain_connection_timeout():
    """Brain connection timeout shown to user."""
    brain = WarmBrain()
    
    with pytest.raises(asyncio.TimeoutError):
        await asyncio.wait_for(brain.start(), timeout=0.1)
    
    # Would capture mouth.say() calls to verify error message was spoken

def test_invalid_config_uses_defaults(mocker, tmp_path):
    """Invalid JSON in config falls back to defaults."""
    cfg_file = tmp_path / "backtalk.json"
    cfg_file.write_text("{ broken json")
    
    mocker.setenv("BACKTALK_CONFIG", str(cfg_file))
    cfg = load()  # should not raise
    
    assert cfg["model"] == DEFAULTS["model"]
```

## Gaps & Risks

**Critical Untested Areas:**
- Permission gate (`make_permission_gate()`) — complex state machine, high impact
- Console verb matching (`console_match()`) — multiple branches, easy to break
- Socket instance lock (`_claim_single_instance()`) — prevents race conditions, untested
- Async task cancellation and cleanup (lines 900-924 in `main.py`) — subtle timing bugs likely

**Recommended Priority:**
1. Unit tests for permission logic (string matching, timeout handling)
2. Unit tests for console commands (exact phrase matching)
3. Integration test for full voice session startup
4. Async tests for task cancellation patterns

---

*Testing analysis: 2026-09-16*
