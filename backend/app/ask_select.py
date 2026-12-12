"""Exact people-selection for free questions (12 Dec, after live checks showed the LLM miscounting).

The LLM turns her question into filters (providers/ask_llm.plan); this module applies them to the
database, so who is in the answer is decided by code, never by the model. The model then only phrases
the answer from the people found here (ask_llm.phrase).
"""

from __future__ import annotations

from datetime import date

from .timeutil import today as ist_today

from sqlmodel import Session, select

from . import readback as rb
from .ask_rules import _month_now
from .models import Beneficiary, DueItem, Visit

MEDS = ("IFA", "Calcium", "Td")
SIGNS = ("bleeding", "swelling", "severe_headache", "blurred_vision", "fits", "reduced_fetal_movement")
GROUPS = ("pregnant", "mother", "child", "other")
EMPTY = {"village": "", "group": "", "high_risk": "", "person_ids": [], "pregnancy_month": 0, "got_all": [],
         "got_none": [], "refused": [], "signs": [], "visit_from": "", "visit_to": "", "visited_in_range": False,
         "overdue": False, "due_from": "", "due_to": "", "no_signs": [], "bp_sys_min": 0, "bp_dia_min": 0,
         "month_min": 0, "unknown_name": ""}


def clean(plan: dict, villages: set[str], known_ids: set[int], today: date | None = None) -> dict:
    """Keep only well-formed filters; anything odd is dropped, never guessed."""
    out = dict(EMPTY)
    now = today or ist_today()

    def day(v):
        try:
            d = date.fromisoformat(v) if isinstance(v, str) and v else None
        except ValueError:
            return ""
        # The model sometimes fills an unused date with a placeholder (0001-01-01): not a real filter.
        return d.isoformat() if d and abs((d - now).days) <= 3 * 366 else ""

    v = plan.get("village")
    out["village"] = next((x for x in villages if isinstance(v, str) and x.lower() == v.strip().lower()), "")
    out["group"] = plan.get("group") if plan.get("group") in GROUPS else ""
    out["high_risk"] = plan.get("high_risk") if plan.get("high_risk") in ("yes", "no") else ""
    out["person_ids"] = [i for i in plan.get("person_ids") or [] if isinstance(i, int) and i in known_ids]
    m = plan.get("pregnancy_month")
    out["pregnancy_month"] = m if isinstance(m, int) and 1 <= m <= 10 else 0
    for k, allowed in (("got_all", MEDS), ("got_none", MEDS), ("refused", MEDS), ("signs", SIGNS)):
        out[k] = sorted({x for x in plan.get(k) or [] if x in allowed})
    for k in ("visit_from", "visit_to", "due_from", "due_to"):
        out[k] = day(plan.get(k))
    out["no_signs"] = sorted({x for x in plan.get("no_signs") or [] if x in SIGNS})
    for k, lo, hi in (("bp_sys_min", 60, 250), ("bp_dia_min", 30, 150), ("month_min", 1, 10)):
        x = plan.get(k)
        out[k] = x if isinstance(x, int) and lo <= x <= hi else 0
    u = plan.get("unknown_name")
    out["unknown_name"] = u.strip()[:40] if isinstance(u, str) else ""
    out["visited_in_range"] = plan.get("visited_in_range") is True
    out["overdue"] = plan.get("overdue") is True
    return out


def is_filtered(plan: dict) -> bool:
    """True when the plan chooses people. A date range alone ("how many visits this month?") does not."""
    return any(plan[k] for k in EMPTY if k not in ("visit_from", "visit_to", "unknown_name"))


