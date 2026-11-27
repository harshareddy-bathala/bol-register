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
        self.vocab = set(self.values) | set(self.ordinals) | self.markers | self.hundreds | self.prefix | self.points


def lex() -> _Lex:
    return _lex(active_languages())


@lru_cache(maxsize=None)
def _lex(_langs: tuple[str, ...]) -> _Lex:
    return _Lex()  # built while those languages are active


def is_number_word(tok: Token) -> bool:
    L = lex()
    return tok.is_digit or tok.norm in L.values or tok.norm in L.ordinals or tok.norm in L.hundreds or tok.norm in L.prefix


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
