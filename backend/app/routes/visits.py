"""POST /api/visits — save a visit the ASHA confirmed (or left unconfirmed).

The server re-validates every field and recomputes risk itself: the client's
draft is never trusted for anything clinical. Saving a confirmed visit
closes today's due item for that person and creates the next one from the
spoken next-visit date.
"""

from datetime import date
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field as PField
from sqlmodel import Session, select

from ..db import get_session
from ..models import Beneficiary, DueItem, Visit
from ..parser.extract import validate
from ..parser.fields import VISIT_FIELDS, Field
from ..risk import risk_reasons
from ..timeutil import today as ist_today, utcnow

router = APIRouter(prefix="/api", tags=["visits"])

VISIT_TYPES = {"anc", "pnc", "newborn", "immunisation", "general"}


class VisitIn(BaseModel):
    beneficiary_id: int
    language: str = "te"
    transcript: str = PField(default="", max_length=2000)
    stt_provider: str = "browser"
    extractor: str = "rules"
    visit_type: Optional[str] = None
    fields: dict[str, Any] = PField(default_factory=dict)  # /api/parse field shape
    confirmed: bool = True


def _value(fields: dict, name: str) -> Any:
    f = fields.get(name)
    return f.get("value") if isinstance(f, dict) else None


def _check(fields: dict, today: date) -> list[dict]:
    present = {
        k: Field(fields[k]["value"], str(fields[k].get("source_text", "")), float(fields[k].get("confidence", 1.0)))
        for k in VISIT_FIELDS
        if isinstance(fields.get(k), dict) and fields[k].get("value") is not None
    }
    issues = validate(present)
    nxt = _value(fields, "next_visit_date")
    if nxt:
        try:
            if date.fromisoformat(nxt) <= today:
                issues.append({"code": "date_in_past", "field": "next_visit_date"})
        except ValueError:
            issues.append({"code": "date_invalid", "field": "next_visit_date"})
    return issues


@router.post("/visits", status_code=201)
def save_visit(body: VisitIn, session: Session = Depends(get_session)) -> dict:
    person = session.get(Beneficiary, body.beneficiary_id)
    if person is None:
        raise HTTPException(404, detail={"error": "unknown_beneficiary"})
    today = ist_today()
    issues = _check(body.fields, today)
    if issues:
        raise HTTPException(422, detail={"error": "invalid_fields", "issues": issues})

    bp = _value(body.fields, "bp") or {}
    signs = list(_value(body.fields, "danger_signs") or [])
    reasons = risk_reasons(bp.get("sys"), bp.get("dia"), signs)
    hb = _value(body.fields, "hb")
    nxt = _value(body.fields, "next_visit_date")
    vtype = body.visit_type if body.visit_type in VISIT_TYPES else "general"

    visit = Visit(
        beneficiary_id=person.id, visit_date=today, visit_type=vtype, language=body.language,
        transcript=body.transcript, stt_provider=body.stt_provider, extractor=body.extractor,
        pregnancy_month=_value(body.fields, "pregnancy_month"), bp_sys=bp.get("sys"), bp_dia=bp.get("dia"),
        weight_kg=_value(body.fields, "weight_kg"), medicines=list(_value(body.fields, "medicines") or []),
        danger_signs=signs, next_visit_date=date.fromisoformat(nxt) if nxt else None,
        notes=f"Hb {hb}" if hb is not None else "", high_risk=bool(reasons), risk_reasons=reasons,
        confirmed=body.confirmed, confirmed_at=utcnow() if body.confirmed else None,
    )
    session.add(visit)

    if reasons:  # a high-risk visit marks the person high risk (stays until reviewed)
        person.high_risk = True
        person.risk_reasons = sorted(set(person.risk_reasons or []) | set(reasons))
        session.add(person)

    due_created = None
    if body.confirmed:
        for due in session.exec(select(DueItem).where(
            DueItem.beneficiary_id == person.id, DueItem.done == False, DueItem.due_date <= today  # noqa: E712
        )).all():
            due.done = True
            session.add(due)
        if visit.next_visit_date:
            exists = session.exec(select(DueItem).where(
                DueItem.beneficiary_id == person.id, DueItem.due_date == visit.next_visit_date,
                DueItem.done == False,  # noqa: E712
            )).first()
            if not exists:
                session.add(DueItem(beneficiary_id=person.id, due_date=visit.next_visit_date, kind=vtype, source="spoken"))
            due_created = visit.next_visit_date

    session.commit()
    session.refresh(visit)
    return {"visit": visit.model_dump(), "high_risk": visit.high_risk, "risk_reasons": reasons, "due_created": due_created}
