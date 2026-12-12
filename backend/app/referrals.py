"""The referral loop: a confirmed high-risk visit goes to the ANM; her reply goes
back to the ASHA's phone and is read aloud in her language.

- One open referral per person: a new high-risk visit updates it.
- A correction that clears the risk cancels it.
- The ANM picks one fixed outcome (+ an optional short note). The app never advises.
"""

from __future__ import annotations

from datetime import datetime
from statistics import median

from sqlmodel import Session, select

from . import readback as rb
from .models import Beneficiary, Referral, Visit
from .timeutil import utcnow

OUTCOMES = ("will_visit", "come_to_phc", "seen_at_phc", "follow_up_done")


def open_for(session: Session, beneficiary_id: int) -> Referral | None:
    return session.exec(select(Referral).where(Referral.beneficiary_id == beneficiary_id, Referral.status == "open")).first()


def on_visit(session: Session, visit: Visit) -> Referral | None:
    """After a visit is saved or corrected: open, update or cancel her referral."""
    if not visit.confirmed:
        return None
    ref = open_for(session, visit.beneficiary_id)
    if visit.high_risk:
        if ref:
            ref.visit_id, ref.reasons = visit.id, list(visit.risk_reasons or [])
        else:
            ref = Referral(visit_id=visit.id, beneficiary_id=visit.beneficiary_id, reasons=list(visit.risk_reasons or []))
        session.add(ref)
        return ref
    if ref and ref.visit_id == visit.id:  # the visit that sent her is no longer high risk
        ref.status = "cancelled"
        session.add(ref)
    return None


def answer(session: Session, ref: Referral, outcome: str, note: str) -> Referral:
    ref.outcome, ref.note = outcome, note.strip()[:200]
    ref.status, ref.answered_at, ref.heard_at = "answered", utcnow(), None
    session.add(ref)
    return ref


def reply_body(ref: Referral, b: Beneficiary, lang: str) -> str:
    """"Bring Lakshmi to the PHC. Note: …" in her language; the note is read as written."""
    t = rb.T[lang]["referral"]
    body = t[ref.outcome].format(name=rb.in_script(b.name_native, b.name_latin, lang))
    body = body[:1].upper() + body[1:]
    return body + (" " + t["note"].format(note=ref.note) if ref.note else "")


def reply_text(ref: Referral, b: Beneficiary, lang: str) -> str:
    """The spoken form: "Reply from the ANM: bring Lakshmi to the PHC." """
    t = rb.T[lang]["referral"]
    body = t[ref.outcome].format(name=rb.in_script(b.name_native, b.name_latin, lang))
    return t["from"] + " " + body + (" " + t["note"].format(note=ref.note) if ref.note else "")


def replies(session: Session, lang: str) -> list[dict]:
    """Answered referrals she has not heard yet, newest first (Today shows them on top)."""
    rows = session.exec(
        select(Referral, Beneficiary).join(Beneficiary, Beneficiary.id == Referral.beneficiary_id)
        .where(Referral.status == "answered", Referral.heard_at == None)  # noqa: E711
        .order_by(Referral.answered_at.desc())
    ).all()
    return [row(r, b, lang) for r, b in rows]


def latest_answers(session: Session, lang: str, limit: int = 3) -> list[dict]:
    """"What did the ANM say?": the newest answers, heard or not."""
    rows = session.exec(
        select(Referral, Beneficiary).join(Beneficiary, Beneficiary.id == Referral.beneficiary_id)
        .where(Referral.status == "answered").order_by(Referral.answered_at.desc()).limit(limit)
    ).all()
    return [row(r, b, lang) for r, b in rows]


def row(r: Referral, b: Beneficiary, lang: str) -> dict:
    shown = rb.person_display(b.name_native, b.name_latin, b.relation_type, b.relation_name_native, b.relation_name, lang)
    return {
        "id": r.id, "beneficiary_id": b.id, "visit_id": r.visit_id, "status": r.status, "outcome": r.outcome,
        "note": r.note, "reasons": list(r.reasons or []), "created_at": r.created_at, "answered_at": r.answered_at,
        "heard_at": r.heard_at, "name_native": b.name_native, "name_latin": b.name_latin, **shown,
        "text": reply_text(r, b, lang) if r.outcome else "",  # spoken
        "body": reply_body(r, b, lang) if r.outcome else "",  # shown under "ANM replied"
    }


def reply_minutes(session: Session) -> int | None:
    """Median minutes from referral to the ANM's answer."""
    naive = lambda d: d.replace(tzinfo=None)  # noqa: E731  (SQLite reads back naive UTC)
    mins = [(naive(r.answered_at) - naive(r.created_at)).total_seconds() / 60
            for r in session.exec(select(Referral).where(Referral.answered_at != None)).all()  # noqa: E711
            if isinstance(r.answered_at, datetime)]
    return round(median(mins)) if mins else None


def mark_heard(session: Session, ref_id: int) -> None:
    ref = session.get(Referral, ref_id)
    if ref and not ref.heard_at:
        ref.heard_at = utcnow()
        session.add(ref)
        session.commit()
