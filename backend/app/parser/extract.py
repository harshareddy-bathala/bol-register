"""Visit field extraction (CLAUDE.md 7.2 and 7.5).

Order matters: fields with a keyword (BP, month, date, weight, Hb) claim
their numbers first, so a medicine quantity never steals the BP.
A field with no source words stays absent. Values are never invented.
"""

from __future__ import annotations

from datetime import date

from .dates import find_date
from .fields import Field, issue
from .medicines import find_medicines
from .numbers import Number, parse_number
from .text import Token, phrases, span_text

# Small words allowed between a keyword and its number ("BP is 130", "బరువు ఉంది 60").
_GAP = {"is", "was", "of", "at", "ఉంది", "hai", "है", "था", "थी", "का", "की", "ki", "ka"}


def _skip_gap(tokens: list[Token], k: int) -> int:
    while k < len(tokens) and tokens[k].norm in _GAP:
        k += 1
    return k


def _free(num: Number | None, used: set[int]) -> bool:
    return num is not None and not any(k in used for k in range(num.i, num.j))


# ---- BP -------------------------------------------------------------------

def _bp_numbers(tokens, k, used, require_sep=False):
    sep, month = phrases("terms", "bp_separator"), phrases("terms", "month", "kg")
    a = parse_number(tokens, k)
    if not _free(a, used) or a.ordinal or a.int_value is None:
        return None
    sys_, j = a.int_value, a.j
    if sys_ < 10:  # "one thirty" = 130
        b = parse_number(tokens, j)
        if _free(b, used) and b.int_value and 10 <= b.int_value <= 99 and not b.ordinal:
            sys_, j = sys_ * 100 + b.int_value, b.j
    s = sep.match_at(tokens, j) if j < len(tokens) else None
    if s is None and require_sep:
        return None
    c = parse_number(tokens, s.j if s else j)
    if _free(c, used) and c.int_value is not None and not c.ordinal:
        follows_unit = c.j < len(tokens) and month.match_at(tokens, c.j)
        if s or (30 <= c.int_value <= 150 and not follows_unit):
            return sys_, c.int_value, c.j
    return (sys_, None, j) if not s else None


def find_bp(text, tokens, used, expect=False):
    bp = phrases("terms", "bp")
    for m in bp.find_all(tokens, skip=used):
        r = _bp_numbers(tokens, _skip_gap(tokens, m.j), used)
        if r:
            sys_, dia, end = r
            return Field({"sys": sys_, "dia": dia}, span_text(text, tokens, m.i, end), 0.95), range(m.i, end)
    # No BP word: "130/90", "130 by 90" anywhere, or any numbers when we asked for BP.
    for i in range(len(tokens)):
        r = _bp_numbers(tokens, i, used, require_sep=not expect)
        if r and 60 <= r[0] <= 250:
            sys_, dia, end = r
            return Field({"sys": sys_, "dia": dia}, span_text(text, tokens, i, end), 0.7), range(i, end)
    return None, range(0)


def bp_issues(value: dict, partial_ok: bool) -> list[dict]:
    sys_, dia = value.get("sys"), value.get("dia")
    if sys_ is not None and not 60 <= sys_ <= 250 or dia is not None and not 30 <= dia <= 150:
        return [issue("bp_out_of_range", "bp")]
    if sys_ is not None and dia is not None and sys_ <= dia:
        return [issue("bp_order", "bp")]
    if dia is None and not partial_ok:
        return [issue("bp_incomplete", "bp")]
    return []


# ---- Keyword + number fields ----------------------------------------------

def _number_before(text, tokens, used, concept, expect, decimal=False):
    """'<number> <word>' e.g. 'ఎనిమిది నెలలు', '8వ నెల', '60 kg'."""
    words = phrases("terms", concept)
    for i in range(len(tokens)):
        n = parse_number(tokens, i, allow_decimal=decimal)
        if not _free(n, used) or n.j >= len(tokens):
            continue
        m = words.match_at(tokens, n.j)
        if m and not any(k in used for k in range(m.i, m.j)):
            return Field(n.value, span_text(text, tokens, i, m.j), 0.95), range(i, m.j)
    if expect:
        for i in range(len(tokens)):
            n = parse_number(tokens, i, allow_decimal=decimal)
            if _free(n, used):
                return Field(n.value, span_text(text, tokens, i, n.j), 0.7), range(i, n.j)
    return None, range(0)


