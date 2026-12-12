"""Name matching against known beneficiaries (CLAUDE.md 7.4).

Names are transliterated to Latin, reduced to a phonetic key and compared
with rapidfuzz. Lakshmi, Laxmi, Lakshmee, లక్ష్మి and लक्ष्मी share one key.
A relation phrase ("రమేష్ భార్య", "रमेश की पत्नी", "wife of Ramesh")
picks between namesakes.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from functools import lru_cache

from rapidfuzz import fuzz

from .numbers import is_number_word, lex as number_lex
from .translit import to_latin_raw
from .text import PhraseSet, Token, active_languages, load, normalise_word, phrases

MATCH_THRESHOLD = 80  # minimum rapidfuzz ratio to call it the same name
CLEAR_MARGIN = 10  # the best must beat the next by this much to be "clear"
SURE = 95  # below this a single match is still asked about ("Vanitha" ~ Anitha = 88)

# Applied in order. Collapses spelling variants of the same sound.
_RULES: list[tuple[str, str]] = [
    ("ksh", "ks"), ("x", "ks"),
    ("mk", "nk"), ("mg", "ng"),  # anusvara before k/g: వెంకట (vemkata) = Venkata
    ("tchu", "ks"), ("tsu", "ks"),  # Tamil லட்சுமி (latsumi) = Lakshmi
    ("aa", "a"), ("ee", "i"), ("ii", "i"), ("oo", "u"), ("uu", "u"),
    ("w", "v"), ("th", "t"), ("dh", "d"), ("bh", "b"), ("kh", "k"), ("gh", "g"), ("ph", "f"),
    ("ch", "s"), ("sh", "s"), ("z", "j"), ("y", "i"),
]
# Tamil script has no voiced stops, so பத்மா reads "patma". Devoice every key
# the same way so Padma and பத்மா meet.
_DEVOICE = str.maketrans({"d": "t", "g": "k", "b": "p", "j": "s"})


def to_latin(text: str) -> str:
    """Transliterate any supported Indic script to plain lowercase Latin letters."""
    text = to_latin_raw(text)
    text = text.replace("è", "e").replace("ò", "o")  # short e/o in ITRANS output
    return re.sub(r"[^a-z]", "", text.lower())


def phonetic_key(name: str) -> str:
    s = to_latin(name)
    for old, new in _RULES:
        s = s.replace(old, new)
    s = s.translate(_DEVOICE)
    s = re.sub(r"(.)\1+", r"\1", s)  # double letters -> single
    if len(s) > 3 and s.endswith("a"):
        s = s[:-1]  # Ramesha / Ramesh, Sujatha / సుజాత
    return s


def display_latin(native: str) -> str:
    """A readable Latin spelling for a newly spoken name."""
    s = to_latin(native)
    return s[:1].upper() + s[1:]


@dataclass
class Person:
    """A known beneficiary, as the parser sees it."""

    id: int
    name_native: str
    name_latin: str
    phonetic_key: str
    relation_type: str
    relation_name: str
    relation_name_native: str | None = None
    village: str = ""
    category: str = ""
    aliases: tuple[str, ...] = ()  # learned phonetic keys (her personal dictionary)


def person_score(word: str, p: Person) -> int:
    """Best match of a spoken word against her name or any learned alias."""
    return max([score(word, p.phonetic_key)] + [score(word, a) for a in p.aliases])


@dataclass
class Relation:
    relation_type: str
    name_token: int  # index of the relation's name (e.g. Ramesh)
    i: int
    j: int


@dataclass
class NameResult:
    status: str  # matched | ambiguous | unknown | missing
    candidates: list[tuple[Person, int]] = field(default_factory=list)
    token: int | None = None
    spoken: str | None = None
    relation: Relation | None = None


def known_words() -> frozenset[str]:
    """Every word the lexicons know, so it is never mistaken for a name."""
    return _known_words(active_languages())


@lru_cache(maxsize=None)
def _known_words(_langs: tuple[str, ...]) -> frozenset[str]:
    words: set[str] = set()
    for name in ("terms", "medicines", "danger_signs", "months"):
        words |= phrases(name).words
    intents = load("intents")
    words |= phrases("intents", "yes", "no", "new_person").words
    words |= {normalise_word(w) for ws in intents.get("relation", {}).values() for w in ws}
    words |= {normalise_word(w) for w in intents.get("relation_link", [])}
    words |= {normalise_word(w) for w in load("names").get("stopwords", [])}
    words |= number_lex().vocab
    return frozenset(words)


def is_name_like(tok: Token) -> bool:
    return len(tok.norm) >= 2 and not tok.is_digit and tok.norm not in known_words() and not is_number_word(tok)


def strip_suffixes(word: str) -> list[str]:
    """The word plus versions without case suffixes (లక్ష్మికి -> లక్ష్మి)."""
    data = load("names")
    out = [word]
    for suf in sorted(data.get("suffixes", []) + data.get("latin_suffixes", []), key=len, reverse=True):
        suf = normalise_word(suf)
        if word.endswith(suf) and len(word) - len(suf) >= 2:
            out.append(word[: -len(suf)])
    return out


# Case endings to take off a spoken name before showing or saving it, as
# (ending, what replaces it), longest first. After a vowel the ending carries a
# glide (சுஜாதாவுக்கு, லட்சுமியை); after a consonant it takes the consonant's
# vowel sign, so the name gets its virama back (ரமேஷுக்கு -> ரமேஷ்).
_DISPLAY_SUFFIXES: tuple[tuple[str, str], ...] = (
    # Telugu
    ("గారికి", ""), ("గారిని", ""), ("గారు", ""), ("గారి", ""), ("కి", ""), ("కు", ""),
    # Tamil
    ("வுக்கு", ""), ("யுக்கு", ""), ("உக்கு", ""), ("வுடைய", ""), ("யுடைய", ""), ("உடைய", ""),
    ("வின்", ""), ("யின்", ""), ("வோட", ""), ("யோட", ""), ("வை", ""), ("யை", ""),
    ("ுக்கு", "்"), ("ுடைய", "்"), ("ின்", "்"), ("ோட", "்"), ("க்கு", ""),
    # Kannada
    ("ಅವರಿಗೆ", ""), ("ಅವರ", ""), ("ಳಿಗೆ", ""), ("ನಿಗೆ", "್"), ("ಗೆ", ""),
    # Malayalam
    ("വിന്റെ", ""), ("യുടെ", ""), ("യ്ക്ക്", ""), ("ിന്റെ", "്"), ("ിന്", "്"), ("ുടെ", "്"),
    ("ന്റെ", ""), ("ക്ക്", ""),
)


def clean_spoken_name(tok: Token) -> str:
    """Spoken name without a dative/genitive/honorific ending, for showing and saving."""
    text = tok.text
    for suf, repl in _DISPLAY_SUFFIXES:
        if text.endswith(suf) and len(text) - len(suf) >= 2:
            return text[: -len(suf)] + repl
    return text


def score(word: str, key: str) -> int:
    return max(int(fuzz.ratio(phonetic_key(v), key)) for v in strip_suffixes(word))


def find_relation(tokens: list[Token], used: set[int]) -> Relation | None:
    rel_words = _relation_phrases()
    links = {normalise_word(w) for w in load("intents").get("relation_link", [])}
    for m in rel_words.find_all(tokens, skip=used):
        # "wife of Ramesh"
        if m.j + 1 < len(tokens) and tokens[m.j].norm == "of" and is_name_like(tokens[m.j + 1]):
            return Relation(m.concept, m.j + 1, m.i, m.j + 2)
        # "W/O Suresh", "D/O Swapna" (as written on forms)
        if tokens[m.j - 1].norm == "o" and m.j < len(tokens) and is_name_like(tokens[m.j]):
            return Relation(m.concept, m.j, m.i, m.j + 1)
        # "రమేష్ భార్య", "रमेश की पत्नी", "Ramesh's wife"
        k = m.i - 1
        while k >= 0 and tokens[k].norm in links:
            k -= 1
        if k >= 0 and is_name_like(tokens[k]):
            return Relation(m.concept, k, k, m.j)
    return None


def _relation_phrases() -> PhraseSet:
    return _relation_set(active_languages())


@lru_cache(maxsize=None)
def _relation_set(_langs: tuple[str, ...]) -> PhraseSet:
    return PhraseSet(load("intents").get("relation", {}))


def _narrow_by_relation(tokens: list[Token], cands: list[tuple[Person, int]], relation: Relation | None):
    """"రమేష్ భార్య లక్ష్మి": keep the namesakes whose relation was said."""
    if not relation:
        return cands
    rel_word = tokens[relation.name_token].norm
    narrowed = [
        (p, s) for p, s in cands
        if score(rel_word, phonetic_key(p.relation_name)) >= MATCH_THRESHOLD
        and p.relation_type == relation.relation_type
    ]
    return narrowed  # empty = the relation she said fits none of them


def _narrow_by_possessive(tokens: list[Token], idx: int, cands: list[tuple[Person, int]]):
    """"Ramesh's Lakshmi": the name before 's picks the namesake (any relation)."""
    if idx >= 2 and tokens[idx - 1].norm == "s" and is_name_like(tokens[idx - 2]) and len(cands) > 1:
        rel_word = tokens[idx - 2].norm
        mine = [(p, s) for p, s in cands if score(rel_word, phonetic_key(p.relation_name)) >= MATCH_THRESHOLD]
        if mine:
            return mine
    return cands


