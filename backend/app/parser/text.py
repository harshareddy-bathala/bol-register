"""Tokenising and phrase matching shared by every parser module.

The transcript can mix Telugu script, Devanagari, Latin and digits. We keep
each token's character span so every extracted field can report the exact
words it came from (`source_text`).
"""

from __future__ import annotations

import json
import re
import unicodedata
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

LEXICON_DIR = Path(__file__).parent / "lexicon"

# One character class per script, so a word never mixes scripts.
# Digits are excluded (they are mapped to ASCII first).
_SCRIPTS = {
    "te": "ఀ-౥౰-౿",
    "hi": "ऀ-ॣ॰-ॿ",  # also excludes danda punctuation
    "ta": "஀-௥௰-௿",
    "kn": "ಀ-೥೰-೿",
    "ml": "ഀ-൥൰-ൿ",
}
_INDIC = "".join(_SCRIPTS.values())
_TOKEN_RE = re.compile(
    r"\d+(?:\.\d+)?|[a-z]+|" + "|".join(f"[{r}‌‍]+" for r in _SCRIPTS.values()) + "|/"
)
# Indic digits -> ASCII (one char each, so offsets stay valid).
_DIGITS = str.maketrans(
    "౦౧౨౩౪౫౬౭౮౯"  # Telugu
    "०१२३४५६७८९"  # Devanagari
    "௦௧௨௩௪௫௬௭௮௯"  # Tamil
    "೦೧೨೩೪೫೬೭೮೯"  # Kannada
    "൦൧൨൩൪൫൬൭൮൯",  # Malayalam
    "0123456789" * 5,
)
# Spelling noise that should not block a match: nukta, chandrabindu, Telugu
# arasunna, zero-width joiners.
_NOISE = str.maketrans({"़": None, "ँ": "ं", "ఁ": None, "‌": None, "‍": None})


@dataclass(frozen=True)
class Token:
    text: str  # as it appears in the (NFC) transcript
    norm: str  # normalised form used for matching
    start: int
    end: int

    @property
    def is_digit(self) -> bool:
        return self.norm[:1].isdigit()

    @property
    def is_indic(self) -> bool:
        return bool(re.match(f"[{_INDIC}]", self.norm))


def prepare(transcript: str) -> str:
    """NFC + lowercase + ASCII digits. Same length as the NFC text."""
    text = unicodedata.normalize("NFC", transcript or "")
    # Lowercase char by char, keeping any char whose lowercase changes length.
    text = "".join(c.lower() if len(c.lower()) == 1 else c for c in text)
    return text.translate(_DIGITS)


def normalise_word(word: str) -> str:
    return word.translate(_NOISE)


def original(transcript: str) -> str:
    """The transcript as spoken (NFC only); same length as prepare()'s output."""
    return unicodedata.normalize("NFC", transcript or "")


def tokenize(text: str, source: str | None = None) -> list[Token]:
    """Tokens of prepared `text`; each token's .text is cut from `source`
    (the original casing) when given, so source_text reads as spoken."""
    src = source if source is not None and len(source) == len(text) else text
    return [
        Token(src[m.start() : m.end()], normalise_word(m.group()), m.start(), m.end())
        for m in _TOKEN_RE.finditer(text)
    ]


def phrase_tokens(phrase: str) -> tuple[str, ...]:
    return tuple(t.norm for t in tokenize(prepare(phrase)))


def span_text(text: str, tokens: list[Token], i: int, j: int) -> str:
    """Exact transcript text covered by tokens[i:j]."""
    if i >= j:
        return ""
    return text[tokens[i].start : tokens[j - 1].end]


# ---- Languages ------------------------------------------------------------
# One lexicon file per language in lexicon/lang/<code>.json. The parser
# merges only the ASHA's chosen languages (+ English, which is always mixed
# in), so her languages are recognised first and other scripts' words cannot
# cause false matches. A new language = one new file.

_ACTIVE: ContextVar[tuple[str, ...] | None] = ContextVar("parser_languages", default=None)


@lru_cache(maxsize=1)
def available_languages() -> tuple[str, ...]:
    return tuple(sorted(p.stem for p in (LEXICON_DIR / "lang").glob("*.json")))


def resolve_languages(langs: list[str] | tuple[str, ...] | None) -> tuple[str, ...]:
    """Known languages in the ASHA's order, plus English. None/empty -> all."""
    avail = available_languages()
    chosen = [code for code in (langs or []) if code in avail]
    if not chosen:
        return avail
    if "en" not in chosen and "en" in avail:
        chosen.append("en")
    return tuple(dict.fromkeys(chosen))


