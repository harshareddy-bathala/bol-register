"""POST /api/visits — save a visit the ASHA confirmed (or left unconfirmed).
PATCH /api/visits/{id} — correct a saved visit; every change goes to correction_log.

The server re-validates every field and recomputes risk itself: the client's
draft is never trusted for anything clinical. Saving a confirmed visit
closes today's due item for that person and creates the next one from the
spoken next-visit date.
"""

import json
from datetime import date, timedelta
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field as PField
from sqlmodel import Session, func, select

from ..db import get_session
from ..field_types import clean_fields, lang, tag
from ..dictionary import learn
from ..incentive import registers_for
from .. import referrals
from ..models import Beneficiary, CorrectionLog, DueItem, Visit
from ..parser.extract import validate
from ..parser.fields import VISIT_FIELDS, Field
from ..risk import risk_reasons
from ..timeutil import today as ist_today, utcnow

router = APIRouter(prefix="/api", tags=["visits"])

VISIT_TYPES = {"anc", "pnc", "newborn", "immunisation", "general"}
MAX_VISITS = 3000  # per register (each sandbox), so one visitor cannot fill the disk


class VisitIn(BaseModel):
    beneficiary_id: int
    language: str = PField(default="te", max_length=8)
    transcript: str = PField(default="", max_length=2000)
    stt_provider: str = PField(default="browser", max_length=24)
    extractor: str = PField(default="rules", max_length=24)
    visit_type: Optional[str] = PField(default=None, max_length=24)
    fields: dict[str, Any] = PField(default_factory=dict)  # /api/parse field shape
    confirmed: bool = True
    # A name that was heard but matched nobody, before she said who she meant:
    # learned into her personal dictionary (app/dictionary.py).
    heard_name: Optional[str] = PField(default=None, max_length=60)
    # Made once on the phone for this save. A weak signal can lose the reply after the
    # visit was stored; the phone then sends it again with the same id, and gets the
    # first save back instead of a second visit (and a second incentive line).
    client_id: Optional[str] = PField(default=None, pattern=r"^[A-Za-z0-9-]{8,64}$")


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


def _update_due(session: Session, person: Beneficiary, visit: Visit, today: date) -> date | None:
    """A confirmed visit closes today's (and overdue) due items and books the spoken next date.

    If she booked a next date, any open item before it is replaced by it too:
    the person was just seen, so an older plan (e.g. a seeded visit tomorrow) is stale.
    """
    until = max(today, visit.next_visit_date - timedelta(days=1)) if visit.next_visit_date else today
    for due in session.exec(select(DueItem).where(
        DueItem.beneficiary_id == person.id, DueItem.done == False, DueItem.due_date <= until  # noqa: E712
    )).all():
        due.done = True
        session.add(due)
    if not visit.next_visit_date:
        return None
    exists = session.exec(select(DueItem).where(
        DueItem.beneficiary_id == person.id, DueItem.due_date == visit.next_visit_date,
        DueItem.done == False,  # noqa: E712
    )).first()
    if not exists:
        session.add(DueItem(beneficiary_id=person.id, due_date=visit.next_visit_date, kind=visit.visit_type, source="spoken"))
    return visit.next_visit_date


def _close_due_on(session: Session, person: Beneficiary, day: date | None) -> None:
    """Close her open due items on `day` (the next date a correction just replaced)."""
    if day is None:
        return
    for due in session.exec(select(DueItem).where(
        DueItem.beneficiary_id == person.id, DueItem.done == False, DueItem.due_date == day  # noqa: E712
    )).all():
        due.done = True
        session.add(due)


def _mark_person(session: Session, person: Beneficiary, reasons: list[str]) -> None:
    if reasons:  # a high-risk visit marks the person high risk (stays until reviewed)
        person.high_risk = True
        person.risk_reasons = sorted(set(person.risk_reasons or []) | set(reasons))
        session.add(person)


def _recount_person(session: Session, person: Beneficiary) -> None:
    """After a correction: her flag is the union of her visits' reasons, so fixing a
    misheard BP (150 -> 115) takes her off the high-risk list; a real reason stays."""
    session.flush()
    visits = session.exec(select(Visit).where(Visit.beneficiary_id == person.id)).all()
    reasons = sorted({r for v in visits for r in (v.risk_reasons or [])})
    person.high_risk, person.risk_reasons = bool(reasons), reasons
    session.add(person)


