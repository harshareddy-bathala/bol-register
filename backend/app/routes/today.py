"""Due list for a day: everything open with due_date <= that day.

Order: high risk first, then overdue (oldest first), then name.
"""

from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlmodel import Session, select

from ..db import get_session
from ..models import Beneficiary, DueItem
from ..timeutil import today as ist_today

router = APIRouter(prefix="/api", tags=["today"])


class DueOut(BaseModel):
    due_id: int
    due_date: date
    kind: str
    overdue: bool
    days_overdue: int
    beneficiary_id: int
    name_native: str
    name_latin: str
    relation_type: str
    relation_name: str
    village: str
    category: str
    high_risk: bool
    risk_reasons: list[str]


class TodayOut(BaseModel):
    date: date
    items: list[DueOut]


def due_list(session: Session, day: date) -> list[DueOut]:
    rows = session.exec(
        select(DueItem, Beneficiary)
        .join(Beneficiary, Beneficiary.id == DueItem.beneficiary_id)
        .where(DueItem.done == False, DueItem.due_date <= day)  # noqa: E712
    ).all()
    items = [
        DueOut(
            due_id=d.id,
            due_date=d.due_date,
            kind=d.kind,
            overdue=d.due_date < day,
            days_overdue=(day - d.due_date).days,
            beneficiary_id=b.id,
            name_native=b.name_native,
            name_latin=b.name_latin,
            relation_type=b.relation_type,
            relation_name=b.relation_name,
            village=b.village,
            category=b.category,
            high_risk=b.high_risk,
            risk_reasons=list(b.risk_reasons or []),
        )
        for d, b in rows
    ]
    items.sort(key=lambda i: (not i.high_risk, not i.overdue, i.due_date, i.name_latin))
    return items


@router.get("/today")
def get_today(date: Optional[date] = None, session: Session = Depends(get_session)) -> TodayOut:
    day = date or ist_today()
    return TodayOut(date=day, items=due_list(session, day))


@router.get("/due")
def get_due(date: Optional[date] = None, session: Session = Depends(get_session)) -> TodayOut:
    return get_today(date, session)
