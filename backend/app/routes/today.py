"""Due list for a day: everything open with due_date <= that day.

Order: high risk first, then overdue (oldest first), then name.
"""

from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlmodel import Session, select

from .. import readback as rb
from .. import referrals
from ..db import get_session
from ..readback import lang_of
from ..readback import person_display
from ..models import Beneficiary, DueItem, Visit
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
    relation_name_native: Optional[str]
    village: str
    category: str
    high_risk: bool
    risk_reasons: list[str]
    # In the requested language (?lang=): "लक्ष्मी", "सुरेश की पत्नी".
    name_display: str = ""
    relation_display: str = ""


class VisitedOut(BaseModel):
    """A visit saved on this day (shown so a high-risk one stays on top in red)."""

    visit_id: int
    beneficiary_id: int
    name_native: str
    name_latin: str
    relation_type: str
    relation_name: str
    relation_name_native: Optional[str]
    village: str
    high_risk: bool
    risk_reasons: list[str]
    confirmed: bool
    name_display: str = ""
    relation_display: str = ""
    readback: str = ""  # unconfirmed only: read again so she can confirm it later


class TodayOut(BaseModel):
    date: date
    items: list[DueOut]
    visited: list[VisitedOut] = []
    # The ANM's replies she has not heard yet (app/referrals.py), newest first.
    replies: list[dict] = []


def _shown(b: Beneficiary, lang: str) -> dict:
    return person_display(b.name_native, b.name_latin, b.relation_type, b.relation_name_native, b.relation_name, lang)


def due_list(session: Session, day: date, exact: bool = False, lang: str = "te") -> list[DueOut]:
    """Open due items up to `day` (Today, incl. overdue), or only those due on `day` (exact)."""
    when = DueItem.due_date == day if exact else DueItem.due_date <= day
    rows = session.exec(
        select(DueItem, Beneficiary)
        .join(Beneficiary, Beneficiary.id == DueItem.beneficiary_id)
        .where(DueItem.done == False, when)  # noqa: E712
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
            relation_name_native=b.relation_name_native,
            village=b.village,
            category=b.category,
            high_risk=b.high_risk,
            risk_reasons=list(b.risk_reasons or []),
            **_shown(b, lang),
        )
        for d, b in rows
    ]
    items.sort(key=lambda i: (not i.high_risk, not i.overdue, i.due_date, i.name_latin))
    return items


@router.get("/today")
def get_today(date: Optional[date] = None, lang: str = "te", session: Session = Depends(get_session)) -> TodayOut:
    day = date or ist_today()
    return TodayOut(date=day, items=due_list(session, day, lang=lang), visited=visited_on(session, day, lang),
                    replies=referrals.replies(session, lang_of(lang)))


def visited_on(session: Session, day: date, lang: str = "te") -> list[VisitedOut]:
    """One entry per person seen on `day`: her latest visit (its id and confirmed
    state), red if ANY of that day's visits was high risk, with all their reasons.
    Two visits to the same house are one card and one count, not two."""
    rows = session.exec(
        select(Visit, Beneficiary)
        .join(Beneficiary, Beneficiary.id == Visit.beneficiary_id)
        .where(Visit.visit_date == day)
        .order_by(Visit.id.desc())
    ).all()
    by_person: dict[int, VisitedOut] = {}
    for v, b in rows:  # newest first
        seen = by_person.get(b.id)
        if seen is None:
            by_person[b.id] = VisitedOut(
                visit_id=v.id, beneficiary_id=b.id, name_native=b.name_native, name_latin=b.name_latin,
                relation_type=b.relation_type, relation_name=b.relation_name,
                relation_name_native=b.relation_name_native, village=b.village,
                high_risk=v.high_risk, risk_reasons=list(v.risk_reasons or []), confirmed=v.confirmed,
                **_shown(b, lang),
            )
            if not v.confirmed:
                shown = by_person[b.id]
                shown.readback = rb.summary(rb.saved_fields(v), shown.name_display or b.name_latin, lang_of(lang))
        elif v.high_risk:
            seen.high_risk = True
            seen.risk_reasons += [r for r in (v.risk_reasons or []) if r not in seen.risk_reasons]
    out = list(by_person.values())
    out.sort(key=lambda x: (not x.high_risk, x.confirmed))  # red first, then unconfirmed (amber)
    return out


@router.get("/due")
def get_due(date: Optional[date] = None, lang: str = "te", session: Session = Depends(get_session)) -> TodayOut:
    return get_today(date, lang, session)
