"""ANM dashboard API: visits table, high-risk list, CSV export, demo reset.

The dashboard and CSV are in English: visits are stored as language-neutral
codes (IFA, bp_high, ISO dates), so nothing is machine-translated. The
verbatim transcript is not exported (the register does not need it).
"""

import csv
import io
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlmodel import Session, select

from ..db import get_session
from ..models import Beneficiary, DueItem, Visit
from ..seed import reset
from ..timeutil import today as ist_today

router = APIRouter(prefix="/api", tags=["anm"])

RELATION = {"wife_of": "wife of", "daughter_of": "daughter of", "mother_of": "mother of"}


def _relation(b: Beneficiary) -> str:
    return f"{RELATION[b.relation_type]} {b.relation_name}" if b.relation_type in RELATION and b.relation_name else ""


def _visit_row(v: Visit, b: Beneficiary) -> dict:
    return {
        "visit_id": v.id, "visit_date": v.visit_date, "beneficiary_id": b.id,
        "name_native": b.name_native, "name_latin": b.name_latin, "relation": _relation(b), "village": b.village,
        "visit_type": v.visit_type, "pregnancy_month": v.pregnancy_month, "bp_sys": v.bp_sys, "bp_dia": v.bp_dia,
        "weight_kg": v.weight_kg, "medicines": list(v.medicines or []), "danger_signs": list(v.danger_signs or []),
        "next_visit_date": v.next_visit_date, "high_risk": v.high_risk, "risk_reasons": list(v.risk_reasons or []),
        "confirmed": v.confirmed, "language": v.language, "extractor": v.extractor, "notes": v.notes,
    }


def _visits(session: Session, high_risk: Optional[bool], date_from: Optional[date], date_to: Optional[date]) -> list[dict]:
    q = select(Visit, Beneficiary).join(Beneficiary, Beneficiary.id == Visit.beneficiary_id)
    if high_risk is not None:
        q = q.where(Visit.high_risk == high_risk)
    if date_from:
        q = q.where(Visit.visit_date >= date_from)
    if date_to:
        q = q.where(Visit.visit_date <= date_to)
    q = q.order_by(Visit.visit_date.desc(), Visit.id.desc())
    return [_visit_row(v, b) for v, b in session.exec(q).all()]


@router.get("/anm/visits")
def anm_visits(
    high_risk: Optional[bool] = None,
    date_from: Optional[date] = Query(default=None, alias="from"),
    date_to: Optional[date] = Query(default=None, alias="to"),
    session: Session = Depends(get_session),
) -> list[dict]:
    return _visits(session, high_risk, date_from, date_to)


@router.get("/anm/high-risk")
def anm_high_risk(session: Session = Depends(get_session)) -> list[dict]:
    """High-risk people with reasons, their latest visit and next open due date."""
    out = []
    for b in session.exec(select(Beneficiary).where(Beneficiary.high_risk == True)).all():  # noqa: E712
        last = session.exec(
            select(Visit).where(Visit.beneficiary_id == b.id).order_by(Visit.visit_date.desc(), Visit.id.desc())
        ).first()
        nxt = session.exec(
            select(DueItem).where(DueItem.beneficiary_id == b.id, DueItem.done == False)  # noqa: E712
            .order_by(DueItem.due_date)
        ).first()
        out.append({
            "beneficiary_id": b.id, "name_native": b.name_native, "name_latin": b.name_latin,
            "relation": _relation(b), "village": b.village, "category": b.category,
            "risk_reasons": list(b.risk_reasons or []),
            "last_visit_date": last.visit_date if last else None,
            "last_bp": f"{last.bp_sys}/{last.bp_dia}" if last and last.bp_sys else None,
            "last_visit_high_risk": bool(last and last.high_risk),
            "next_due": nxt.due_date if nxt else None,
        })
    # Most recent first: a mother flagged today is what the ANM must see first.
    out.sort(key=lambda r: r["last_visit_date"] or date.min, reverse=True)
    return out


CSV_COLUMNS = [
    "visit_date", "beneficiary_id", "name_latin", "name_native", "relation", "village", "visit_type",
    "pregnancy_month", "bp", "weight_kg", "hb", "medicines", "danger_signs", "next_visit_date",
    "high_risk", "risk_reasons", "confirmed", "language", "extractor",
]


def _safe(value: object) -> str:
    """Stop spreadsheet formula injection (a cell starting with = + - @)."""
    text = "" if value is None else str(value)
    return "'" + text if text[:1] in ("=", "+", "-", "@") else text


def _csv_row(r: dict) -> list[str]:
    meds = "; ".join(f"{m['name']}{' x' + str(m['quantity']) if m.get('quantity') else ''} "
                     f"{'given' if m.get('given', True) else 'not given'}" for m in r["medicines"])
    row = {
        **r,
        "bp": f"{r['bp_sys']}/{r['bp_dia']}" if r["bp_sys"] else "",
        "hb": r["notes"][3:] if r["notes"].startswith("Hb ") else "",
        "medicines": meds, "danger_signs": "; ".join(r["danger_signs"]),
        "risk_reasons": "; ".join(r["risk_reasons"]),
        "high_risk": "yes" if r["high_risk"] else "no", "confirmed": "yes" if r["confirmed"] else "no",
    }
    return [_safe(row[c]) for c in CSV_COLUMNS]


@router.get("/anm/export.csv")
def anm_export(
    high_risk: Optional[bool] = None,
    date_from: Optional[date] = Query(default=None, alias="from"),
    date_to: Optional[date] = Query(default=None, alias="to"),
    session: Session = Depends(get_session),
) -> StreamingResponse:
    buf = io.StringIO()
    buf.write("﻿")  # BOM so Excel shows Telugu/Devanagari names correctly
    w = csv.writer(buf)
    w.writerow(CSV_COLUMNS)
    for r in _visits(session, high_risk, date_from, date_to):
        w.writerow(_csv_row(r))
    name = f"bol-register-visits-{ist_today().isoformat()}.csv"
    return StreamingResponse(
        iter([buf.getvalue()]), media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{name}"'},
    )


@router.post("/demo/reset")
def demo_reset(session: Session = Depends(get_session)) -> dict:
    """Wipe everything and reseed the fake sample data (dates relative to today)."""
    reset(session)
    return {"status": "reset", "date": ist_today()}
