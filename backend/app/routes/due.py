"""PATCH /api/due/{id}: move a house to another day ("not at home" -> tomorrow, or a date she picks).

Only the date moves. A due item is closed by a confirmed visit, never by a tap, so the
register never shows a visit that did not happen.
"""
from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session

from ..db import get_session
from ..models import DueItem
from ..timeutil import today as ist_today

router = APIRouter(prefix="/api", tags=["due"])


class MoveIn(BaseModel):
    due_date: Optional[date] = None  # a day from today up to a year ahead
    not_home: bool = False  # she was not at home: try again tomorrow


@router.patch("/due/{due_id}")
def move_due(due_id: int, body: MoveIn, session: Session = Depends(get_session)) -> dict:
    item = session.get(DueItem, due_id)
    if item is None or item.done:
        raise HTTPException(404, detail={"error": "unknown_due"})
    today = ist_today()
    new = today + timedelta(days=1) if body.not_home else body.due_date
    if new is None or not (today <= new <= today + timedelta(days=365)):
        raise HTTPException(422, detail={"error": "bad_date"})
    item.due_date = new
    session.add(item)
    session.commit()
    return {"due_id": item.id, "due_date": new.isoformat()}
