"""Her monthly incentive claim, filled from confirmed visits only.

The pain point: a late or wrong register entry holds up her incentive payment.
Here the claim is built from the same spoken visits, so there is nothing to
write again. Only visits she confirmed ("అవును") count; unconfirmed ones are
listed so she knows what is still pending.

Rates live in app/templates/incentive.json and are SAMPLE RATES for the
prototype: real rates are set by NHM and each state.
"""

from __future__ import annotations

import json
from datetime import date
from functools import lru_cache
from pathlib import Path

from sqlmodel import Session, select

from .models import Visit

RULES_FILE = Path(__file__).parent / "templates" / "incentive.json"


@lru_cache(maxsize=1)
def rules() -> dict:
    return json.loads(RULES_FILE.read_text(encoding="utf-8"))


def month_range(month: str) -> tuple[date, date]:
    """'2026-11' -> (2026-11-01, 2026-12-01). Raises ValueError on bad input."""
    first = date.fromisoformat(f"{month}-01")
    nxt = date(first.year + (first.month == 12), first.month % 12 + 1, 1)
    return first, nxt


def activities(v: Visit) -> list[str]:
    """Which claimable activities one confirmed visit records."""
    codes = []
    if v.visit_type == "anc" and v.bp_sys:
        codes.append("anc_checkup")
    if v.high_risk:
        codes.append("high_risk_followup")
    if any(m.get("name") == "IFA" and m.get("given", True) for m in (v.medicines or [])):
        codes.append("ifa_given")
    if v.visit_type in ("pnc", "newborn"):
        codes.append("pnc_newborn_visit")
    if v.visit_type == "immunisation":
        codes.append("immunisation")
    return codes


def claim(session: Session, month: str) -> dict:
    start, end = month_range(month)
    visits = session.exec(
        select(Visit).where(Visit.visit_date >= start, Visit.visit_date < end).order_by(Visit.visit_date)
    ).all()
    conf = rules()
    lines = {a["code"]: {**a, "count": 0, "amount": 0, "visit_ids": []} for a in conf["activities"]}
    seen: set[tuple[str, int]] = set()  # (code, person) for once-a-month activities
    counted = 0
    for v in visits:
        if not v.confirmed:
            continue
        codes = activities(v)
        counted += bool(codes)
        for code in codes:
            line = lines[code]
            if line["per"] == "person_month":
                if (code, v.beneficiary_id) in seen:
                    continue
                seen.add((code, v.beneficiary_id))
            line["count"] += 1
            line["amount"] += line["rate"]
            line["visit_ids"].append(v.id)
    out = [ln for ln in lines.values() if ln["count"]]
    return {
        "month": month,
        "lines": out,
        "total": sum(ln["amount"] for ln in out),
        "visits_counted": counted,
        "unconfirmed": sum(1 for v in visits if not v.confirmed),
        "note": conf["note"],
    }


def registers_for(v: Visit) -> list[str]:
    """The registers one confirmed visit fills (shown after saving: 'said once')."""
    regs = []
    if v.visit_type == "anc" or v.pregnancy_month:
        regs.append("anc")
    if v.visit_type in ("pnc", "newborn"):
        regs.append("pnc")
    if v.visit_type == "immunisation":
        regs.append("immunisation")
    if any(m.get("given", True) for m in (v.medicines or [])):
        regs.append("medicines")
    if v.high_risk:
        regs.append("high_risk")
    if v.next_visit_date:
        regs.append("due_list")
    if v.confirmed and activities(v):
        regs.append("incentive")
    regs.append("person")  # her own page / timeline, always
    return regs
