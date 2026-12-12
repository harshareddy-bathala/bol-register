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


def _self_corrected(tokens, end, used):
    """'BP 120/80, sorry, 140/90' / 'no wait 140/90': the reading after the slip wins."""
    fix = phrases("terms", "self_correction")
    for k in range(end, min(end + 2, len(tokens))):
        f = fix.match_at(tokens, k)
        if f:
            r = _bp_numbers(tokens, _skip_gap(tokens, f.j), used, require_sep=False)
            if r and r[1] is not None:
                return r
    return None


def find_bp(text, tokens, used, expect=False):
    bp = phrases("terms", "bp")
    for m in bp.find_all(tokens, skip=used):
        r = _bp_numbers(tokens, _skip_gap(tokens, m.j), used)
        if r:
            r = _self_corrected(tokens, r[2], used) or r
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


def _weight(text, tokens, used, expect):
    """'weight 52 kg', '52 kilo', and grams ('baby weight 2800 grams' -> 2.8 kg)."""
    w, span = _number_after(text, tokens, used, "weight", unit="kg")
    if w is not None and span.stop < len(tokens) and phrases("terms", "grams").match_at(tokens, span.stop):
        g = phrases("terms", "grams").match_at(tokens, span.stop)
        return Field(round(w.value / 1000, 3), span_text(text, tokens, span.start, g.j), w.confidence), range(span.start, g.j)
    if w is None:
        w, span = _number_before(text, tokens, used, "grams", False, decimal=False)
        if w is not None and w.value >= 300:  # "2800 grams"; "5 g" is not a weight
            return Field(round(w.value / 1000, 3), w.source_text, w.confidence), span
        w, span = _number_before(text, tokens, used, "kg", expect, decimal=True)
    return w, span


# Words before a sign that deny it ("no", "denies", "doesn't have any", "neither ... nor").
_NEG_BEFORE = {"no", "not", "without", "koi", "never", "denies", "denied", "deny", "doesn", "didn", "don", "isn",
               "wasn", "hasn", "neither", "nor", "nil", "none", "absent", "negative"}
# A list after a denied sign shares the denial ("no bleeding or swelling").
_LIST = {"or", "nor", "ya", "या", "లేదా", "அல்லது", "ಅಥವಾ", "അല്ലെങ്കിൽ"}
# A new thought starts: a denial before it does not reach past it.
_STOP = {"and", "but", "however", "also", "aur", "और", "par", "lekin", "लेकिन", "पर", "మరియు", "కానీ", "ఇంకా",
         "ஆனால்", "மற்றும்", "ಆದರೆ", "ಮತ್ತು", "പക്ഷേ", "ഒപ്പം"}
BACK = 4  # tokens to look back for a denial


def find_danger_signs(text, tokens, used) -> Field | None:
    return scan_danger_signs(text, tokens, used)[0]


def scan_danger_signs(text, tokens, used) -> tuple[Field | None, list[str]]:
    """Danger signs said as present. A sign is left out when it is denied
    ("no bleeding", "వాపు లేదు", "doesn't have any bleeding", "neither X nor Y"),
    when it is history ("fits in last pregnancy"), or (headache only) mild.
    A denial only covers its own clause: "swelling and no bleeding" keeps the swelling."""
    from .medicines import _breaks  # clause breaks: punctuation between tokens

    found = phrases("danger_signs").find_all(tokens, skip=used)
    neg = phrases("terms", "danger_negator")
    remove = phrases("terms", "remove")
    gone: list[str] = []  # signs she denied or asked to remove (a correction takes them off the card)
    hist, mild = phrases("terms", "history"), phrases("terms", "mild")
    breaks = _breaks(text, tokens)
    starts = {m.i for m in found}
    denied: dict[int, bool] = {}
    codes, spans = [], []
    for m in found:
        if m.concept == "not_a_sign":  # "blood test", "दौरा किया" (a visit)
            continue
        # Look back within the clause for a denial, or a denied sign this one is listed with.
        before, k = False, m.i - 1
        while k >= 0 and m.i - k <= BACK and (k + 1) not in breaks:
            prev = next((x for x in found if x.i <= k < x.j), None)
            if prev is not None:
                between = [tokens[q].norm for q in range(prev.j, m.i)]
                before = denied.get(prev.i, False) and bool(between) and all(w in _LIST for w in between)
                break
            if tokens[k].norm in _STOP:
                break
            if tokens[k].norm in _NEG_BEFORE:
                before = True
                break
            k -= 1
        # Look just after: "వాపు లేదు", "सूजन नहीं" — but a "no" that starts the next sign is that sign's.
        after = False
        for k in range(m.j, min(m.j + 2, len(tokens))):
            if k in breaks or k in starts:
                break
            n = neg.match_at(tokens, k)
            if n:
                after = not (n.j in starts or n.j + 1 in starts)
                break
        clause = [k for k in range(max(0, m.i - BACK), min(len(tokens), m.j + 5))
                  if not any(b in breaks for b in range(min(k, m.i) + 1, max(k, m.j - 1) + 1))]
        past = any(hist.match_at(tokens, k) for k in clause if k < m.i or k >= m.j)
        soft = m.concept == "severe_headache" and any(mild.match_at(tokens, k) for k in range(max(0, m.i - 2), m.i))
        denied[m.i] = before or after
        removed = any(remove.match_at(tokens, k) for k in range(max(0, m.i - 2), min(len(tokens), m.j + 2)) if k < m.i or k >= m.j)
        if before or after or removed:
            if m.concept not in gone:
                gone.append(m.concept)
            continue
        if past or soft:
            continue
        if m.concept not in codes:
            codes.append(m.concept)
        spans.append(span_text(text, tokens, m.i, m.j))
    gone = [c for c in gone if c not in codes]
    if not codes:
        return None, gone
    return Field(codes, " … ".join(spans), 0.85), gone


