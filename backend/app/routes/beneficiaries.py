"""Beneficiaries: list, create (a new person spoken at the doorstep) and one person's timeline."""

from datetime import date
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import Session, func, select

from .. import dictionary
from ..db import get_session
from ..models import AshaProfile, Beneficiary, DueItem, NameAlias, Visit
from ..parser.names import MATCH_THRESHOLD, display_latin, phonetic_key, score
from ..parser.text import prepare, tokenize
from ..readback import person_display
from ..timeutil import today as ist_today

router = APIRouter(prefix="/api", tags=["beneficiaries"])
MAX_PEOPLE = 300  # per register (each sandbox): keeps name matching fast and the disk small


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
def list_beneficiaries(lang: str = "te", session: Session = Depends(get_session)) -> list[dict]:
    """Everyone she looks after, for the People list: each record plus her last
    visit date, the latest pregnancy month said, the next open due date, and
    her name and relation in `lang` (name_display, relation_display)."""
    return person_rows(session, lang)


def person_rows(session: Session, lang: str, ids: list[int] | None = None) -> list[dict]:
    """People-list rows; with `ids`, only those people, in that order (Ask answers)."""
    people = session.exec(select(Beneficiary).order_by(Beneficiary.name_latin)).all()
    if ids is not None:
        by_id = {b.id: b for b in people}
        people = [by_id[i] for i in ids if i in by_id]
    last: dict[int, Visit] = {}
    said: dict[int, tuple[int, date]] = {}
    today = ist_today()
    for v in session.exec(select(Visit).order_by(Visit.visit_date, Visit.id)).all():
        last[v.beneficiary_id] = v  # ascending, so the last one wins
        if v.pregnancy_month:
            said[v.beneficiary_id] = (v.pregnancy_month, v.visit_date)  # the last month she said
    next_due: dict[int, DueItem] = {}
    for d in session.exec(select(DueItem).where(DueItem.done == False).order_by(DueItem.due_date.desc())).all():  # noqa: E712
        next_due[d.beneficiary_id] = d  # descending, so the earliest wins
    out = []
    for b in people:
        v = last.get(b.id)
        d = next_due.get(b.id)
        # The month now: the last one said, moved on by the months since (same as the Ask answers).
        m, on = said.get(b.id) or (b.pregnancy_month_at_registration, b.registered_on)
        month = min(10, m + round(max(0, (today - (on or today)).days) / 30.4)) if m else None
        if b.category != "pregnant":  # a mother or child: the month last said, not moved on
            month = m
        out.append({
            **b.model_dump(),
            # Recomputed from the name, so it always follows the current matching rules.
            "phonetic_key": phonetic_key(b.name_latin),
            "last_visit": v.visit_date.isoformat() if v else None,
            "pregnancy_month": month,
            "next_due": d.due_date.isoformat() if d else None,
            "next_due_kind": d.kind if d else None,
            **_shown(b, lang),
        })
    return out


def _shown(b: Beneficiary, lang: str) -> dict:
    return person_display(b.name_native, b.name_latin, b.relation_type, b.relation_name_native, b.relation_name, lang)


@router.get("/beneficiaries/search")
def search_beneficiaries(q: str = "", session: Session = Depends(get_session)) -> dict:
    """People whose name sounds like `q`, in any script: "laxmi", "Lakshmee" and
    "लक्ष्मी" all find both Lakshmis. A typed prefix ("lak") also counts, so the
    list narrows while she types. A husband's name ("Ramesh") finds his wife.

    -> {q, ids: [best first], results: [{id, score, match: "name" | "relation"}]}
    """
    words = [t.norm for t in tokenize(prepare(q[:80])) if not t.is_digit]
    if not words:
        return {"q": q, "ids": [], "results": []}
    aliases: dict[int, list[str]] = {}
    for a in session.exec(select(NameAlias)).all():
        aliases.setdefault(a.beneficiary_id, []).append(a.heard_key)
    results = []
    for b in session.exec(select(Beneficiary)).all():
        keys = [phonetic_key(b.name_latin), phonetic_key(b.name_native)] + aliases.get(b.id, [])
        name = max(_word_score(w, k) for w in words for k in keys if k)
        rel_key = phonetic_key(b.relation_name) if b.relation_name else ""
        rel = max((_word_score(w, rel_key) for w in words), default=0) - 5 if rel_key else 0
        best, match = (name, "name") if name >= rel else (rel, "relation")
        if best >= MATCH_THRESHOLD:
            results.append({"id": b.id, "score": best, "match": match})
    results.sort(key=lambda r: (-r["score"], r["id"]))
    return {"q": q, "ids": [r["id"] for r in results], "results": results}


def _word_score(word: str, key: str) -> int:
    """Phonetic similarity (0-100); a prefix of 3+ letters of the key scores 85."""
    s = score(word, key)
    wkey = phonetic_key(word)
    if len(wkey) >= 3 and key.startswith(wkey):
        s = max(s, 85)
    return s


@router.post("/beneficiaries", status_code=201)
def create_beneficiary(body: BeneficiaryIn, session: Session = Depends(get_session)) -> Beneficiary:
    if session.exec(select(func.count(Beneficiary.id))).one() >= MAX_PEOPLE:
        raise HTTPException(422, detail={"error": "register_full"})
    name_native = body.name_native.strip()
    if not name_native:
        raise HTTPException(422, detail={"error": "missing_name"})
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
def get_beneficiary(beneficiary_id: int, lang: str = "te", session: Session = Depends(get_session)) -> dict:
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
    return {"beneficiary": {**person.model_dump(), **_shown(person, lang)}, "visits": list(visits), "due_items": list(due)}


@router.get("/dictionary")
def get_dictionary(session: Session = Depends(get_session)) -> list[dict]:
    """Names she taught the app: how a name was heard -> who she meant."""
    return dictionary.entries(session)
