"""No-key answers to the common register questions beyond today/tomorrow.

"who is overdue?", "who did I visit today?", "who is due on Monday / day after
tomorrow / this week?", "how many pregnant women?", "who is in month 8?".
Each answer is read straight from the database; nothing is guessed. With a key
the LLM answers anything else, from the same register.
"""

from __future__ import annotations

from datetime import date, timedelta

from sqlmodel import Session, select

from . import readback as rb
from .models import Beneficiary, Visit
from .parser.dates import find_date
from .parser.numbers import parse_number
from .parser.text import Token, phrases
from .ask_data import _name
from .routes.today import due_list

MAX_NAMES = 5


def rule_answer(session: Session, tokens: list[Token], today: date, lang: str) -> dict | None:
    """(intent, answer_text, people ids, due items) for a question the rules know, else None."""
    t = rb.T[lang]["ask"]
    has = lambda *c: bool(phrases("terms", *c).find_all(tokens))  # noqa: E731
    counting = bool(phrases("terms", "question").find_all(tokens)) and _counting(tokens)

    if has("overdue"):
        items = [i for i in due_list(session, today, lang=lang) if i.overdue]
        if not items:
            return _out("overdue", t["none_overdue"])
        return _out("overdue", t["overdue"].format(count=_count(items, lang), names=_names(items, lang)), items=items)

    if has("visited") and not has("tomorrow"):
        rows = session.exec(select(Visit, Beneficiary).join(Beneficiary, Beneficiary.id == Visit.beneficiary_id)
                            .where(Visit.visit_date == today)).all()
        people = list({b.id: b for _, b in rows}.values())
        if not people:
            return _out("visited", t["none_visited"])
        return _out("visited", t["visited"].format(count=_count(people, lang), names=_names(people, lang)),
                    ids=[b.id for b in people])

    if counting:
        for group in ("pregnant", "mother", "child"):
            if has(f"group_{group}"):
                n = len(session.exec(select(Beneficiary).where(Beneficiary.category == group)).all())
                return _out("count", t[f"n_{group}"].format(n=n))
        if has("visits_word"):
            days = [v.visit_date for v in session.exec(select(Visit)).all()]
            n = sum(d.year == today.year and d.month == today.month for d in days)
            return _out("count", t["n_visits"].format(n=n, today=sum(d == today for d in days)))

    month = _month_asked(tokens) if has("month") and has("pregnancy", "question") else None
    if month:
        people = [b for b in session.exec(select(Beneficiary).where(Beneficiary.category == "pregnant")).all()
                  if _month_now(session, b, today) == month]
        if not people:
            return _out("month", t["none_in_month"].format(m=month))
        return _out("month", t["in_month"].format(m=month, n=len(people), names=_names(people, lang)),
                    ids=[b.id for b in people])

    if has("this_week"):
        items = [i for i in due_list(session, today + timedelta(days=6), lang=lang) if i.due_date >= today]
        return _day_answer(items, t["this_week"], lang)

    hit = find_date(tokens, today, set(), expect=True)
    if hit and hit.value:
        day = hit.value if isinstance(hit.value, date) else date.fromisoformat(hit.value)
        if day > today + timedelta(days=1):  # today / tomorrow are the classic due list
            items = due_list(session, day, exact=True, lang=lang)
            return _day_answer(items, rb.format_date(day.isoformat(), lang), lang, day)
    return None


def _day_answer(items, label: str, lang: str, day: date | None = None) -> dict:
    t = rb.T[lang]["ask"]
    items.sort(key=lambda i: (not i.high_risk, i.due_date, i.name_latin))
    if not items:
        return _out("due_on", t["none_on_day"].format(label=label), date=day)
    text = t["on_day"].format(label=label, count=_count(items, lang), names=_names(items, lang, risk=True))
    text = text[:1].upper() + text[1:]  # "This week, 9 houses: …"
    return _out("due_on", text, items=items, date=day)


def _out(kind: str, text: str, ids=(), items=(), date=None) -> dict:
    ids = list(ids) or list(dict.fromkeys(i.beneficiary_id for i in items))
    return {"kind": kind, "text": text, "ids": ids, "items": list(items), "date": date}


def _count(rows, lang: str) -> str:
    t = rb.T[lang]["ask"]
    return t["count_one"] if len(rows) == 1 else t["count_many"].format(n=len(rows))


def _names(rows, lang: str, risk: bool = True) -> str:
    """Names in her script, high risk marked, at most MAX_NAMES (then "and N more")."""
    t = rb.T[lang]["ask"]
    out = []
    for r in rows[:MAX_NAMES]:
        name = rb.in_script(r.name_native, r.name_latin, lang)
        out.append(name + (f" — {t['risk']}" if risk and r.high_risk else ""))
    if len(rows) > MAX_NAMES:
        out.append(t["more"].format(n=len(rows) - MAX_NAMES))
    return rb.T[lang]["sep"].join(out)


