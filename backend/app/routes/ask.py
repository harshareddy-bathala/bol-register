"""POST /api/ask — "రేపు ఎవరి ఇంటికి వెళ్లాలి?" -> spoken answer + the due cards.

Privacy: questions are never logged.
"""

from datetime import timedelta

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlmodel import Session

from .. import readback as rb
from ..ask import answer_text, help_text
from ..db import get_session
from ..incentive import claim
from ..parser.intents import detect
from ..parser.text import original, prepare, tokenize, using_languages
from ..timeutil import today as ist_today
from .today import due_list

router = APIRouter(prefix="/api", tags=["ask"])


class AskIn(BaseModel):
    transcript: str = Field(default="", max_length=500)
    language: str = "te"
    languages: list[str] = Field(default_factory=list, max_length=5)


def incentive_text(c: dict, lang: str) -> str:
    t = rb.T[lang]["ask"]
    text = t["incentive"].format(total=c["total"], visits=c["visits_counted"]) if c["total"] else t["incentive_none"]
    if c["unconfirmed"]:
        text += t["incentive_pending"].format(n=c["unconfirmed"])
    return text


@router.post("/ask")
def post_ask(body: AskIn, session: Session = Depends(get_session)) -> dict:
    lang = rb.lang_of(body.language)
    with using_languages([lang] + body.languages):
        intent = detect(tokenize(prepare(body.transcript), original(body.transcript))).intent
    today = ist_today()
    if intent == "ask_incentive":
        c = claim(session, today.strftime("%Y-%m"))
        return {"intent": intent, "day": None, "date": today, "answer_text": incentive_text(c, lang),
                "items": [], "claim": c}
    if intent == "ask_today":
        day, items = "today", due_list(session, today, lang=lang)
    elif intent == "ask_tomorrow":
        day, items = "tomorrow", due_list(session, today + timedelta(days=1), exact=True, lang=lang)
    else:
        return {"intent": "unclear", "day": None, "date": None, "answer_text": help_text(lang), "items": []}
    items.sort(key=lambda i: (not i.high_risk, not i.overdue, i.name_latin))
    date = today if day == "today" else today + timedelta(days=1)
    return {"intent": intent, "day": day, "date": date, "answer_text": answer_text(day, items, lang),
            "items": [i.model_dump() for i in items]}
