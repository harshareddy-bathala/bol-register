"""Referral loop API.

- GET   /api/anm/referrals            open first, then answered (newest first)
- PATCH /api/anm/referrals/{id}       {outcome, note}: the ANM's reply
- POST  /api/referrals/{id}/heard     the ASHA heard the reply on her phone
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from .. import referrals
from ..db import get_session
from ..models import Beneficiary, Referral
from ..readback import lang_of
from ..timeutil import utcnow

router = APIRouter(prefix="/api", tags=["referrals"])


class AnswerIn(BaseModel):
    outcome: str
    note: str = Field(default="", max_length=200)


@router.get("/anm/referrals")
def list_referrals(session: Session = Depends(get_session)) -> list[dict]:
    rows = session.exec(select(Referral, Beneficiary).join(Beneficiary, Beneficiary.id == Referral.beneficiary_id)
                        .where(Referral.status != "cancelled")).all()
    out = [referrals.row(r, b, "en") for r, b in rows]
    out.sort(key=lambda r: (r["status"] != "open", -(r["answered_at"] or r["created_at"]).timestamp()))
    return out


@router.patch("/anm/referrals/{ref_id}")
def answer_referral(ref_id: int, body: AnswerIn, session: Session = Depends(get_session)) -> dict:
    ref = session.get(Referral, ref_id)
    if ref is None or ref.status == "cancelled":
        raise HTTPException(404, detail={"error": "unknown_referral"})
    if body.outcome not in referrals.OUTCOMES:
        raise HTTPException(422, detail={"error": "bad_outcome", "outcomes": list(referrals.OUTCOMES)})
    referrals.answer(session, ref, body.outcome, body.note)
    session.commit()
    session.refresh(ref)
    return referrals.row(ref, session.get(Beneficiary, ref.beneficiary_id), "en")


@router.post("/referrals/{ref_id}/heard")
def heard(ref_id: int, lang: str = "te", session: Session = Depends(get_session)) -> dict:
    ref = session.get(Referral, ref_id)
    if ref is None:
        raise HTTPException(404, detail={"error": "unknown_referral"})
    ref.heard_at = ref.heard_at or utcnow()
    session.add(ref)
    session.commit()
    session.refresh(ref)
    return referrals.row(ref, session.get(Beneficiary, ref.beneficiary_id), lang_of(lang))