def run(session: Session, plan: dict, today: date) -> list[Beneficiary]:
    """Everyone who matches every filter, high risk first, then by name."""
    vf = date.fromisoformat(plan["visit_from"]) if plan["visit_from"] else date.min
    vt = date.fromisoformat(plan["visit_to"]) if plan["visit_to"] else date.max
    df = date.fromisoformat(plan["due_from"]) if plan["due_from"] else None
    dt = date.fromisoformat(plan["due_to"]) if plan["due_to"] else df
    visits: dict[int, list[Visit]] = {}
    for v in session.exec(select(Visit)).all():
        if vf <= v.visit_date <= vt:
            visits.setdefault(v.beneficiary_id, []).append(v)
    due: dict[int, list[DueItem]] = {}
    for d in session.exec(select(DueItem).where(DueItem.done == False)).all():  # noqa: E712
        due.setdefault(d.beneficiary_id, []).append(d)

    latest_bp: dict[int, tuple[int, int]] = {}  # her last recorded BP, whatever range was asked
    for v in sorted(session.exec(select(Visit)).all(), key=lambda v: v.visit_date):
        if v.bp_sys and v.bp_dia:
            latest_bp[v.beneficiary_id] = (v.bp_sys, v.bp_dia)

    def given(vs, code, ok=True):
        return any(m.get("name") == code and bool(m.get("given", True)) == ok for v in vs for m in v.medicines or [])

    out = []
    for b in session.exec(select(Beneficiary)).all():
        vs = visits.get(b.id, [])
        if plan["person_ids"] and b.id not in plan["person_ids"]:
            continue
        if plan["village"] and b.village != plan["village"]:
            continue
        if plan["group"] and b.category != plan["group"]:
            continue
        if plan["high_risk"] and b.high_risk != (plan["high_risk"] == "yes"):
            continue
        if plan["pregnancy_month"] and (b.category != "pregnant" or _month_now(session, b, today) != plan["pregnancy_month"]):
            continue
        if not all(given(vs, c) for c in plan["got_all"]):
            continue
        if any(given(vs, c) for c in plan["got_none"]):
            continue
        if plan["refused"] and not any(given(vs, c, ok=False) for c in plan["refused"]):
            continue
        if plan["signs"] and not any(s in (v.danger_signs or []) for v in vs for s in plan["signs"]):
            continue
        if plan["no_signs"] and any(s in (v.danger_signs or []) for v in vs for s in plan["no_signs"]):
            continue
        if plan["month_min"] and (b.category != "pregnant" or (_month_now(session, b, today) or 0) < plan["month_min"]):
            continue
        if plan["bp_sys_min"] or plan["bp_dia_min"]:  # "BP above 140/90": either number at or over it
            bp = latest_bp.get(b.id)
            if not bp or not ((plan["bp_sys_min"] and bp[0] >= plan["bp_sys_min"])
                              or (plan["bp_dia_min"] and bp[1] >= plan["bp_dia_min"])):
                continue
        if plan["visited_in_range"] and not vs:
            continue
        open_due = due.get(b.id, [])
        if plan["overdue"] and not any(d.due_date < today for d in open_due):
            continue
        if df and not any(df <= d.due_date <= dt for d in open_due):
            continue
        out.append(b)
    return sorted(out, key=lambda b: (not b.high_risk, b.name_latin))


def evidence(session: Session, people: list[Beneficiary], plan: dict, today: date, lang: str) -> list[dict]:
    """What the model may say about each person found: her visits in the asked range, open due visits."""
    vf = date.fromisoformat(plan["visit_from"]) if plan["visit_from"] else date.min
    vt = date.fromisoformat(plan["visit_to"]) if plan["visit_to"] else date.max
    rows = []
    everyone = session.exec(select(Beneficiary)).all()
    for b in people[:40]:
        shown = rb.person_display(b.name_native, b.name_latin, b.relation_type, b.relation_name_native,
                                  b.relation_name, lang)
        vs = session.exec(select(Visit).where(Visit.beneficiary_id == b.id).order_by(Visit.visit_date.desc())).all()
        due = session.exec(select(DueItem).where(DueItem.beneficiary_id == b.id, DueItem.done == False)  # noqa: E712
                           .order_by(DueItem.due_date)).all()
        inr = [v for v in vs if vf <= v.visit_date <= vt]
        twin = sum(x.name_latin == b.name_latin for x in everyone) > 1
        label = shown["name_display"] + (f" ({shown['relation_display']})" if twin and shown["relation_display"] else "")
        rows.append({
            "id": b.id, "label": label, "village": b.village,
            "group": b.category, "high_risk": b.high_risk, "risk_reasons": b.risk_reasons,
            "pregnancy_month_now": _month_now(session, b, today) if b.category == "pregnant" else None,
            # Summed up by code across ALL the visits below, so the model never reads only the latest one.
            "in_short": summary(inr),
            "visits": [{"date": v.visit_date.isoformat(),
                        "bp": f"{v.bp_sys}/{v.bp_dia}" if v.bp_sys and v.bp_dia else None,
                        "weight_kg": v.weight_kg,
                        "medicines": [f"{m['name']} {'given' if m.get('given', True) else 'NOT given'}"
                                      for m in v.medicines or []],
                        "danger_signs": v.danger_signs or []}
                       for v in inr][:6],
            "open_due": [{"date": d.due_date.isoformat(), "kind": d.kind,
                          "days_overdue": max(0, (today - d.due_date).days)} for d in due],
        })
    return rows


