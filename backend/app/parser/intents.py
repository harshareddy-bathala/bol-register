"""Intent detection (CLAUDE.md 7.3), checked before field extraction.

Returns a first guess; parse.py settles visit vs correction vs unclear
once it knows which fields were found.
"""

from __future__ import annotations

from dataclasses import dataclass

from .text import Token, normalise_word, load, phrases


@dataclass
class IntentGuess:
    intent: str  # empty | confirm_yes | confirm_no | maybe_correction | ask_today | ask_tomorrow | ask_incentive | new_person | maybe_visit
    start: int = 0  # first token after the intent words


def _fillers() -> set[str]:
    return {normalise_word(w) for w in load("terms").get("fillers", [])}


def _covers_all(tokens: list[Token], concept: str) -> bool:
    """True if the whole utterance is made of `concept` phrases and fillers."""
    ps = phrases("intents", concept)
    fillers, i = _fillers(), 0
    found = False
    while i < len(tokens):
        if tokens[i].norm in fillers:
            i += 1
            continue
        m = ps.match_at(tokens, i)
        if not m:
            return False
        found, i = True, m.j
    return found


def detect(tokens: list[Token]) -> IntentGuess:
    if not tokens:
        return IntentGuess("empty")

    # "ఈ నెల నా incentive ఎంత?" / "इस महीने मेरा इंसेंटिव" / "my incentive this month"
    if phrases("terms", "incentive").find_all(tokens):
        return IntentGuess("ask_incentive")

    # "ANM ఏం చెప్పింది?" / "what did the ANM say?": her replies, read by Ask.
    if phrases("terms", "anm_reply").find_all(tokens):
        return IntentGuess("ask_other")

    # Questions: "రేపు ఎవరి ఇంటికి వెళ్లాలి?", "आज किसके घर", "who is due tomorrow"
    question = phrases("terms", "question").find_all(tokens)
    if question:
        if phrases("terms", "tomorrow").find_all(tokens):
            return IntentGuess("ask_tomorrow")
        if phrases("terms", "today").find_all(tokens):
            return IntentGuess("ask_today")
    if _has_phrase(tokens, "who is due tomorrow", "tomorrow s visits", "tomorrow visits"):
        return IntentGuess("ask_tomorrow")

    if _covers_all(tokens, "yes"):
        return IntentGuess("confirm_yes")
    if _covers_all(tokens, "no"):
        return IntentGuess("confirm_no")

    # "కొత్త పేరు, సుజాత, రాజు భార్య" — only at the start of the sentence.
    first = 1 if tokens[0].norm in _fillers() and len(tokens) > 1 else 0
    m = phrases("intents", "new_person").match_at(tokens, first)
    # A name must follow: "new BP for Padma" is a visit, not a new person called "BP".
    if m and m.j < len(tokens) and _name_follows(tokens, m.j):
        return IntentGuess("new_person", m.j)

    # "కాదు, BP నూట నలభై" — a "no" word followed by something else.
    m = phrases("intents", "no").match_at(tokens, first)
    if m:
        return IntentGuess("maybe_correction", m.j)
    return IntentGuess("maybe_visit")


def _has_phrase(tokens: list[Token], *texts: str) -> bool:
    from .text import PhraseSet

    return bool(PhraseSet({"x": list(texts)}).find_all(tokens))


def _name_follows(tokens: list[Token], k: int) -> bool:
    from .names import is_name_like

    while k < len(tokens) and tokens[k].norm in ("name", "person", "is", "ka", "का", "పేరు", "నామ"):
        k += 1
    return k < len(tokens) and is_name_like(tokens[k])
