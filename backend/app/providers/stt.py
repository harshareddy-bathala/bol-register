"""SpeechToText. No key: the browser's Web Speech API does it (nothing here).
With a key: Sarvam Saaras v4 in code-mix mode, so English words she mixes in
(BP, months, tablets) come back in Latin script, which the parser reads.
"""

from __future__ import annotations

from .sarvam import bcp47, client, failed, request_options

MODEL = "saaras:v4"
MAX_BYTES = 2_000_000  # ~30 s of WebM/Opus is far less; sync STT is for < 30 s


def transcribe(audio: bytes, filename: str, content_type: str, language: str) -> dict:
    """Return {transcript, language_code}. Raises KeyNotSet or ProviderError."""
    c = client()
    # Sarvam accepts "audio/webm" but rejects Chrome's "audio/webm;codecs=opus" (checked 27 Nov).
    content_type = (content_type or "audio/webm").split(";")[0].strip() or "audio/webm"
    try:
        res = c.speech_to_text.transcribe(
            file=(filename or "audio.webm", audio, content_type),
            model=MODEL, mode="codemix", language_code=bcp47(language),
            request_options=request_options(15),
        )
    except Exception as err:  # network, quota, 4xx/5xx: fall back to the browser transcript
        raise failed("stt", err) from err
    return {"transcript": (getattr(res, "transcript", "") or "").strip(),
            "language_code": getattr(res, "language_code", None)}