def _ages(tokens, used) -> set[int]:
    """Token spans of '<number> <month|year> old' / '9 నెలల పాప' (a child's age)."""
    age = phrases("terms", "age_unit")
    unit = phrases("terms", "month")
    out: set[int] = set()
    for i in range(len(tokens)):
        n = parse_number(tokens, i)
        if not _free(n, used) or n.j >= len(tokens):
            continue
        a = age.match_at(tokens, n.j)
        u = unit.match_at(tokens, n.j)
        after_unit = age.match_at(tokens, u.j) if u and u.j < len(tokens) else None
        if after_unit:
            out.update(range(i, after_unit.j))
        elif a:
            out.update(range(i, a.j))
    return out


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
    # The date goes before the month: "after 1 month" is a date, not month 1.
    d = find_date(tokens, today, used, expect=expect == "next_visit_date")
    if d:
        value = d.value.isoformat() if d.value else None
        fields["next_visit_date"] = Field(value, span_text(text, tokens, d.i, d.j), d.confidence)
        used.update(range(d.i, d.j))
        if d.issue:
            issues.append(issue(d.issue, "next_visit_date"))
    used.update(_ages(tokens, used))  # "9 months old" is an age, never a pregnancy month
    take("pregnancy_month", *_number_before(text, tokens, used, "month", expect == "pregnancy_month"))
    w, span = _weight(text, tokens, used, expect == "weight_kg")
    take("weight_kg", w, span)
    take("hb", *_number_after(text, tokens, used, "hb"))
    meds = find_medicines(text, tokens, used)
    if meds:
        fields["medicines"] = meds
    signs, gone_signs = scan_danger_signs(text, tokens, used)
    if signs:
        fields["danger_signs"] = signs
    else:
        # "no danger signs" / "she's fine" / "అంతా బాగుంది": an explicit, spoken all-clear.
        clear = phrases("terms", "all_clear").find_all(tokens, skip=used)
        if clear:
            fields["danger_signs"] = Field([], span_text(text, tokens, clear[0].i, clear[0].j), 0.85)

    issues += validate(fields)
    if "bp" not in fields and phrases("terms", "bp").find_all(tokens, skip=used):
        # "BP ..." with no numbers we can read: re-ask the BP rather than drop it silently.
        issues.append(issue("bp_incomplete", "bp"))
    flags = {
        "pregnancy": bool(phrases("terms", "pregnancy").find_all(tokens)) or "pregnancy_month" in fields,
        "newborn": bool(phrases("terms", "newborn").find_all(tokens)),
        "gone_signs": gone_signs,  # denied / removed: a correction takes these off the card
        "gone_meds": removed_medicines(tokens),
    }
    return fields, issues, used, flags


def removed_medicines(tokens) -> list[str]:
    """Medicines she asked to take off the card: "remove iron", "ఐరన్ తీసేయండి"."""
    remove = phrases("terms", "remove")
    out = []
    for m in phrases("medicines").find_all(tokens):
        near = [k for k in range(max(0, m.i - 2), min(len(tokens), m.j + 2)) if k < m.i or k >= m.j]
        if any(remove.match_at(tokens, k) for k in near) and m.concept not in out:
            out.append(m.concept)
    return out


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
