"""Her personal dictionary (the Round 1 promise: "add every corrected word to her
personal dictionary and use it as a hint next time").

When a spoken name did not match anyone and she then says who she meant, the
way it was heard is saved as an alias of that person. Next time the same
sound matches her straight away (parser/names.py: person_score).
"""

from sqlmodel import Session, select

from .models import Beneficiary, NameAlias
from .parser.names import MATCH_THRESHOLD, phonetic_key, score, strip_suffixes


def learn(session: Session, person: Beneficiary, heard: str | None) -> NameAlias | None:
    """Remember `heard` as another way of saying `person`'s name, if it is new."""
    heard = (heard or "").strip()
    if not heard or len(heard) > 60:
        return None
    word = strip_suffixes(heard.split()[0])[-1] if heard.split() else heard  # లచ్చమ్మకి -> లచ్చమ్మ
    key = phonetic_key(word)
    if not key or score(word, phonetic_key(person.name_latin)) >= MATCH_THRESHOLD:
        return None  # it already matches her name: nothing to learn
    exists = session.exec(select(NameAlias).where(
        NameAlias.beneficiary_id == person.id, NameAlias.heard_key == key)).first()
    if exists:
        return None
    alias = NameAlias(beneficiary_id=person.id, heard=word, heard_key=key)
    session.add(alias)
    return alias


def entries(session: Session) -> list[dict]:
    people = {b.id: b for b in session.exec(select(Beneficiary)).all()}
    rows = session.exec(select(NameAlias).order_by(NameAlias.created_at.desc())).all()
    return [{
        "heard": a.heard, "beneficiary_id": a.beneficiary_id,
        "name_native": people[a.beneficiary_id].name_native, "name_latin": people[a.beneficiary_id].name_latin,
        "created_at": a.created_at,
    } for a in rows if a.beneficiary_id in people]
