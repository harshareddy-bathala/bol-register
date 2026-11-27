"""Which provider is active for each capability.

Each capability (SpeechToText, TextToSpeech, VisitExtractor) has a no-key
default. A keyed provider is reported as active only when its key is set
AND its integration exists, so the status chip never claims a provider
that is not actually doing the work.
"""

from ..config import llm_key_set, sarvam_key_set

# Integrations that exist (M5). Tests flip these to check the chip logic.
IMPLEMENTED = {"sarvam": True, "llm": True}


def active_providers() -> dict[str, str]:
    sarvam = sarvam_key_set() and IMPLEMENTED["sarvam"]
    llm = llm_key_set() and IMPLEMENTED["llm"]
    return {
        "stt": "sarvam" if sarvam else "browser",
        "tts": "sarvam" if sarvam else "browser",
        "extractor": "llm" if llm else "rules",
    }


def keys() -> dict[str, bool]:
    # "llm" mirrors "sarvam": the LLM extractor runs on Sarvam with the same key.
    return {"sarvam": sarvam_key_set(), "llm": llm_key_set()}
