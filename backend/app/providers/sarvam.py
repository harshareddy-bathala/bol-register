"""Shared Sarvam AI client (one SARVAM_API_KEY for speech, voice and the LLM).

Checked against docs.sarvam.ai on 27 Nov 2026:
  - STT  POST /speech-to-text       model saaras:v4, mode codemix, WebM/Opus accepted, < 30 s
  - TTS  POST /text-to-speech       model bulbul:v3, <= 2,500 chars, base64 WAV in `audios`
  - Chat POST /v1/chat/completions  sarvam-105b(-conversations), response_format json_schema
Auth is the api-subscription-key header, set by the official `sarvamai` SDK.

Privacy: audio, transcripts and model output are never logged.
"""

from __future__ import annotations

import logging
import threading
from contextvars import ContextVar
import time
from collections import deque

from ..config import sarvam_key

# Only the kind of failure is logged (e.g. "ReadTimeout"), never audio, text or results.
log = logging.getLogger("bol_register.sarvam")


def failed(capability: str, err: Exception) -> "ProviderError":
    log.warning("Sarvam %s failed (%s); falling back", capability, type(err).__name__)
    return ProviderError(type(err).__name__)


class KeyNotSet(Exception):
    """No SARVAM_API_KEY: the caller falls back to the no-key provider."""


class ProviderError(Exception):
    """Sarvam failed (network, quota, bad response): the caller falls back."""


TIMEOUT_S = 15


def request_options(timeout_s: int = TIMEOUT_S) -> dict:
    # No silent retries: on failure we fall back at once instead of making her wait.
    return {"timeout_in_seconds": timeout_s, "max_retries": 0}

# Our language codes -> Sarvam's BCP-47 codes (all six are supported by STT and TTS).
BCP47 = {"te": "te-IN", "hi": "hi-IN", "en": "en-IN", "ta": "ta-IN", "kn": "kn-IN", "ml": "ml-IN"}


def bcp47(lang: str) -> str:
    return BCP47.get((lang or "").split("-")[0].lower(), "en-IN")


# Sarvam allows about 60 requests a minute per account. At a venue many people
# share the live link (and often one Wi-Fi address), so we keep our own budget
# below that: past it, a call falls back at once (browser voice, built-in
# parser) instead of waiting on a 429. Nobody is blocked; quality steps down.
BUDGET_PER_MIN = 50
# One visitor (one human-check cookie) gets at most this many a minute, so a single
# script cannot spend everyone's share. The caller is set per request in main.py.
PER_CALLER_PER_MIN = 20
caller: ContextVar[str | None] = ContextVar("sarvam_caller", default=None)
_calls: deque[float] = deque()
_by_caller: dict[str, deque[float]] = {}
_budget_lock = threading.Lock()


def _within_budget() -> bool:
    now = time.monotonic()
    who = caller.get()
    with _budget_lock:
        while _calls and now - _calls[0] > 60:
            _calls.popleft()
        if len(_calls) >= BUDGET_PER_MIN:
            return False
        if who is not None:
            mine = _by_caller.setdefault(who, deque())
            while mine and now - mine[0] > 60:
                mine.popleft()
            if len(mine) >= PER_CALLER_PER_MIN:
                return False
            mine.append(now)
            if len(_by_caller) > 5000:  # forget idle callers
                for k in [k for k, q in _by_caller.items() if not q or now - q[-1] > 60]:
                    _by_caller.pop(k, None)
        _calls.append(now)
        return True


def charge() -> None:
    """Count one more call (e.g. a retry) against the budget; ProviderError past it."""
    if not _within_budget():
        log.warning("Sarvam budget reached; falling back")
        raise ProviderError("budget")


def client():
    key = sarvam_key()
    if not key:
        raise KeyNotSet()
    charge()
    from sarvamai import SarvamAI  # imported lazily: no-key mode never loads the SDK

    return SarvamAI(api_subscription_key=key, timeout=TIMEOUT_S)
