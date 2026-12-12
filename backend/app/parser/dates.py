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
UNIT_DAYS = {"unit_day": 1, "unit_week": 7}
WEEKDAYS = tuple(f"weekday_{n}" for n in range(7))  # Monday = 0, as date.weekday()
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
    # "not at home, come on Monday / on the 25th": the day after "not at home" is when to come again.
    cue = phrases("terms", "next", "checkup", "not_home")
    has_cue = expect or bool(cue.find_all(tokens))
    terms = phrases("terms", "tomorrow", "day_after", "next_week", "next_month")
    past = phrases("terms", "past_marker")
    for m in terms.find_all(tokens, skip=used):
        # "कल से खून आ रहा" = since yesterday, not a next-visit date.
        if m.j < len(tokens) and tokens[m.j].norm in _SINCE:
            continue
        # Hindi कल is also "yesterday": "कल खून आया था" is about the past.
        if m.concept == "tomorrow" and any(past.match_at(tokens, k) for k in range(m.j, min(m.j + 6, len(tokens)))):
            continue
        if m.concept == "next_month":
            return DateHit(add_months(today, 1), m.i, m.j, 0.75)
        return DateHit(today + timedelta(days=RELATIVE_DAYS[m.concept]), m.i, m.j, 0.9)

    hit = _duration(tokens, today, used, cue)
    if hit:
        return hit
    if has_cue:
        for m in phrases("terms", *WEEKDAYS).find_all(tokens, skip=used):
            wd = int(m.concept[-1])
            ahead = (wd - today.weekday()) % 7 or 7  # always after today
            return DateHit(today + timedelta(days=ahead), m.i, m.j, 0.85)

    date_word = phrases("terms", "date_word")
    for i in range(len(tokens)):
        if i in used:
            continue
        num = parse_number(tokens, i)
        if num is None or num.int_value is None or any(k in used for k in range(num.i, num.j)):
            continue
        day, j = num.int_value, num.j

        # "20/12", "3/2" (day/month, as written in India) and "2027-01-05", after a next/checkup word.
        if has_cue:
            hit = _numeric_date(tokens, i, num, today)
            if hit:
                return hit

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


def add_months(d: date, n: int) -> date:
    m = d.month - 1 + n
    y, m = d.year + m // 12, m % 12 + 1
    return date(y, m, min(d.day, calendar.monthrange(y, m)[1]))


def _duration(tokens: list[Token], today: date, used: set[int], cue) -> DateHit | None:
    """'in two weeks', 'after 10 days', 'दस दिन बाद', 'పది రోజుల తర్వాత', 'next visit 3 days'."""
    units = phrases("terms", "unit_day", "unit_week", "month")
    before, after = phrases("terms", "dur_before"), phrases("terms", "dur_after")
    for i in range(len(tokens)):
        if i in used:
            continue
        num = parse_number(tokens, i)
        if num is None or num.int_value is None or num.ordinal or num.j >= len(tokens):
            continue
        u = units.match_at(tokens, num.j)
        if not u or any(k in used for k in range(i, u.j)):
            continue
        n = num.int_value
        pre = before.match_at(tokens, i - 1) if i > 0 else None
        post = after.match_at(tokens, u.j) if u.j < len(tokens) else None
        # "8 నెలలు, తర్వాత చెకప్": here తర్వాత means "next", not "after 8 months".
        if post and post.j < len(tokens) and (cue.match_at(tokens, post.j) or parse_number(tokens, post.j)):
            post = None
        near_cue = any(cue.match_at(tokens, k) for k in range(max(0, i - 3), i))
        if u.concept == "month":  # a bare "8 months" is her pregnancy month, not a date
            if not (pre or post) or not 1 <= n <= 12:
                continue
            value = add_months(today, n)
        else:
            if not (pre or post or near_cue) or not 1 <= n <= 90:
                continue
            value = today + timedelta(days=n * UNIT_DAYS[u.concept])
        start = pre.i if pre else i
        end = post.j if post else u.j
        return DateHit(value, start, end, 0.85)
    return None


def _numeric_date(tokens: list[Token], i: int, num, today: date) -> DateHit | None:
    k = num.j
    if num.int_value >= 2000 and k + 1 < len(tokens) and tokens[k].is_digit and tokens[k + 1].is_digit:
        try:  # 2027-01-05
            return DateHit(date(num.int_value, int(tokens[k].norm), int(tokens[k + 1].norm)), i, k + 2, 0.9)
        except ValueError:
            return DateHit(None, i, k + 2, 0.5, "date_invalid")
    if k + 1 < len(tokens) and tokens[k].norm == "/" and tokens[k + 1].is_digit:
        day, month = num.int_value, int(float(tokens[k + 1].norm))
        if not (1 <= day <= 31 and 1 <= month <= 12):
            return None
        try:
            d = date(today.year, month, day)
        except ValueError:
            return DateHit(None, i, k + 2, 0.5, "date_invalid")
        if d <= today:
            d = date(today.year + 1, month, day)
        return DateHit(d, i, k + 2, 0.85)
    return None