NAMES = {"IFA": "iron tablets (IFA)", "Calcium": "calcium tablets", "Td": "Td injection"}


def summary(visits: list[Visit]) -> str:
    """One plain sentence over all these visits: what she was given, not given, and danger signs."""
    got = sorted({m["name"] for v in visits for m in v.medicines or [] if m.get("given", True)})
    not_got = sorted({m["name"] for v in visits for m in v.medicines or [] if not m.get("given", True)})
    signs = sorted({s.replace("_", " ") for v in visits for s in v.danger_signs or []})
    return " ".join([
        "Given: " + (", ".join(NAMES.get(c, c) for c in got) or "nothing") + ".",
        *(["Not given: " + ", ".join(NAMES.get(c, c) for c in not_got) + "."] if not_got else []),
        "Danger signs: " + (", ".join(signs) or "none") + ".",
    ])


def describe(plan: dict) -> str:
    """The search in plain English, so the model phrases the answer to what was actually searched."""
    meds = lambda codes: " and ".join(NAMES[c] for c in codes)  # noqa: E731
    parts = []
    who = {"pregnant": "pregnant women", "mother": "mothers who have delivered", "child": "children",
           "other": "other people"}.get(plan["group"], "people")
    if plan["village"]:
        parts.append(f"in {plan['village']}")
    if plan["high_risk"]:
        parts.append("who are high risk" if plan["high_risk"] == "yes" else "who are not high risk")
    if plan["person_ids"]:
        parts.append("the person or people she named")
    if plan["pregnancy_month"]:
        parts.append(f"now in month {plan['pregnancy_month']} of pregnancy")
    if plan["got_all"]:
        parts.append(f"who were given {meds(plan['got_all'])}")
    if plan["got_none"]:
        parts.append(f"who did not get {meds(plan['got_none'])}")
    if plan["refused"]:
        parts.append(f"who refused or were not given {' or '.join(NAMES[c] for c in plan['refused'])}")
    if plan["signs"]:
        parts.append("with the danger sign " + " or ".join(s.replace("_", " ") for s in plan["signs"]))
    if plan["no_signs"]:
        parts.append("without " + " or ".join(s.replace("_", " ") for s in plan["no_signs"]))
    if plan["month_min"]:
        parts.append(f"in month {plan['month_min']} of pregnancy or later")
    if plan["bp_sys_min"] or plan["bp_dia_min"]:
        parts.append(f"whose last BP is {plan['bp_sys_min'] or '-'}/{plan['bp_dia_min'] or '-'} or higher")
    if plan["visited_in_range"]:
        parts.append("who had a visit")
    if plan["visit_from"] or plan["visit_to"]:
        parts.append(f"in visits from {plan['visit_from'] or 'the start'} to {plan['visit_to'] or 'today'}")
    if plan["overdue"]:
        parts.append("whose due visit is overdue")
    if plan["due_from"]:
        to = plan["due_to"] or plan["due_from"]
        parts.append(f"with a house visit due on {to}" if to == plan["due_from"] else
                     f"with a house visit due from {plan['due_from']} to {to}")
    if not parts:
        return who if plan["group"] else "everyone"
    return who + " " + ", ".join(parts)
