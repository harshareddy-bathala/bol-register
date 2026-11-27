"""Next-visit dates (CLAUDE.md 7.2). Always returns an ISO date, never a past one.

Forms: "20th", "ఇరవై వ తేదీ", "ఇరవయ్యో తేదీ", "20వ తేదీ", "20 తారీఖు",
"20 तारीख", "next checkup 20", "డిసెంబర్ 5" / "5 December",
"రేపు" / "कल" / "tomorrow" (+1), "ఎల్లుండి" / "परसों" (+2),
"వచ్చే వారం" / "अगले हफ्ते" / "next week" (+7).
"""

from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import date, timedelta

from .numbers import parse_number
from .text import Token, load, phrases

RELATIVE_DAYS = {"tomorrow": 1, "day_after": 2, "next_week": 7}
_SINCE = {"से", "నుండి", "నుంచి", "since", "from", "se"}


@dataclass
class DateHit:
    value: date | None
    i: int
    j: int
    confidence: float
    issue: str | None = None  # e.g. "date_in_past"


def next_day_of_month(day: int, today: date) -> date | None:
    """The next date strictly after today whose day-of-month is `day`."""
    if not 1 <= day <= 31:
        return None
    y, m = today.year, today.month
    for _ in range(13):
        if day <= calendar.monthrange(y, m)[1]:
            d = date(y, m, day)
            if d > today:
                return d
        m = 1 if m == 12 else m + 1
        y = y + 1 if m == 1 else y
    return None


def _month_name_at(tokens: list[Token], k: int) -> int | None:
    if 0 <= k < len(tokens):
        m = phrases("months").match_at(tokens, k)
        if m:
            return int(m.concept)
    return None


def find_date(tokens: list[Token], today: date, used: set[int], expect: bool = False) -> DateHit | None:
    """Find the first next-visit date. `expect` = we just asked for the date,
    so a bare number counts as a day of month."""
    terms = phrases("terms", "tomorrow", "day_after", "next_week")
    for m in terms.find_all(tokens, skip=used):
        # "कल से खून आ रहा" = since yesterday, not a next-visit date.
        if m.j < len(tokens) and tokens[m.j].norm in _SINCE:
            continue
        return DateHit(today + timedelta(days=RELATIVE_DAYS[m.concept]), m.i, m.j, 0.9)

    date_word = phrases("terms", "date_word")
    cue = phrases("terms", "next", "checkup")
    for i in range(len(tokens)):
        if i in used:
            continue
        num = parse_number(tokens, i)
        if num is None or num.int_value is None or any(k in used for k in range(num.i, num.j)):
            continue
        day, j = num.int_value, num.j

        # "డిసెంబర్ 5" / "5 December" / "5 दिसंबर"
        month = _month_name_at(tokens, j) or _month_name_at(tokens, i - 1)
        if month and 1 <= day <= 31:
            start, end = (i, j + 1) if _month_name_at(tokens, j) else (i - 1, j)
            return _explicit(day, month, today, start, end)

        if j < len(tokens) and j not in used and date_word.match_at(tokens, j):
            end = date_word.match_at(tokens, j).j
            return _day_hit(day, today, i, end, 0.95)
        if num.ordinal and _is_english_ordinal(tokens, num.i, num.j):
            return _day_hit(day, today, i, j, 0.85)  # "20th", "twentieth", "ట్వంటీయత్"
        # "next checkup 20" — a bare number right after a next/checkup word.
        if any(cue.match_at(tokens, k) for k in range(max(0, i - 2), i)) and 1 <= day <= 31:
            return _day_hit(day, today, i, j, 0.6)
        if expect and 1 <= day <= 31:
            return _day_hit(day, today, i, j, 0.7)
    return None


def _is_english_ordinal(tokens: list[Token], i: int, j: int) -> bool:
    last = tokens[j - 1].norm
    if last in ("th", "st", "nd", "rd"):
        return True
    word = tokens[i].norm
    return word in load("numbers").get("ordinals", {}) and (word.isascii() or word.endswith("త్"))


def _day_hit(day: int, today: date, i: int, j: int, conf: float) -> DateHit:
    d = next_day_of_month(day, today)
    return DateHit(d, i, j, conf, None if d else "date_invalid")


def _explicit(day: int, month: int, today: date, i: int, j: int) -> DateHit:
    try:
        d = date(today.year, month, day)
    except ValueError:
        return DateHit(None, i, j, 0.5, "date_invalid")
    if d <= today:
        # A month name with a day already gone: likely next year in Dec->Jan,
        # otherwise a mistake we should re-ask rather than guess.
        if month < today.month and today.month - month >= 6:
            return DateHit(date(today.year + 1, month, day), i, j, 0.8)
        return DateHit(None, i, j, 0.5, "date_in_past")
    return DateHit(d, i, j, 0.95)
