"""Spoken numbers in Telugu, Hindi and English (CLAUDE.md 7.1).

Handles digits, word numbers in native script and romanized, English words
written in Telugu/Devanagari script, compounds (ఇరవై ఐదు = 25,
एक सौ तीस = 130, one hundred thirty), the Telugu combining hundred
(నూట ముప్పై = 130), ordinals (ఎనిమిదో, आठवां, 20th, 20వ) and decimals
(10.5, పది పాయింట్ ఐదు).
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache

from .text import Token, active_languages, load, normalise_word


@dataclass(frozen=True)
class Number:
    value: float
    i: int  # first token
    j: int  # one past the last token
    ordinal: bool = False

    @property
    def int_value(self) -> int | None:
        return int(self.value) if float(self.value).is_integer() else None


class _Lex:
    def __init__(self) -> None:
        d = load("numbers")
        n = normalise_word
        self.values = {n(k): v for k, v in d.get("values", {}).items()}
        self.ordinals = {n(k): v for k, v in d.get("ordinals", {}).items()}
        self.markers = {n(k) for k in d.get("ordinal_markers", [])}
        self.hundreds = {n(k) for k in d.get("hundred_multipliers", [])}
        self.prefix = {n(k) for k in d.get("hundred_prefix", [])}
        self.points = {n(k) for k in d.get("point_words", [])}
        self.joiners = {n(k) for k in d.get("joiners", [])}
        _add_joined(self.values, self.prefix)
        self.vocab = set(self.values) | set(self.ordinals) | self.markers | self.hundreds | self.prefix | self.points


# ---- Joined compounds -------------------------------------------------------
# STT often writes a compound as one word: நூற்றுப்பத்து (110), నూటముప్పై (130),
# എഴുപത്തഞ്ചു... and South Indian scripts fuse a vowel-initial second part
# into the first (முப்பத்து + ஐந்து -> முப்பத்தைந்து, నూట + ఇరవై -> నూటిరవై).
# We generate those joined forms from the lexicon, so no list has to spell them.

def _block(ch: str) -> int:
    return ord(ch) & ~0x7F  # start of the 128-char Indic block (Devanagari 0x900, Tamil 0xB80, ...)


def _is_sign(ch: str) -> bool:
    """A dependent vowel sign or virama (offsets 0x3E-0x4D in every Indic block)."""
    return 0x900 <= ord(ch) < 0xD80 and 0x3E <= ord(ch) - _block(ch) <= 0x4D


def _is_vowel(ch: str) -> bool:
    """An independent vowel (offsets 0x06-0x14); அ/अ (0x05) has no sign."""
    return 0x900 <= ord(ch) < 0xD80 and 0x05 <= ord(ch) - _block(ch) <= 0x14


def joined_forms(first: str, second: str) -> set[str]:
    """Ways `first second` is written as one word (same script only)."""
    if not first or not second or not 0x900 <= ord(first[-1]) < 0xD80 or _block(first[-1]) != _block(second[0]):
        return set()
    out = {first + second}
    if _is_vowel(second[0]):
        base = first[:-1] if _is_sign(first[-1]) else first
        off = ord(second[0]) - _block(second[0])
        sign = "" if off == 0x05 else chr(_block(second[0]) + off + 0x38)  # இ -> ி, ஐ -> ை
        out.add(base + sign + second[1:])
    return out


def _add_joined(values: dict[str, int], prefixes: set[str]) -> None:
    """tens + unit (ఇరవైఐదు = 25) and hundred-prefix + 1..99 (நூற்றுப்பத்து = 110)."""
    tens = [(w, v) for w, v in values.items() if v in range(20, 100, 10)]
    units = [(w, v) for w, v in values.items() if 1 <= v <= 9]
    for tw, tv in tens:
        for uw, uv in units:
            for form in joined_forms(tw, uw):
                values.setdefault(form, tv + uv)
    small = [(w, v) for w, v in values.items() if 1 <= v <= 99]
    for p in prefixes:
        for w, v in small:
            for form in joined_forms(p, w):
                values.setdefault(form, 100 + v)


def lex() -> _Lex:
    return _lex(active_languages())


@lru_cache(maxsize=None)
def _lex(_langs: tuple[str, ...]) -> _Lex:
    return _Lex()  # built while those languages are active


def is_number_word(tok: Token) -> bool:
    L = lex()
    return tok.is_digit or tok.norm in L.values or tok.norm in L.ordinals or tok.norm in L.hundreds or tok.norm in L.prefix


_POINT = {"point", "पॉइंट", "दशमलव", "పాయింట్", "புள்ளி", "ಪಾಯಿಂಟ್", "പോയിന്റ്"}


def parse_number(tokens: list[Token], i: int, allow_decimal: bool = False) -> Number | None:
    """Parse the number starting at tokens[i], or None if there is none."""
    if i >= len(tokens):
        return None
    L = lex()
    tok = tokens[i]

    if tok.is_digit:
        value: float = float(tok.norm) if "." in tok.norm else int(tok.norm)
        j = i + 1
        ordinal = False
        # "8 point 5" (said, or how STT writes "8.5" when spoken).
        if (allow_decimal and isinstance(value, int) and j + 1 < len(tokens)
                and tokens[j].norm in _POINT and tokens[j + 1].is_digit and "." not in tokens[j + 1].norm):
            return Number(float(f"{value}.{tokens[j + 1].norm}"), i, j + 2, False)
        if j < len(tokens) and tokens[j].norm in L.markers:
            ordinal, j = True, j + 1
        return Number(value, i, j, ordinal)

    total, current, j, ordinal, used = 0, 0, i, False, False
    while j < len(tokens):
        w = tokens[j].norm
        if w in L.prefix and not used:  # నూట ముప్పై = 100 + 30
            total, used, j = 100, True, j + 1
            continue
        if w in L.hundreds and total == 0:
            total += (current or 1) * 100  # एक सौ / రెండు వందల / hundred
            current, used, j = 0, True, j + 1
            continue
        if w in L.joiners and used and j + 1 < len(tokens) and _is_word_number(tokens[j + 1]):
            j += 1  # "one hundred and thirty"
            continue
        is_ord = w in L.ordinals
        v = L.ordinals.get(w) if is_ord else L.values.get(w)
        if v is None:
            break
        if current == 0:
            current = v
        elif current >= 20 and current % 10 == 0 and v < 10:
            current += v  # twenty five / ఇరవై ఐదు
        else:
            break  # a new number starts here
        used, j = True, j + 1
        if is_ord:
            ordinal = True
            break
    if not used:
        return None
    if not ordinal and j < len(tokens) and tokens[j].norm in L.markers:
        ordinal, j = True, j + 1  # ఇరవై వ తేదీ
    value = total + current

    if allow_decimal and not ordinal and j + 1 < len(tokens) and tokens[j].norm in L.points:
        frac = tokens[j + 1]
        d = L.values.get(frac.norm) if not frac.is_digit else int(frac.norm) if frac.norm.isdigit() else None
        if d is not None and 0 <= d <= 9:
            return Number(value + d / 10, i, j + 2)
    return Number(value, i, j, ordinal)


def _is_word_number(tok: Token) -> bool:
    L = lex()
    return tok.norm in L.values or tok.norm in L.ordinals