def _is_multi_word(p: Person) -> bool:
    return len(p.name_latin.split()) > 1 or len((p.name_native or "").split()) > 1


def _multi_word_match(tokens: list[Token], people: list[Person], skip: set[int], relation: Relation | None) -> NameResult | None:
    """"వెంకట సత్య లక్ష్మికి" / "Venkata Satya Lakshmi": 3- then 2-word windows, joined,
    against the full key of people with multi-word names. The longer exact match wins,
    so a plain "Lakshmi" in the same sentence does not steal it."""
    multi = [p for p in people if _is_multi_word(p)]
    if not multi:
        return None
    for n in (3, 2):
        for idx in range(len(tokens) - n + 1):
            span = range(idx, idx + n)
            if any(k in skip or not is_name_like(tokens[k]) for k in span):
                continue
            word = "".join(tokens[k].norm for k in span)
            scored = sorted(((p, person_score(word, p)) for p in multi), key=lambda x: -x[1])
            best = scored[0][1]
            if best < MATCH_THRESHOLD + 5:  # a little stricter: windows can glue unrelated words
                continue
            cands = [(p, s) for p, s in scored if s >= best - CLEAR_MARGIN + 1]
            cands = _narrow_by_relation(tokens, cands, relation) if relation else cands
            if not cands:
                continue
            spoken = " ".join(tokens[k].text for k in span)
            return NameResult("matched" if len(cands) == 1 else "ambiguous", cands, idx, spoken, relation)
    return None