def _counting(tokens: list[Token]) -> bool:
    from .routes.ask import COUNT_WORDS
    from .parser.intents import _has_phrase

    return _has_phrase(tokens, *COUNT_WORDS)


def _month_asked(tokens: list[Token]) -> int | None:
    """"who is in month 8?" / "8th month" / "ఎనిమిదో నెల": the first number 1..10."""
    for i in range(len(tokens)):
        n = parse_number(tokens, i)
        if n and 1 <= n.int_value <= 10:
            return n.int_value
    return None


def _month_now(session: Session, b: Beneficiary, today: date) -> int | None:
    """The month last said, moved on by the months since it was said (7 a month ago -> 8 now)."""
    v = session.exec(select(Visit).where(Visit.beneficiary_id == b.id, Visit.pregnancy_month != None)  # noqa: E711
                     .order_by(Visit.visit_date.desc())).first()
    said, on = (v.pregnancy_month, v.visit_date) if v else (b.pregnancy_month_at_registration, b.registered_on)
    if not said:
        return None
    return min(10, said + round(max(0, (today - (on or today)).days) / 30.4))



QUALIFIERS = ("today", "tomorrow", "day_after", "next_week", "this_week", "date_word", "unit_day", "unit_week",
              "next_month", "history", "group_mother", "group_child", "group_pregnant", "month",
              "pregnancy", "bp", "weight", "hb", "visited", "overdue", *(f"weekday_{i}" for i in range(7)))


def item_answer(session: Session, tokens: list[Token], named, lang: str) -> dict | None:
    """Plain medicine or danger-sign questions, read straight from her visits: "who got calcium?",
    "who had swelling?", "did Padma get iron?". One item, not negated, nothing narrowing it (a time, a village,
    a group, a number): these rules would ignore the extra words, so such questions are not theirs."""
    meds = {m.concept for m in phrases("medicines").find_all(tokens)}
    signs = {m.concept for m in phrases("danger_signs").find_all(tokens)} - {"not_a_sign"}
    if len(meds) + len(signs) != 1 or phrases("terms", "negation").find_all(tokens):
        return None
    if _narrowed(session, tokens):
        return None
    t, r = rb.T[lang]["ask"], rb.T[lang]
    code, is_med = (next(iter(meds)), True) if meds else (next(iter(signs)), False)
    item = (r["meds"] if is_med else r["signs"]).get(code, code)

    def hits(v: Visit) -> list:
        if is_med:
            return [m for m in v.medicines or [] if m.get("name") == code]
        return [code] if code in (v.danger_signs or []) else []

    visits = session.exec(select(Visit).order_by(Visit.visit_date.desc(), Visit.id.desc())).all()
    if named.status in ("matched", "ambiguous"):
        out, ids = [], [p.id for p, _ in named.candidates][:2]
        for pid in ids:
            b = session.get(Beneficiary, pid)
            name = _name(b, lang, with_relation=len(ids) > 1)
            last = next(((v, h) for v in visits if v.beneficiary_id == pid for h in hits(v)), None)
            if not last:
                out.append(t["item_person_none"].format(name=name, item=item))
                continue
            v, h = last
            day = rb.format_date(v.visit_date.isoformat(), lang)
            if is_med:
                state = r["given"] if h.get("given", True) else r["not_given"]
                out.append(t["item_person"].format(name=name, item=item, state=state, date=day))
            else:
                out.append(t["sign_person"].format(name=name, item=item, date=day))
        return {"text": " ".join(out), "ids": ids}

    who = {v.beneficiary_id for v in visits for h in hits(v) if not is_med or h.get("given", True)}
    people = sorted((session.get(Beneficiary, i) for i in who), key=lambda b: (not b.high_risk, b.name_latin))
    if not people:
        return {"text": t["item_none" if is_med else "sign_none"].format(item=item), "ids": []}
    key = "item_people" if is_med else "sign_people"
    return {"text": t[key].format(item=item, n=len(people), names=_names(people, lang)), "ids": [b.id for b in people]}


def _narrowed(session: Session, tokens: list[Token]) -> bool:
    """A time, group, other field, number or village in the question: more than one item asked plainly."""
    if phrases("terms", *QUALIFIERS).find_all(tokens) or any(t.is_digit for t in tokens):
        return True
    if any(parse_number(tokens, i) for i in range(len(tokens))):
        return True
    return names_a_village(session, tokens)


def village_named(session: Session, tokens: list[Token]) -> str:
    """The register's village she named (Latin spelling), or ""."""
    words = {t.norm.lower() for t in tokens}
    for v in sorted({b.village for b in session.exec(select(Beneficiary)).all() if b.village}):
        if v.lower() in words:
            return v
    return ""


def names_a_village(session: Session, tokens: list[Token]) -> bool:
    return bool(village_named(session, tokens))
