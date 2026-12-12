"""Medicines and whether they were given (CLAUDE.md 7.2).

iron / IFA / ఐరన్ / ఎర్ర మాత్రలు / आयरन की गोली -> IFA, calcium -> Calcium,
TT / Td -> Td. A number next to the medicine is its quantity.

Negation: Telugu and Hindi put the verb after the medicine
("ఐరన్ ఇవ్వలేదు", "आयरन नहीं दी"), English may put it before
("refused iron"). Medicines listed together share the verb that follows
them ("iron and calcium not given").
"""

from __future__ import annotations

import re

from .fields import Field
from .numbers import parse_number
from .text import Token, phrases, span_text

_BREAK = re.compile(r"[,.;!?।\n]")
_JOINERS = {"and", "మరియు", "और", "aur", "ఇంకా"}
# "no iron given", "did not give iron": a denial word right before the verb or the medicine.
_DENY = {"no", "not", "never", "didn", "nahi", "nahin", "नहीं", "नही"}
FORWARD_WINDOW = 5
BACKWARD_WINDOW = 3


def _breaks(text: str, tokens: list[Token]) -> set[int]:
    """Indices of tokens that start a new clause (punctuation before them)."""
    return {k for k in range(1, len(tokens)) if _BREAK.search(text[tokens[k - 1].end : tokens[k].start])}


def _quantity(tokens: list[Token], i: int, j: int, used: set[int]) -> tuple[int | None, int, int]:
    """Number right before or right after the medicine words; returns (qty, new_i, new_j)."""
    tablet = phrases("terms", "tablet")
    for start in (i - 2, i - 1):
        n = parse_number(tokens, start) if start >= 0 and start not in used else None
        if n and n.j == i and n.int_value and 1 <= n.int_value <= 200 and not n.ordinal:
            return n.int_value, start, j
    n = parse_number(tokens, j) if j not in used else None
    if n and n.int_value and 1 <= n.int_value <= 200 and not n.ordinal:
        end = n.j
        t = tablet.match_at(tokens, end)
        return n.int_value, i, t.j if t else end
    return None, i, j


def find_medicines(text: str, tokens: list[Token], used: set[int]) -> Field | None:
    meds = phrases("medicines")
    tablet = phrases("terms", "tablet")
    verbs = phrases("terms", "given", "negation")
    breaks = _breaks(text, tokens)

    mentions = []  # [name, i, j, quantity]
    for m in meds.find_all(tokens, skip=used):
        j = m.j
        t = tablet.match_at(tokens, j)
        if t:
            j = t.j
        qty, i, j = _quantity(tokens, m.i, j, used)
        mentions.append([m.concept, i, j, qty])
    if not mentions:
        return None

    # Group medicines listed together: only joiners/tablet words between, no clause break.
    groups: list[list[list]] = []
    for men in mentions:
        if groups:
            prev = groups[-1][-1]
            between = range(prev[2], men[1])
            filler_only = all(tokens[k].norm in _JOINERS or tablet.match_at(tokens, k) for k in between)
            if filler_only and not any(k in breaks for k in range(prev[2], men[1] + 1)):
                groups[-1].append(men)
                continue
        groups.append([men])

    items, lo, hi, all_verbs = [], len(tokens), 0, True
    for gi, group in enumerate(groups):
        g_start, g_end = group[0][1], group[-1][2]
        limit = groups[gi + 1][0][1] if gi + 1 < len(groups) else len(tokens)
        verdict, v_end, v_start = None, g_end, g_start
        # Look forward for the verb, not across a clause break or the next medicine.
        for k in range(g_end, min(limit, g_end + FORWARD_WINDOW)):
            if k in breaks:
                break
            v = verbs.match_at(tokens, k)
            if v:
                verdict, v_end = v.concept, v.j
                break
        # Otherwise look back ("refused iron", "gave iron").
        # Not across a clause start: in "no, 30 calcium also" the "no" is the correction.
        if verdict is None and g_start not in breaks:
            for k in range(g_start - 1, max(-1, g_start - 1 - BACKWARD_WINDOW), -1):
                if k + 1 in breaks:
                    break
                v = verbs.match_at(tokens, k)
                if v and v.j <= g_start:
                    verdict, v_start = v.concept, k
                    # "did not give iron": a denial just before "give".
                    if v.concept == "given" and any(tokens[q].norm in _DENY for q in range(max(0, k - 2), k)):
                        verdict, v_start = "negation", max(0, k - 2)
                    break
        # "no iron given": a denial right before the medicines turns the verb around.
        if verdict == "given" and g_start - 1 >= 0 and g_start not in breaks and tokens[g_start - 1].norm in _DENY:
            verdict, v_start = "negation", g_start - 1
        given = verdict != "negation"
        all_verbs = all_verbs and verdict is not None
        for name, _, _, qty in group:
            items.append({"name": name, "quantity": qty, "given": given})
        lo, hi = min(lo, v_start, g_start), max(hi, v_end, g_end)

    # One entry per medicine; a later mention wins (it is usually the correction).
    merged: dict[str, dict] = {}
    for item in items:
        merged[item["name"]] = item
    conf = 0.9 if all_verbs else 0.75  # lower when "given" was assumed, not heard
    return Field(list(merged.values()), span_text(text, tokens, lo, hi), conf)