_NOT_BEFORE = {"not", "no"}
_NOT_AFTER = {"కాదు", "kaadu", "kadu", "नहीं", "नही", "nahi", "அல்ல", "இல்லை", "ಅಲ್ಲ", "അല്ല", "not"}


_AT_HOME = {"at", "home", "in", "here", "there", "available", "around"}  # "Padma not at home": not a denial


def _denied(tokens: list[Token], idx: int) -> bool:
    if idx + 2 < len(tokens) and tokens[idx + 1].norm == "not" and tokens[idx + 2].norm in _AT_HOME:
        return False
    return (idx > 0 and tokens[idx - 1].norm in _NOT_BEFORE) or (
        idx + 1 < len(tokens) and tokens[idx + 1].norm in _NOT_AFTER)


def match_person(tokens: list[Token], people: list[Person], used: set[int]) -> NameResult:
    relation = find_relation(tokens, used)
    skip = set(used)
    if relation:
        skip.add(relation.name_token)

    multi = _multi_word_match(tokens, people, skip, relation)
    if multi:
        return multi

    for idx, tok in enumerate(tokens):
        if idx in skip or not is_name_like(tok):
            continue
        scored = sorted(((p, person_score(tok.norm, p)) for p in people), key=lambda x: -x[1])
        if not scored or scored[0][1] < MATCH_THRESHOLD:
            continue
        if _denied(tokens, idx) and any(is_name_like(t) for t in tokens[idx + 1:]):
            continue  # "not Padma, Sunitha" / "పద్మ కాదు, సునీత": the next name is the one
        best = scored[0][1]
        cands = [(p, s) for p, s in scored if s >= max(MATCH_THRESHOLD, best - CLEAR_MARGIN + 1)]
        cands = _narrow_by_relation(tokens, cands, relation) if relation else _narrow_by_possessive(tokens, idx, cands)
        if not cands:  # "Padma wife of Kumar": the register's Padma is Venkatesh's wife
            return NameResult("unknown", [], idx, clean_spoken_name(tok), relation)
        # A near miss ("Vanitha" ~ Anitha) is asked about, never saved silently.
        status = "matched" if len(cands) == 1 and best >= SURE else "ambiguous"
        return NameResult(status, cands, idx, tok.text, relation)

    # Nobody known. If the sentence starts with a name-like word, it is a new person.
    for idx in range(min(2, len(tokens))):
        if idx not in skip and is_name_like(tokens[idx]):
            return NameResult("unknown", [], idx, clean_spoken_name(tokens[idx]), relation)
    return NameResult("missing", relation=relation)
