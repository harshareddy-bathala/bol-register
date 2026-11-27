"""Beneficiaries: list, create (a new person spoken at the doorstep) and one person's timeline."""

from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from .. import dictionary
from ..db import get_session
from ..models import AshaProfile, Beneficiary, DueItem, Visit
from ..parser.names import display_latin, phonetic_key
from ..timeutil import today as ist_today

router = APIRouter(prefix="/api", tags=["beneficiaries"])


class BeneficiaryIn(BaseModel):
    name_native: str = Field(min_length=1, max_length=80)
    name_latin: Optional[str] = Field(default=None, max_length=80)
    # Relation is optional: if she did not say it, the ANM can add it later.
    relation_type: Optional[Literal["wife_of", "daughter_of", "mother_of"]] = None
    relation_name: Optional[str] = Field(default=None, max_length=80)
    relation_name_native: Optional[str] = Field(default=None, max_length=80)
    village: Optional[str] = Field(default=None, max_length=80)
    age: Optional[int] = Field(default=None, ge=0, le=120)
    category: Optional[Literal["pregnant", "mother", "child", "other"]] = None
    pregnancy_month: Optional[int] = Field(default=None, ge=1, le=10)


@router.get("/beneficiaries")
def list_beneficiaries(session: Session = Depends(get_session)) -> list[dict]:
    """Everyone she looks after, for the People list: each record plus her last
    visit date, the latest pregnancy month said, and the next open due date."""
    people = session.exec(select(Beneficiary).order_by(Beneficiary.name_latin)).all()
    last: dict[int, Visit] = {}
    for v in session.exec(select(Visit).order_by(Visit.visit_date, Visit.id)).all():
        last[v.beneficiary_id] = v  # ascending, so the last one wins
    next_due: dict[int, DueItem] = {}
    for d in session.exec(select(DueItem).where(DueItem.done == False).order_by(DueItem.due_date.desc())).all():  # noqa: E712
        next_due[d.beneficiary_id] = d  # descending, so the earliest wins
    out = []
    for b in people:
        v = last.get(b.id)
        d = next_due.get(b.id)
        month = v.pregnancy_month if v and v.pregnancy_month else b.pregnancy_month_at_registration
        out.append({
            **b.model_dump(),
            "last_visit": v.visit_date.isoformat() if v else None,
            "pregnancy_month": month,
            "next_due": d.due_date.isoformat() if d else None,
            "next_due_kind": d.kind if d else None,
        })
    return out


@router.post("/beneficiaries", status_code=201)
def create_beneficiary(body: BeneficiaryIn, session: Session = Depends(get_session)) -> Beneficiary:
    name_native = body.name_native.strip()
    name_latin = (body.name_latin or "").strip() or display_latin(name_native)
    rel_native = (body.relation_name_native or "").strip() or None
    rel_latin = (body.relation_name or "").strip() or (display_latin(rel_native) if rel_native else "")
    village = (body.village or "").strip()
    if not village:  # she is visiting in her own village unless she says otherwise
        profile = session.exec(select(AshaProfile)).first()
        village = profile.village if profile else ""
    # Category only from what was said: a pregnancy month means pregnant; otherwise "other".
    category = body.category or ("pregnant" if body.pregnancy_month else "other")
    person = Beneficiary(
        name_native=name_native, name_latin=name_latin, phonetic_key=phonetic_key(name_latin),
        relation_type=body.relation_type or "", relation_name=rel_latin, relation_name_native=rel_native,
        village=village, age=body.age, category=category,
        pregnancy_month_at_registration=body.pregnancy_month, registered_on=ist_today(),
    )
    session.add(person)
    session.commit()
    session.refresh(person)
    return person


@router.get("/beneficiaries/{beneficiary_id}")
def get_beneficiary(beneficiary_id: int, session: Session = Depends(get_session)) -> dict:
    person = session.get(Beneficiary, beneficiary_id)
    if person is None:
        raise HTTPException(404, detail={"error": "unknown_beneficiary"})
    visits = session.exec(
        select(Visit).where(Visit.beneficiary_id == beneficiary_id).order_by(Visit.visit_date.desc(), Visit.id.desc())
    ).all()
    due = session.exec(
        select(DueItem).where(DueItem.beneficiary_id == beneficiary_id, DueItem.done == False)  # noqa: E712
        .order_by(DueItem.due_date)
    ).all()
    return {"beneficiary": person, "visits": list(visits), "due_items": list(due)}


@router.get("/dictionary")
def get_dictionary(session: Session = Depends(get_session)) -> list[dict]:
    """Names she taught the app: how a name was heard -> who she meant."""
    return dictionary.entries(session)
