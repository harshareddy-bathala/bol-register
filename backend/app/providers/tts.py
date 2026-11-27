"""TextToSpeech. No key: the browser's speechSynthesis (or large text + a tone).
With a key: Sarvam Bulbul. Read-backs repeat a lot ("సేవ్ అయింది.", re-asks),
so a small in-memory cache saves credits and time.
"""

from __future__ import annotations

import base64
from collections import OrderedDict

from .sarvam import bcp47, client, failed, request_options

MODEL = "bulbul:v3"
SPEAKER = "priya"  # a female voice, like the ASHA's own
MEDIA_TYPE = "audio/mpeg"  # MP3: ~2.5x smaller than WAV on a weak village signal; same speed (~2 s)
MAX_CHARS = 2500
_CACHE: OrderedDict[tuple[str, str], bytes] = OrderedDict()
_CACHE_SIZE = 128


def synthesize(text: str, language: str) -> bytes:
    """Return MP3 bytes. Raises KeyNotSet or ProviderError."""
    key = (bcp47(language), text)
    if key in _CACHE:
        _CACHE.move_to_end(key)
        return _CACHE[key]
    c = client()
    try:
        res = c.text_to_speech.convert(
            text=text[:MAX_CHARS], language_code=key[0], model=MODEL, speaker=SPEAKER,
            output_audio_codec="mp3", request_options=request_options(10),
        )
        audios = getattr(res, "audios", None) or []
        audio = base64.b64decode(audios[0])
    except Exception as err:
        raise failed("tts", err) from err
    _CACHE[key] = audio
    if len(_CACHE) > _CACHE_SIZE:
        _CACHE.popitem(last=False)
    return audio
