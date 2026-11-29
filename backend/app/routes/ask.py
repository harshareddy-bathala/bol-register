"""POST /api/ask — any question about her register, spoken or typed.

- "రేపు ఎవరి ఇంటికి వెళ్లాలి?", "who is due today?" and "my incentive?" are
  answered by rules, instantly and the same way every time.
- Anything else ("Lakshmi's last BP?", "who is in month 8?", "how many visits
  this week?") goes to Sarvam's LLM with a copy of her register as its only
  source (providers/ask_llm.py), when the key is set.
- No key, or the LLM fails: rule answers for high risk and for one named
  person, else a hint of what she can ask. Answers come only from the database.

Privacy: questions are never logged.
"""

from datetime import timedelta

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlmodel import Session

from .. import readback as rb
from ..ask import answer_text, help_text
from ..ask_data import high_risk_answer, person_answer, register
from ..config import llm_key_set
from ..db import get_session
from ..incentive import claim
from ..parser.intents import _has_phrase, detect
from ..parser.names import match_person
from ..parser.text import original, phrases, prepare, tokenize, using_languages
from ..providers import ask_llm
from ..providers.sarvam import KeyNotSet, ProviderError
from ..timeutil import today as ist_today
from .beneficiaries import person_rows
from .parse import people_from_db
from .today import due_list

router = APIRouter(prefix="/api", tags=["ask"])

# Words that make a "today"/"tomorrow" question about something other than the due list.
RISK_WORDS = ("risk", "high risk", "danger", "రిస్క్", "ప్రమాదం", "रिस्क", "खतरा", "ரிஸ்க்", "ರಿಸ್ಕ್", "റിസ്ക്")
COUNT_WORDS = ("how many", "how much", "ఎంత మంది", "ఎన్ని", "कितने", "कितनी", "कितना", "எத்தனை", "ಎಷ್ಟು", "എത്ര")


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


def _reply(intent: str, answer: str, by: str, items=(), people=(), day=None, date=None, **extra) -> dict:
    return {"intent": intent, "day": day, "date": date, "answer_text": answer, "answered_by": by,
            "items": list(items), "people": list(people), **extra}


@router.post("/ask")
def post_ask(body: AskIn, session: Session = Depends(get_session)) -> dict:
    lang = rb.lang_of(body.language)
    today = ist_today()
    with using_languages([lang] + body.languages):
        tokens = tokenize(prepare(body.transcript), original(body.transcript))
        intent = detect(tokens).intent
        named = match_person(tokens, people_from_db(session), set())
        risky = _has_phrase(tokens, *RISK_WORDS)
        # A question about a person, a value or a count is not the plain due list.
        topical = (named.status in ("matched", "ambiguous") or risky or _has_phrase(tokens, *COUNT_WORDS)
                   or bool(phrases("terms", "bp", "month", "pregnancy", "weight", "hb", "tablet").find_all(tokens))
                   or bool(phrases("medicines").find_all(tokens)) or bool(phrases("danger_signs").find_all(tokens)))

    if intent == "ask_incentive":
        c = claim(session, today.strftime("%Y-%m"))
        return _reply(intent, incentive_text(c, lang), "rules", claim=c)
    if intent in ("ask_today", "ask_tomorrow") and not topical:
        return _due(session, intent, lang)

    if body.transcript.strip() and llm_key_set():
        try:
            ids = [p.id for p, _ in named.candidates]
            answer, ids = ask_llm.ask(body.transcript.strip(), lang, register(session, today, lang),
                                      means=ids if named.status == "matched" else None,
                                      namesakes=ids if named.status == "ambiguous" else None)
            return _reply("question", answer, "llm", people=person_rows(session, lang, ids))
        except (KeyNotSet, ProviderError):
            pass  # the rules below answer what they can

    if named.status in ("matched", "ambiguous") and not risky:
        ids = [p.id for p, _ in named.candidates]
        return _reply("question", person_answer(session, ids, lang), "rules", people=person_rows(session, lang, ids[:2]))
    if risky:
        answer, ids = high_risk_answer(session, lang)
        return _reply("question", answer, "rules", people=person_rows(session, lang, ids))
    if intent in ("ask_today", "ask_tomorrow"):  # topical, but without the LLM the due list is the best answer
        return _due(session, intent, lang)
    return _reply("unclear", help_text(lang), "rules")


def _due(session: Session, intent: str, lang: str) -> dict:
    """Today's (incl. overdue) or tomorrow's houses, high risk first."""
    day = "today" if intent == "ask_today" else "tomorrow"
    date = ist_today() + timedelta(days=0 if day == "today" else 1)
    items = due_list(session, date, exact=day == "tomorrow", lang=lang)
    items.sort(key=lambda i: (not i.high_risk, not i.overdue, i.name_latin))
    return _reply(intent, answer_text(day, items, lang), "rules", [i.model_dump() for i in items], day=day, date=date)