def _number_after(text, tokens, used, concept, decimal=True, unit=None):
    """'<word> <number> [unit]' e.g. 'బరువు 60 కిలోలు', 'Hb 10.5'."""
    for m in phrases("terms", concept).find_all(tokens, skip=used):
        n = parse_number(tokens, _skip_gap(tokens, m.j), allow_decimal=decimal)
        if _free(n, used):
            end = n.j
            u = phrases("terms", unit).match_at(tokens, end) if unit and end < len(tokens) else None
            end = u.j if u else end
            return Field(n.value, span_text(text, tokens, m.i, end), 0.9), range(m.i, end)
    return None, range(0)


def find_danger_signs(text, tokens, used) -> Field | None:
    signs = phrases("danger_signs")
    neg = phrases("terms", "danger_negator")
    codes, spans = [], []
    for m in signs.find_all(tokens, skip=used):
        after = any(neg.match_at(tokens, k) for k in range(m.j, min(m.j + 2, len(tokens))))
        before = m.i > 0 and tokens[m.i - 1].norm in ("no", "not", "without", "koi")
        if after or before:
            continue  # "వాపు లేదు" / "no bleeding": a negated sign is not recorded
        if m.concept not in codes:
            codes.append(m.concept)
        spans.append(span_text(text, tokens, m.i, m.j))
    if not codes:
        return None
    return Field(codes, " … ".join(spans), 0.85)


# ---- Everything -------------------------------------------------------------

def extract(text: str, tokens: list[Token], today: date, used: set[int], expect: str | None = None):
    """Return (fields, issues, used, flags). `expect` names a field we just asked for."""
    used = set(used)
    fields: dict[str, Field] = {}
    issues: list[dict] = []

    def take(name, found, span):
        if found is not None:
            fields[name] = found
            used.update(span)

    take("bp", *find_bp(text, tokens, used, expect == "bp"))
    take("pregnancy_month", *_number_before(text, tokens, used, "month", expect == "pregnancy_month"))
    d = find_date(tokens, today, used, expect=expect == "next_visit_date")
    if d:
        value = d.value.isoformat() if d.value else None
        fields["next_visit_date"] = Field(value, span_text(text, tokens, d.i, d.j), d.confidence)
        used.update(range(d.i, d.j))
        if d.issue:
            issues.append(issue(d.issue, "next_visit_date"))
    w, span = _number_after(text, tokens, used, "weight", unit="kg")
    if w is None:
        w, span = _number_before(text, tokens, used, "kg", expect == "weight_kg", decimal=True)
    take("weight_kg", w, span)
    take("hb", *_number_after(text, tokens, used, "hb"))
    meds = find_medicines(text, tokens, used)
    if meds:
        fields["medicines"] = meds
    signs = find_danger_signs(text, tokens, used)
    if signs:
        fields["danger_signs"] = signs

    issues += validate(fields)
    if "bp" not in fields and phrases("terms", "bp").find_all(tokens, skip=used):
        # "BP ..." with no numbers we can read: re-ask the BP rather than drop it silently.
        issues.append(issue("bp_incomplete", "bp"))
    flags = {
        "pregnancy": bool(phrases("terms", "pregnancy").find_all(tokens)) or "pregnancy_month" in fields,
        "newborn": bool(phrases("terms", "newborn").find_all(tokens)),
    }
    return fields, issues, used, flags


def validate(fields: dict[str, Field], partial_bp_ok: bool = False) -> list[dict]:
    out = []
    if "bp" in fields:
        out += bp_issues(fields["bp"].value, partial_bp_ok)
    m = fields.get("pregnancy_month")
    if m and not (float(m.value).is_integer() and 1 <= m.value <= 10):
        out.append(issue("month_out_of_range", "pregnancy_month"))
    w = fields.get("weight_kg")
    if w and not 0.5 <= w.value <= 150:
        out.append(issue("weight_out_of_range", "weight_kg"))
    h = fields.get("hb")
    if h and not 3 <= h.value <= 20:
        out.append(issue("hb_out_of_range", "hb"))
    return out