@router.post("/visits", status_code=201)
def save_visit(body: VisitIn, session: Session = Depends(get_session)) -> dict:
    person = session.get(Beneficiary, body.beneficiary_id)
    if person is None:
        raise HTTPException(404, detail={"error": "unknown_beneficiary"})
    if body.client_id:
        prior = session.exec(select(Visit).where(Visit.client_id == body.client_id)).first()
        if prior is not None:
            return _already_saved(session, prior)
    if session.exec(select(func.count(Visit.id))).one() >= MAX_VISITS:
        raise HTTPException(422, detail={"error": "register_full"})
    today = ist_today()
    body.fields = clean_fields(body.fields)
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
        beneficiary_id=person.id, visit_date=today, visit_type=vtype, language=lang(body.language),
        transcript=body.transcript, stt_provider=tag(body.stt_provider, "browser"), extractor=tag(body.extractor, "rules"),
        pregnancy_month=_value(body.fields, "pregnancy_month"), bp_sys=bp.get("sys"), bp_dia=bp.get("dia"),
        weight_kg=_value(body.fields, "weight_kg"), medicines=list(_value(body.fields, "medicines") or []),
        danger_signs=signs, next_visit_date=date.fromisoformat(nxt) if nxt else None,
        notes=f"Hb {hb}" if hb is not None else "", high_risk=bool(reasons), risk_reasons=reasons,
        confirmed=body.confirmed, confirmed_at=utcnow() if body.confirmed else None, client_id=body.client_id,
    )
    session.add(visit)

    _mark_person(session, person, reasons)
    if vtype == "pnc" and person.category == "pregnant" and body.confirmed:
        person.category = "mother"  # "delivered": she now gets mother (PNC) visits
        session.add(person)
    session.flush()
    ref = referrals.on_visit(session, visit)  # high risk + confirmed -> the ANM sees it with a reply to give
    due_created = _update_due(session, person, visit, today) if body.confirmed else None
    learned = learn(session, person, body.heard_name) if body.confirmed else None
    session.commit()
    session.refresh(visit)
    return {"visit": visit.model_dump(), "high_risk": visit.high_risk, "risk_reasons": reasons, "due_created": due_created,
            "registers_updated": registers_for(visit) if visit.confirmed else [],
            "learned": learned.heard if learned else None, "referral_id": ref.id if ref else None}


def _already_saved(session: Session, visit: Visit) -> dict:
    """The reply the first save gave, for a resend of the same visit (nothing changes)."""
    ref = referrals.open_for(session, visit.beneficiary_id)
    return {"visit": visit.model_dump(), "high_risk": visit.high_risk, "risk_reasons": list(visit.risk_reasons or []),
            "due_created": visit.next_visit_date if visit.confirmed else None,
            "registers_updated": registers_for(visit) if visit.confirmed else [], "learned": None,
            "referral_id": ref.id if ref and ref.visit_id == visit.id else None, "duplicate": True}


class VisitPatch(BaseModel):
    fields: dict[str, Any] = PField(default_factory=dict)  # only the fields that change
    confirmed: Optional[bool] = None


# Visit field -> how to read it from / write it to the Visit row.
def _get(visit: Visit, name: str) -> Any:
    if name == "bp":
        return {"sys": visit.bp_sys, "dia": visit.bp_dia} if visit.bp_sys is not None else None
    if name == "next_visit_date":
        return visit.next_visit_date.isoformat() if visit.next_visit_date else None
    if name == "hb":  # stored as "Hb 10.5" in notes; compared and logged as the number
        try:
            return float(visit.notes[3:]) if visit.notes.startswith("Hb ") else None
        except ValueError:
            return None
    return getattr(visit, name)


def _set(visit: Visit, name: str, value: Any) -> None:
    if name == "bp":
        visit.bp_sys, visit.bp_dia = (value or {}).get("sys"), (value or {}).get("dia")
    elif name == "next_visit_date":
        visit.next_visit_date = date.fromisoformat(value) if value else None
    elif name == "hb":
        visit.notes = f"Hb {value}" if value is not None else ""
    else:
        setattr(visit, name, value if value is not None or name not in ("medicines", "danger_signs") else [])


@router.patch("/visits/{visit_id}")
def patch_visit(visit_id: int, body: VisitPatch, session: Session = Depends(get_session)) -> dict:
    visit = session.get(Visit, visit_id)
    if visit is None:
        raise HTTPException(404, detail={"error": "unknown_visit"})
    unknown = [k for k in body.fields if k not in VISIT_FIELDS]
    if unknown:
        raise HTTPException(422, detail={"error": "unknown_fields", "fields": unknown})
    today = ist_today()
    body.fields = clean_fields(body.fields)
    issues = _check(body.fields, today)
    if issues:
        raise HTTPException(422, detail={"error": "invalid_fields", "issues": issues})

    changed = []
    old_next = visit.next_visit_date
    for name in body.fields:
        old, new = _get(visit, name), _value(body.fields, name)
        if old == new:
            continue
        session.add(CorrectionLog(visit_id=visit.id, field=name, old_value=_text(old), new_value=_text(new)))
        _set(visit, name, new)
        changed.append(name)

    visit.risk_reasons = risk_reasons(visit.bp_sys, visit.bp_dia, list(visit.danger_signs or []))
    visit.high_risk = bool(visit.risk_reasons)
    person = session.get(Beneficiary, visit.beneficiary_id)
    session.add(visit)
    _recount_person(session, person)

    due_created = None
    if body.confirmed and not visit.confirmed:
        visit.confirmed, visit.confirmed_at = True, utcnow()
        changed.append("confirmed")
        due_created = _update_due(session, person, visit, today)
    elif visit.confirmed and "next_visit_date" in changed:
        # The booking moved (or was taken back): the house is no longer due on the old day.
        _close_due_on(session, person, old_next)
        if visit.next_visit_date:
            due_created = _update_due(session, person, visit, today)
    session.add(visit)
    session.flush()
    ref = referrals.on_visit(session, visit)  # confirmed now, or a correction cleared / changed the risk
    session.commit()
    session.refresh(visit)
    return {"visit": visit.model_dump(), "changed": changed, "high_risk": visit.high_risk,
            "risk_reasons": visit.risk_reasons, "due_created": due_created, "referral_id": ref.id if ref else None}


def _text(v: Any) -> str | None:
    return None if v is None else v if isinstance(v, str) else json.dumps(v, ensure_ascii=False)
