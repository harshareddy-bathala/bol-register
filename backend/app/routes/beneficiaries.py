"""Beneficiaries: list and one person's timeline (visits + open due items)."""

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from ..db import get_session
from ..models import Beneficiary, DueItem, Visit

router = APIRouter(prefix="/api", tags=["beneficiaries"])


@router.get("/beneficiaries")
def list_beneficiaries(session: Session = Depends(get_session)) -> list[Beneficiary]:
    return list(session.exec(select(Beneficiary).order_by(Beneficiary.name_latin)).all())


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
