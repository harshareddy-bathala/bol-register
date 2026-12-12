"""POST /api/parse — transcript -> structured visit draft (nothing is saved here).

Privacy: transcripts are never logged.
"""

from typing import Annotated, Any, Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, StringConstraints
from sqlmodel import Session, select

from ..field_types import clean_fields
from ..db import get_session
from ..models import Beneficiary, NameAlias
from ..parser.names import Person, phonetic_key
from ..parser.parse import Context
from ..providers.extractor import extract_visit
from ..timeutil import today as ist_today

router = APIRouter(prefix="/api", tags=["parse"])


class ParseContext(BaseModel):
    fields: Optional[dict[str, Any]] = None
    beneficiary_id: Optional[int] = None
    expect: Optional[str] = Field(default=None, max_length=24)
    candidates: Optional[list[int]] = Field(default=None, max_length=10)  # namesakes being chosen between


class ParseIn(BaseModel):
    transcript: str = Field(default="", max_length=2000)
    language: str = Field(default="te", max_length=8)
    languages: list[Annotated[str, StringConstraints(max_length=8)]] = Field(default_factory=list, max_length=5)
    context: Optional[ParseContext] = None


def people_from_db(session: Session) -> list[Person]:
    aliases: dict[int, list[str]] = {}
    for a in session.exec(select(NameAlias)).all():
        aliases.setdefault(a.beneficiary_id, []).append(a.heard_key)
    return [
        Person(
            # Key recomputed from the name so matching rules can improve without a migration.
            id=b.id, name_native=b.name_native, name_latin=b.name_latin, phonetic_key=phonetic_key(b.name_latin),
            relation_type=b.relation_type, relation_name=b.relation_name,
            relation_name_native=b.relation_name_native, village=b.village, category=b.category,
            aliases=tuple(aliases.get(b.id, ())),
        )
        for b in session.exec(select(Beneficiary)).all()
    ]


@router.post("/parse")
def post_parse(body: ParseIn, session: Session = Depends(get_session)) -> dict:
    if body.context and body.context.fields:
        body.context.fields = clean_fields(body.context.fields)
    ctx = Context(**body.context.model_dump()) if body.context else None
    result = extract_visit(
        body.transcript, body.language, people_from_db(session), ist_today(),
        languages=body.languages, context=ctx,
    )
    return result.to_dict()
