"""What the Ask screen answers from: her register, and nothing else.

- register(): a compact copy of the register (people, recent visits, open due
  items, this month's incentive) handed to the LLM as its only source.
- Rule answers for the no-key mode: who is high risk, and one person's last visit.

Privacy: built per request and never logged or stored.
"""

from __future__ import annotations

from datetime import date, timedelta

from sqlmodel import Session, select

from . import readback as rb
from .incentive import claim
from .models import AshaProfile, Beneficiary, DueItem, Visit

MAX_PEOPLE = 80  # a village register; beyond this, high risk and soonest due come first
RECENT_VISITS = 4
MAX_NAMES = 5


def _by_person(session: Session):
    visits: dict[int, list[Visit]] = {}
    for v in session.exec(select(Visit).order_by(Visit.visit_date.desc(), Visit.id.desc())).all():
        visits.setdefault(v.beneficiary_id, []).append(v)
    due: dict[int, list[DueItem]] = {}
    for d in session.exec(select(DueItem).where(DueItem.done == False).order_by(DueItem.due_date)).all():  # noqa: E712
        due.setdefault(d.beneficiary_id, []).append(d)
    return visits, due


def _visit(v: Visit) -> dict:
    row = {
        "date": v.visit_date.isoformat(),
        "type": v.visit_type,
        "pregnancy_month": v.pregnancy_month,
        "bp": f"{v.bp_sys}/{v.bp_dia}" if v.bp_sys and v.bp_dia else None,
        "weight_kg": v.weight_kg,
        "medicines": [f"{m['name']} {'given' if m.get('given', True) else 'NOT given'}" for m in v.medicines]
        or ("none recorded" if v.visit_type in ("anc", "pnc") else None),
        "danger_signs": v.danger_signs or None,
        "next_visit": v.next_visit_date.isoformat() if v.next_visit_date else None,
        "high_risk": v.high_risk or None,
        "confirmed": v.confirmed,
    }
    return {k: val for k, val in row.items() if val is not None}


def _now(b: Beneficiary, vs: list[Visit]) -> dict:
    """Her current values: the latest of each, so an old visit is never read as today's state."""
    month = next((v.pregnancy_month for v in vs if v.pregnancy_month), b.pregnancy_month_at_registration)
    bp = next((v for v in vs if v.bp_sys and v.bp_dia), None)
    now = {
        "pregnancy_month": month if b.category == "pregnant" else None,
        "pregnancy_month_said_on": next((v.visit_date.isoformat() for v in vs if v.pregnancy_month), None)
        if b.category == "pregnant" else None,
        "delivered": True if b.category == "mother" else None,
        "last_bp": f"{bp.bp_sys}/{bp.bp_dia} on {bp.visit_date.isoformat()}" if bp else None,
        "last_visit": vs[0].visit_date.isoformat() if vs else None,
    }
    return {k: v for k, v in now.items() if v is not None}


def register(session: Session, today: date, lang: str) -> dict:
    visits, due = _by_person(session)
    people = session.exec(select(Beneficiary)).all()
    people.sort(key=lambda b: (not b.high_risk, due[b.id][0].due_date if b.id in due else date.max, b.name_latin))
    rows = []
    for b in people[:MAX_PEOPLE]:
        shown = rb.person_display(b.name_native, b.name_latin, b.relation_type, b.relation_name_native, b.relation_name, lang)
        vs = visits.get(b.id, [])
        rows.append({
            "id": b.id,
            "name": shown["name_display"],
            "name_latin": b.name_latin,
            "relation": shown["relation_display"],
            "village": b.village,
            "age": b.age,
            "group": b.category,
            "high_risk": b.high_risk,
            "risk_reasons": b.risk_reasons,
            "now": _now(b, vs),
            "visits_total": len(vs),
            "recent_visits": [_visit(v) for v in vs[:RECENT_VISITS]],
            "open_due": [
                {"date": d.due_date.isoformat(), "kind": d.kind, "days_overdue": max(0, (today - d.due_date).days)}
                for d in due.get(b.id, [])
            ],
        })
    c = claim(session, today.strftime("%Y-%m"))
    profile = session.exec(select(AshaProfile)).first()
    days = [v.visit_date for vs in visits.values() for v in vs]
    monday = today - timedelta(days=today.weekday())
    # Ready-made lists, so "who is pregnant in Rapthadu?" never depends on the model filtering rows.
    index: dict[str, dict[str, list[str]]] = {}
    for r in rows:
        label = r["name"] + (f" ({r['relation']})" if r["relation"] else "")
        index.setdefault(r["group"], {}).setdefault(r["village"], []).append(label)
    return {
        "today": f"{today.isoformat()} ({today:%A})",
        "people_by_group_and_village": index,
        **_fact_lists(rows, visits),
        # Houses still to visit (the Today list, overdue included) and tomorrow's.
        "due_today": [_due_label(r, today) for r in rows if any(date.fromisoformat(d["date"]) <= today for d in r["open_due"])],
        "due_tomorrow": [_due_label(r, today) for r in rows
                         if any(date.fromisoformat(d["date"]) == today + timedelta(days=1) for d in r["open_due"])],
        "counts": {
            "people": len(rows),
            **{f"group_{g}": sum(len(v) for v in by_v.values()) for g, by_v in index.items()},
            "high_risk": sum(r["high_risk"] for r in rows),
            "overdue": sum(any(d["days_overdue"] for d in r["open_due"]) for r in rows),
        },
        "tomorrow": (today + timedelta(days=1)).isoformat(),
        "asha": {"name": profile.name, "village": profile.village, "phc": profile.phc} if profile else None,
        "people": rows,
        "visit_counts": {
            "today": sum(d == today for d in days),
            "this_week_since_monday": sum(monday <= d <= today for d in days),
            "last_7_days": sum(today - timedelta(days=6) <= d <= today for d in days),
            "this_month": sum(d.year == today.year and d.month == today.month for d in days),
            "all_time": len(days),
        },
        "incentive_this_month": {"rupees": c["total"], "visits_counted": c["visits_counted"],
                                 "visits_not_confirmed": c["unconfirmed"]},
    }


