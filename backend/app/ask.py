"""Spoken answers to "రేపు ఎవరి ఇంటికి వెళ్లాలి?" / "who is due today?".

Answers come only from the database (the due list); nothing is guessed.
High risk first. At most MAX_NAMES names are spoken so the reply stays
under about 10 seconds; the rest are summed up as "ఇంకా 3 మంది".
"""

from __future__ import annotations

from collections import Counter
from typing import Protocol

from . import readback as rb

MAX_NAMES = 5


class DueLike(Protocol):
    name_native: str
    name_latin: str
    relation_type: str
    relation_name: str
    relation_name_native: str | None
    high_risk: bool


def answer_text(day: str, items: list[DueLike], lang: str) -> str:
    """day is 'today' or 'tomorrow'."""
    t = rb.T[lang]["ask"]
    if not items:
        return t[f"none_{day}"]
    same = Counter(i.name_latin.lower() for i in items)
    names = []
    for i in items[:MAX_NAMES]:
        name = rb.in_script(i.name_native, i.name_latin, lang)
        if same[i.name_latin.lower()] > 1 and i.relation_type:  # two Lakshmis: say whose wife
            name += f" ({rb.relation_text(i.relation_type, i.relation_name_native, i.relation_name, lang)})"
        if i.high_risk:
            name += f" — {t['risk']}"
        names.append(name)
    if len(items) > MAX_NAMES:
        names.append(t["more"].format(n=len(items) - MAX_NAMES))
    count = t["count_one"] if len(items) == 1 else t["count_many"].format(n=len(items))
    return t[day].format(count=count, names=rb.T[lang]["sep"].join(names))


def help_text(lang: str) -> str:
    return rb.T[lang]["ask"]["help"]
