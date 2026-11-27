"""Which provider is active for each capability.

Each capability (SpeechToText, TextToSpeech, VisitExtractor) has a no-key
default. Keyed providers (Sarvam, LLM) are added in M5 behind the same
interfaces; until then this reports the defaults plus which keys exist.
"""

from ..config import llm_key_set, sarvam_key_set


def active_providers() -> dict[str, str]:
    sarvam = sarvam_key_set()
    return {
        "stt": "sarvam" if sarvam else "browser",
        "tts": "sarvam" if sarvam else "browser",
        "extractor": "llm" if llm_key_set() else "rules",
    }


def keys() -> dict[str, bool]:
    return {"sarvam": sarvam_key_set(), "llm": llm_key_set()}