def _due_label(r: dict, today: date) -> str:
    d = r["open_due"][0]
    late = f", {d['days_overdue']} days overdue" if d["days_overdue"] else ""
    return f"{r['name']}" + (f" ({r['relation']})" if r["relation"] else "") + f": {d['kind']}{late}" + (
        ", HIGH RISK" if r["high_risk"] else "")


def _name(b: Beneficiary, lang: str, with_relation: bool) -> str:
    shown = rb.person_display(b.name_native, b.name_latin, b.relation_type, b.relation_name_native, b.relation_name, lang)
    rel = shown["relation_display"]
    return f"{shown['name_display']} ({rel})" if with_relation and rel else shown["name_display"]


def high_risk_answer(session: Session, lang: str) -> tuple[str, list[int]]:
    t = rb.T[lang]["ask"]
    people = sorted(session.exec(select(Beneficiary).where(Beneficiary.high_risk == True)).all(),  # noqa: E712
                    key=lambda b: b.name_latin)
    if not people:
        return t["none_high_risk"], []
    same = {b.name_latin.lower() for b in people if sum(p.name_latin.lower() == b.name_latin.lower() for p in people) > 1}
    names = [_name(b, lang, b.name_latin.lower() in same) for b in people[:MAX_NAMES]]
    if len(people) > MAX_NAMES:
        names.append(t["more"].format(n=len(people) - MAX_NAMES))
    return t["high_risk"].format(n=len(people), names=rb.T[lang]["sep"].join(names)), [b.id for b in people]


def person_answer(session: Session, ids: list[int], lang: str) -> str:
    """'లక్ష్మి (సురేష్ భార్య), చివరి విజిట్ నవంబర్ 22: BP 150/96, …, తదుపరి చెకప్ నవంబర్ 30.'"""
    t = rb.T[lang]["ask"]
    visits, due = _by_person(session)
    out = []
    for pid in ids[:2]:  # two namesakes at most, each with whose wife she is
        b = session.get(Beneficiary, pid)
        if not b:
            continue
        name = _name(b, lang, len(ids) > 1 or b.high_risk)
        last = visits.get(pid, [None])[0]
        fields: dict = {}
        if last:
            if last.pregnancy_month:
                fields["pregnancy_month"] = {"value": last.pregnancy_month}
            if last.bp_sys and last.bp_dia:
                fields["bp"] = {"value": {"sys": last.bp_sys, "dia": last.bp_dia}}
            if last.danger_signs:
                fields["danger_signs"] = {"value": last.danger_signs}
        if pid in due:
            fields["next_visit_date"] = {"value": due[pid][0].due_date.isoformat()}
        # Spoken in under ~10 s: month, BP, danger signs, next checkup (tablets are on her page).
        parts = rb.field_parts(fields, lang, only=["pregnancy_month", "bp", "danger_signs", "next_visit_date"])
        if b.high_risk:
            parts.append(t["risk"])
        if last:
            out.append(t["person"].format(name=name, date=rb.format_date(last.visit_date.isoformat(), lang),
                                          parts=rb.T[lang]["sep"].join(parts)))
        else:
            out.append(t["person_none"].format(name=name))
    return " ".join(out)


def _fact_lists(rows: list[dict], visits: dict[int, list[Visit]]) -> dict:
    """Ready-made lists over ALL visits, so "who got calcium?" or "who has the highest BP?" is read off a list,
    never counted by the model (it missed and invented names when it had to scan every visit)."""
    meds: dict[str, dict[str, list[str]]] = {}
    signs: dict[str, list[str]] = {}
    bps = []
    for r in rows:
        label = r["name"] + (f" ({r['relation']})" if r["relation"] else "")
        vs = visits.get(r["id"], [])  # newest first
        latest: dict[str, tuple[bool, str]] = {}
        for v in vs:
            for m in v.medicines or []:
                latest.setdefault(m["name"], (m.get("given", True), v.visit_date.isoformat()))
            for code in v.danger_signs or []:
                signs.setdefault(code, [])
                if not any(x.startswith(label + ":") for x in signs[code]):
                    signs[code].append(f"{label}: {v.visit_date.isoformat()}")
        for code, (given, day) in latest.items():
            meds.setdefault(code, {"given": [], "not_given": []})["given" if given else "not_given"].append(
                f"{label}: {'last given' if given else 'NOT given'} {day}")
        bp = next((v for v in vs if v.bp_sys and v.bp_dia), None)
        if bp:
            bps.append((bp.bp_sys, bp.bp_dia, f"{label}: {bp.bp_sys}/{bp.bp_dia} on {bp.visit_date.isoformat()}"))
    for code in ("IFA", "Calcium", "Td"):
        meds.setdefault(code, {"given": [], "not_given": []})
    return {
        "medicine_index": meds,
        "danger_sign_index": signs,
        "latest_bp_highest_first": [x[2] for x in sorted(bps, key=lambda x: (-x[0], -x[1]))],
    }
