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


def to_script(text: str, lang: str, long_final_i: bool = True) -> str | None:
    """Spell an Indic name in `lang`'s script, or None if we should not try.

    `long_final_i`: a final short i becomes ī in Hindi (లక్ష్మి -> लक्ष्मी). Callers
    turn it off for husbands' names, where Hindi keeps it short (రవి -> रवि).
    """
    src = script_of(text)
    if src is None or src == "ta" or lang not in _TARGET:
        return None
    if src == lang:
        return text
    word = text.translate(_CHILLU) if src == "ml" else text
    if src == "hi" and lang in ("te", "kn", "ml") and word.endswith("ा"):
        word = word[:-1]  # रेखा -> రేఖ: these scripts end the name on the inherent a
    out = transliterate(word, SCRIPTS[src][2], _TARGET[lang])
    bare = _ends_bare_consonant(text, src)  # Hindi: a dropped final a (राजेश); else: an inherent a (పద్మ)
    if lang == "hi":
        out = _hindi(out, from_south=src != "hi", bare=bare, long_final_i=long_final_i)
    elif lang == "ta":
        out = _tamil_spelling(out) + ("்" if src == "hi" and bare else "ா" if bare else "")
    elif src == "hi" and bare:
        out += _VIRAMA[lang]  # राजेश (Rajesh) -> రాజేశ్, not రాజేశ (Rajesha)
    if lang == "kn" and src != "hi":
        out = re.sub(r"(?<!ಕ್)ಷ", "ಶ", out)  # రమేష్ -> ರಮೇಶ್ (but ಲಕ್ಷ್ಮಿ keeps ಕ್ಷ)
    if lang == "ml":
        out = _nasal(out, "ം", "്", "ങ", "ഞ", "ണ", "ന", "മ")  # വെംകടേഷ് -> വെങ്കടേഷ്
    return out


def _hindi(out: str, from_south: bool, bare: bool, long_final_i: bool) -> str:
    out = out.removesuffix("्")  # రమేష్ -> रमेश, not रमेश्
    out = out.replace("ॆ", "े").replace("ॊ", "ो")  # Hindi has no short e/o: वॆंकटेश -> वेंकटेश
    if from_south:
        # Telugu/Kannada/Malayalam write the "sh" of Ramesh as ష; Hindi spells it श.
        # क्ष (Lakshmi) stays as it is.
        out = re.sub(r"(?<!क्)ष", "श", out)
        if bare:
            out += "ा"  # రేణుక (Renuka) -> रेणुका: Hindi would drop the final a
    if long_final_i and out.endswith("ि"):
        out = out[:-1] + "ी"  # లక్ష్మి -> लक्ष्मी
    return out


def _tamil_spelling(out: str) -> str:
    """Spell a name the way Tamil writes it (திவ்யா, சுனிதா, வெங்கடேஷ்)."""
    out = _nasal(out, "ம்", "்", "ங", "ஞ", "ண", "ந", "ம")  # வெம்கடேஷ் -> வெங்கடேஷ்
    # ந only starts a word (and stays before த: சாந்தி); inside a word Tamil writes ன.
    out = re.sub(r"(?<=[\u0B80-\u0BFF])ந(?!்த)", "ன", out)
    out = re.sub(r"ஶ(?=்ர)", "ஸ", out)  # ஶ்ரீ -> ஸ்ரீ
    out = out.replace("ஶ", "ஷ")  # ராஜேஶ் -> ராஜேஷ்
    return re.sub(r"ஸ(?!்)", "ச", out)  # ஸுநீத -> சுனீத; ஸ்ரீ / -ஸ் keep ஸ
    # (the caller adds the long final ா: பத்ம -> பத்மா, as Tamil says it)


def _nasal(out: str, anusvara: str, virama: str, ng: str, ny: str, nn: str, n: str, m: str) -> str:
    """Anusvara before a consonant -> that consonant's own nasal (ವೆಂಕ -> வெங்க)."""
    lo = ord(ng) & ~0x7F
    groups = [(0x15, 0x19, ng), (0x1A, 0x1E, ny), (0x1F, 0x23, nn), (0x24, 0x28, n), (0x2A, 0x2E, m)]

    def repl(mt: re.Match) -> str:
        off = ord(mt.group(1)) - lo
        nasal = next((g for a, b, g in groups if a <= off <= b), None)
        return (nasal + virama + mt.group(1)) if nasal else mt.group(0)

    return re.sub(re.escape(anusvara) + r"([" + chr(lo + 0x15) + "-" + chr(lo + 0x39) + "])", repl, out)
