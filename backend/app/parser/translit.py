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


# Script-to-script, for read-backs: a name stored in Telugu is said in Devanagari
# to a Hindi-speaking ASHA (and so on). Tamil is never a source: its script has no
# aspirated or voiced letters, so the guess would be worse than the Latin spelling.
_TARGET = {"te": sanscript.TELUGU, "hi": sanscript.DEVANAGARI, "kn": sanscript.KANNADA,
           "ml": sanscript.MALAYALAM, "ta": sanscript.TAMIL}
_VIRAMA = {"te": "్", "hi": "्", "kn": "್", "ml": "്", "ta": "்"}


def _ends_bare_consonant(text: str, code: str) -> bool:
    """True if the last letter is a consonant with its inherent vowel (no sign, no virama)."""
    if not text:
        return False
    lo, hi, _ = SCRIPTS[code]
    c = ord(text[-1])
    # Consonants sit in the same relative block in every Brahmic script: +0x15 .. +0x39.
    return lo + 0x15 <= c <= lo + 0x39


def to_script(text: str, lang: str) -> str | None:
    """Spell an Indic name in `lang`'s script, or None if we should not try."""
    src = script_of(text)
    if src is None or src == "ta" or lang not in _TARGET:
        return None
    if src == lang:
        return text
    word = text.translate(_CHILLU) if src == "ml" else text
    out = transliterate(word, SCRIPTS[src][2], _TARGET[lang])
    if lang == "hi":
        out = out.removesuffix("्")  # రమేష్ -> रमेष, not रमेष्
        if src != "hi" and _ends_bare_consonant(text, src):
            out += "ा"  # రేణుక (Renuka) -> रेणुका: Hindi would drop the final a
    elif src == "hi" and _ends_bare_consonant(text, "hi"):
        out += _VIRAMA[lang]  # राजेश (Rajesh) -> రాజేశ్, not రాజేశ (Rajesha)
    return out
