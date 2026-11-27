"""Indic script -> plain Latin, for name matching only.

Telugu, Devanagari, Kannada and Malayalam go through indic-transliteration.
Tamil gets a small dedicated table: the library's Tamil scheme guesses
voiced/aspirated sounds (சுரேஷ் -> "jhureSh"), which breaks matching.
"""

from __future__ import annotations

import re

from indic_transliteration import sanscript
from indic_transliteration.sanscript import transliterate

SCRIPTS = {
    "te": (0x0C00, 0x0C7F, sanscript.TELUGU),
    "hi": (0x0900, 0x097F, sanscript.DEVANAGARI),
    "kn": (0x0C80, 0x0CFF, sanscript.KANNADA),
    "ml": (0x0D00, 0x0D7F, sanscript.MALAYALAM),
    "ta": (0x0B80, 0x0BFF, None),
}

# Malayalam chillu letters are final consonants; spell them as consonant + virama.
_CHILLU = str.maketrans({"ൺ": "ണ്", "ർ": "ര്", "ൽ": "ല്", "ൾ": "ള്", "ൻ": "ന്", "ൿ": "ക്"})

_TA_CONS = {
    "க": "k", "ங": "n", "ச": "s", "ஞ": "n", "ட": "t", "ண": "n", "த": "t", "ந": "n", "ப": "p",
    "ம": "m", "ய": "y", "ர": "r", "ல": "l", "வ": "v", "ழ": "l", "ள": "l", "ற": "r", "ன": "n",
    "ஜ": "j", "ஷ": "sh", "ஸ": "s", "ஹ": "h",
}
_TA_VOWELS = {"அ": "a", "ஆ": "a", "இ": "i", "ஈ": "i", "உ": "u", "ஊ": "u", "எ": "e", "ஏ": "e",
              "ஐ": "ai", "ஒ": "o", "ஓ": "o", "ஔ": "au"}
_TA_SIGNS = {"ா": "a", "ி": "i", "ீ": "i", "ு": "u", "ூ": "u", "ெ": "e", "ே": "e", "ை": "ai",
             "ொ": "o", "ோ": "o", "ௌ": "au"}
_TA_VIRAMA = "்"


def _tamil(text: str) -> str:
    out, i = [], 0
    while i < len(text):
        c = text[i]
        if c in _TA_CONS:
            nxt = text[i + 1] if i + 1 < len(text) else ""
            out.append(_TA_CONS[c])
            if nxt == _TA_VIRAMA:
                i += 2
                continue
            if nxt in _TA_SIGNS:
                out.append(_TA_SIGNS[nxt])
                i += 2
                continue
            out.append("a")  # inherent vowel
        elif c in _TA_VOWELS:
            out.append(_TA_VOWELS[c])
        i += 1
    return "".join(out)


def script_of(text: str) -> str | None:
    for code, (lo, hi, _) in SCRIPTS.items():
        if any(lo <= ord(ch) <= hi for ch in text):
            return code
    return None


def to_latin_raw(text: str) -> str:
    """Romanise Indic text (ITRANS-like, mixed case); Latin text passes through."""
    code = script_of(text)
    if code is None:
        return text
    if code == "ta":
        return _tamil(text)
    if code == "ml":
        text = text.translate(_CHILLU)
    out = transliterate(text, SCRIPTS[code][2], sanscript.ITRANS)
    if code == "hi" and out.endswith("a") and re.search(r"[क-हक़-य़]$", text):
        out = out[:-1]  # Hindi drops the final schwa: रमेश = Ramesh
    return out
