"""Name normalisation for matching (CLAUDE.md 7.4).

M0: phonetic_key() so seeded beneficiaries have keys.
M1 adds candidate scoring with rapidfuzz and relation-name disambiguation.
"""

import re

from indic_transliteration import sanscript
from indic_transliteration.sanscript import transliterate

_TELUGU = re.compile(r"[ఀ-౿]")
_DEVANAGARI = re.compile(r"[ऀ-ॿ]")

# Applied in order. Collapses spelling variants so that
# Lakshmi, Laxmi, Lakshmee and లక్ష్మి all give the same key.
_RULES: list[tuple[str, str]] = [
    ("ksh", "ks"),
    ("x", "ks"),
    ("aa", "a"),
    ("ee", "i"),
    ("ii", "i"),
    ("oo", "u"),
    ("uu", "u"),
    ("w", "v"),
    ("th", "t"),
    ("dh", "d"),
    ("bh", "b"),
    ("kh", "k"),
    ("gh", "g"),
    ("ph", "f"),
    ("sh", "s"),
    ("z", "j"),
    ("y", "i"),
]


def to_latin(text: str) -> str:
    """Transliterate Telugu or Devanagari to plain lowercase Latin."""
    if _TELUGU.search(text):
        text = transliterate(text, sanscript.TELUGU, sanscript.ITRANS)
    elif _DEVANAGARI.search(text):
        text = transliterate(text, sanscript.DEVANAGARI, sanscript.ITRANS)
    return text.lower()


def phonetic_key(name: str) -> str:
    s = to_latin(name)
    s = re.sub(r"[^a-z]", "", s)
    for old, new in _RULES:
        s = s.replace(old, new)
    s = re.sub(r"(.)\1+", r"\1", s)  # double letters -> single
    # A trailing short 'a' is often dropped in speech (Ramesha / Ramesh).
    if len(s) > 3 and s.endswith("a"):
        s = s[:-1]
    return s
