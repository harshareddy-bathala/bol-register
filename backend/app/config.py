"""Runtime configuration from environment variables.

All keys are optional. The app must work fully with none of them set
(no-key mode is the default experience).
"""

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _env(name: str) -> str:
    """Return an env var stripped of whitespace, or '' when unset."""
    return (os.environ.get(name) or "").strip()


def database_path() -> Path:
    # In Docker this is /data/bol-register.db (named volume).
    # Locally it defaults to backend/bol-register.db (gitignored).
    raw = _env("DATABASE_PATH")
    return Path(raw) if raw else BACKEND_DIR / "bol-register.db"


def database_url() -> str:
    """Optional Postgres URL (e.g. a managed database for the live demo).

    Empty -> SQLite at database_path() (the Docker / local default).
    postgres:// and postgresql:// are rewritten to use the psycopg 3 driver.
    """
    url = _env("DATABASE_URL")
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


def static_dir() -> Path:
    # Built frontend files. In Docker: /app/static. Locally: frontend/dist.
    raw = _env("STATIC_DIR")
    return Path(raw) if raw else BACKEND_DIR.parent / "frontend" / "dist"


def human_check_enabled() -> bool:
    """The ALTCHA human check guards API writes unless HUMAN_CHECK=off."""
    return _env("HUMAN_CHECK").lower() not in ("off", "0", "false", "no")


def human_check_secret() -> str:
    return _env("HUMAN_CHECK_SECRET")


def sarvam_key() -> str:
    return _env("SARVAM_API_KEY")


def sarvam_key_set() -> bool:
    return bool(sarvam_key())


def llm_key_set() -> bool:
    # One key for everything: the LLM extractor uses Sarvam's chat model too.
    return sarvam_key_set()


def sarvam_tts_speakers() -> str:
    """Optional per-language Bulbul voices, e.g. "te:neha,ta:ritu" (see providers/tts.py)."""
    return _env("SARVAM_TTS_SPEAKERS")


def sarvam_llm_model() -> str:
    """Sarvam chat model for the visit extractor.

    Default sarvam-105b-conversations: Sarvam's real-time model. Measured 27 Nov:
    ~0.8 s and correct on the golden sentence, while sarvam-105b took 9 s or more.
    """
    return _env("SARVAM_LLM_MODEL") or "sarvam-105b-conversations"


def _flag(name: str, default: bool) -> bool:
    raw = _env(name).lower()
    if not raw:
        return default
    return raw not in ("off", "0", "false", "no")


def demo_rolling() -> bool:
    """Sample data: move dates forward each day so today/tomorrow always have houses due."""
    return _flag("DEMO_ROLLING", True)


def demo_daily_reset() -> bool:
    """Shared live demo: reseed on the first request of each IST day instead."""
    return _flag("DEMO_DAILY_RESET", False)


def demo_sandbox() -> bool:
    """Shared live demo (added 12 Dec): each browser gets its own copy of the
    sample register, so one visitor's visits or reset never reach another.
    Off by default (docker compose, real use); SQLite only."""
    return _flag("DEMO_SANDBOX", False) and not database_url()


def demo_mode() -> bool:
    """Any sample-data mode on. With all three off (a real deployment) the
    register holds real records, so "Reset demo data" is refused."""
    return demo_rolling() or demo_daily_reset() or demo_sandbox()