def scripts_in(text: str) -> list[str]:
    """Languages whose script appears in `text` (te, hi, ta, kn, ml), in order of first use.
    A visit typed or heard in a script she did not choose still gets that lexicon."""
    found: list[str] = []
    for ch in text or "":
        for code, rng in _SCRIPTS.items():
            if code not in found and re.match(f"[{rng}]", ch):
                found.append(code)
    return found


def active_languages() -> tuple[str, ...]:
    return _ACTIVE.get() or available_languages()


@contextmanager
def using_languages(langs: list[str] | tuple[str, ...] | None):
    token = _ACTIVE.set(resolve_languages(langs))
    try:
        yield _ACTIVE.get()
    finally:
        _ACTIVE.reset(token)


@lru_cache(maxsize=None)
def _lang_file(code: str) -> dict:
    with open(LEXICON_DIR / "lang" / f"{code}.json", encoding="utf-8") as f:
        return json.load(f)


def _merge(into: dict, data: dict) -> None:
    for k, v in data.items():
        if isinstance(v, dict):
            _merge(into.setdefault(k, {}), v)
        elif isinstance(v, list):
            into.setdefault(k, [])
            into[k] = into[k] + [x for x in v if x not in into[k]]
        else:
            into[k] = v


@lru_cache(maxsize=None)
def _load(section: str, langs: tuple[str, ...]) -> dict:
    merged: dict = {}
    for code in langs:
        _merge(merged, _lang_file(code).get(section, {}))
    return merged


def load(section: str) -> dict:
    """A lexicon section (numbers, terms, medicines, ...) for the active languages."""
    return _load(section, active_languages())


@dataclass(frozen=True)
class Match:
    concept: str
    i: int  # first token index
    j: int  # one past the last token index


class PhraseSet:
    """Concept -> list of phrases, matched greedily (longest phrase first)."""

    def __init__(self, concepts: dict[str, list[str]]):
        entries = []
        for concept, phrases in concepts.items():
            for p in phrases:
                toks = phrase_tokens(p)
                if toks:
                    entries.append((toks, concept))
        # Longest phrase first, so "not given" beats "given".
        self.entries = sorted(entries, key=lambda e: (-len(e[0]), -len("".join(e[0]))))
        self.words = {w for toks, _ in entries for w in toks}

    def match_at(self, tokens: list[Token], i: int) -> Match | None:
        for toks, concept in self.entries:
            n = len(toks)
            if i + n > len(tokens):
                continue
            if all(_word_matches(tokens[i + k], toks[k], last=(k == n - 1)) for k in range(n)):
                return Match(concept, i, i + n)
        return None

    def find_all(self, tokens: list[Token], skip: set[int] | None = None) -> list[Match]:
        skip = skip or set()
        out, i = [], 0
        while i < len(tokens):
            m = None if i in skip else self.match_at(tokens, i)
            if m and not any(k in skip for k in range(m.i, m.j)):
                out.append(m)
                i = m.j
            else:
                i += 1
        return out


MAX_SUFFIX = 4  # code points: లు, గా, కి, లో, గారికి is handled by names.strip_suffixes


def _word_matches(tok: Token, word: str, last: bool) -> bool:
    if tok.norm == word:
        return True
    # Telugu/Hindi words take suffixes (నెల -> నెలలు, వాపు -> వాపుగా, లక్ష్మి -> లక్ష్మికి),
    # but only short ones: "కొత్తపల్లి" (a village) is not "కొత్త" (new) + an ending.
    return (last and tok.is_indic and len(word) >= 3 and tok.norm.startswith(word)
            and len(tok.norm) - len(word) <= MAX_SUFFIX)


def phrases(lexicon: str, *keys: str) -> PhraseSet:
    """PhraseSet for some concepts of a lexicon section (all list concepts if no keys)."""
    return _phrases(lexicon, keys, active_languages())


@lru_cache(maxsize=None)
def _phrases(lexicon: str, keys: tuple[str, ...], langs: tuple[str, ...]) -> PhraseSet:
    data = _load(lexicon, langs)
    chosen = {k: data.get(k, []) for k in keys} if keys else {k: v for k, v in data.items() if isinstance(v, list)}
    return PhraseSet(chosen)
