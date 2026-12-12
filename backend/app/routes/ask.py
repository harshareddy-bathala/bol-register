"""POST /api/ask — any question about her register, spoken or typed.

- "రేపు ఎవరి ఇంటికి వెళ్లాలి?", "who is due today?", "my incentive?", and (12 Dec)
  overdue, visited today, a date or this week, counts and "who is in month 8?"
  (app/ask_rules.py) are answered by rules, instantly and the same way every time.
- Anything else ("Lakshmi's last BP?", "who is in month 8?", "how many visits
  this week?") goes to Sarvam's LLM with a copy of her register as its only
  source (providers/ask_llm.py), when the key is set.
- No key, or the LLM fails: rule answers for high risk and for one named
  person, else a hint of what she can ask. Answers come only from the database.

Privacy: questions are never logged.
"""

from typing import Annotated
from datetime import timedelta

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, StringConstraints
from sqlmodel import Session

from .. import readback as rb
from ..ask import answer_text, help_text
from ..ask_data import high_risk_answer, person_answer, register
from ..ask_rules import item_answer, rule_answer, village_named
from .. import referrals
from ..config import llm_key_set
from ..db import get_session
from ..incentive import claim
from ..parser.intents import _has_phrase, detect
from ..parser.names import match_person
from ..parser.text import original, phrases, prepare, tokenize, using_languages
from .. import ask_select
from ..providers import ask_llm, ask_plan
from ..providers.sarvam import KeyNotSet, ProviderError
from ..timeutil import today as ist_today
from .beneficiaries import person_rows
from .parse import people_from_db
from .today import due_list

router = APIRouter(prefix="/api", tags=["ask"])

# Words that make a "today"/"tomorrow" question about something other than the due list.
RISK_WORDS = ("risk", "high risk", "danger", "రిస్క్", "ప్రమాదం", "रिस्क", "खतरा", "ரிஸ்க்", "ರಿಸ್ಕ್", "റിസ്ക്")
# Medicine or treatment advice: never answered, by rules or the LLM. She is sent to the ANM or doctor.
ADVICE_WORDS = ("should i give", "should she take", "should she get", "what medicine should", "which medicine should",
                "what medicine to give", "what to give", "what treatment", "how to treat", "dose", "dosage", "cure",
                "ఏ మందు ఇవ్వాలి", "ఏ మాత్ర ఇవ్వాలి", "ఏం ఇవ్వాలి", "ఏమి ఇవ్వాలి", "ఇవ్వాలా", "చికిత్స",
                "कौन सी दवा दूं", "कौन सी दवा देनी", "क्या दवा दूं", "क्या देना चाहिए", "दवा दूं", "दवाई दूं", "इलाज",
                "என்ன மருந்து கொடுக்க", "எந்த மருந்து கொடுக்க", "சிகிச்சை", "ಯಾವ ಔಷಧಿ ಕೊಡಬೇಕು", "ಚಿಕಿತ್ಸೆ",
                "എന്ത് മരുന്ന് കൊടുക്കണം", "ഏത് മരുന്ന് കൊടുക്കണം", "ചികിത്സ")
COUNT_WORDS = ("how many", "how much", "ఎంత మంది", "ఎన్ని", "कितने", "कितनी", "कितना", "எத்தனை", "ಎಷ್ಟು", "എത്ര")


class AskIn(BaseModel):
    transcript: str = Field(default="", max_length=500)
    language: str = Field(default="te", max_length=8)
    languages: list[Annotated[str, StringConstraints(max_length=8)]] = Field(default_factory=list, max_length=5)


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
        anm = bool(phrases("terms", "anm_reply").find_all(tokens))
        ruled = None if named.status in ("matched", "ambiguous") else rule_answer(session, tokens, today, lang)
        advice = _has_phrase(tokens, *ADVICE_WORDS)
        item = item_answer(session, tokens, named, lang)
        # The date/count/month rules answer only what they fully understand: a question that also names a
        # medicine, a danger sign or a village ("who in month 8 got calcium?") is not theirs.
        meds_said = {m.concept for m in phrases("medicines").find_all(tokens)}
        signs_said = {m.concept for m in phrases("danger_signs").find_all(tokens)} - {"not_a_sign"}
        village_said = village_named(session, tokens)
        negated = bool(phrases("terms", "negation").find_all(tokens))
        extra = bool(meds_said or signs_said or village_said)
        # A question about a person, a value or a count is not the plain due list.
        topical = (named.status in ("matched", "ambiguous") or risky or _has_phrase(tokens, *COUNT_WORDS)
                   or bool(phrases("terms", "bp", "month", "pregnancy", "weight", "hb", "tablet").find_all(tokens))
                   or bool(phrases("medicines").find_all(tokens)) or bool(phrases("danger_signs").find_all(tokens)))

    if intent == "ask_other" and anm:  # "what did the ANM say?": her replies, newest first
        rows = referrals.latest_answers(session, lang)
        for r in rows:
            if not r["heard_at"]:
                referrals.mark_heard(session, r["id"])
        text = " ".join(r["text"] for r in rows) or rb.T[lang]["referral"]["none"]
        return _reply("question", text, "rules", people=person_rows(session, lang, [r["beneficiary_id"] for r in rows]))
    if intent == "ask_incentive":
        c = claim(session, today.strftime("%Y-%m"))
        return _reply(intent, incentive_text(c, lang), "rules", claim=c)
    if intent in ("ask_today", "ask_tomorrow") and not topical and not ruled:  # plain "whose houses today?"
        return _due(session, intent, lang)
    if advice:  # the app records and flags; it never advises on medicines or treatment
        return _reply("advice", rb.T[lang]["ask"]["advice"], "rules")

    # With a key, every other question goes to the LLM: it understands the question, the database decides
    # who is in the answer (providers/ask_plan.py). The rules below are the fallback (no key, or a failure).
    if body.transcript.strip() and llm_key_set():
        q = body.transcript.strip()
        cands = [p.id for p, _ in named.candidates]
        means = cands if named.status == "matched" else None
        namesakes = cands if named.status == "ambiguous" else None
        filters = None
        try:
            for _ in range(2):  # the model is not always consistent: one more try if our parser disagrees
                filters = ask_plan.plan(session, q, today, means, namesakes)
                if ask_plan.agrees(filters, meds_said, signs_said, bool(village_said)):
                    break
            else:  # missed twice: add what the parser heard (a medicine, sign or village she said)
                filters = ask_plan.repair(filters, meds_said, signs_said, village_said, negated)
        except (KeyNotSet, ProviderError):
            filters = None
        if filters and filters["unknown_name"] and named.status not in ("matched", "ambiguous"):
            try:  # "did Meena get iron?": she is not in the register; never someone else's record
                return _reply("question", ask_plan.not_in_register(q, lang, filters["unknown_name"]), "llm")
            except (KeyNotSet, ProviderError):
                filters = None
        if filters and ask_select.is_filtered(filters):
            try:
                answer, ids = ask_plan.phrase(session, q, lang, today, filters)
                return _reply("question", answer, "llm", people=person_rows(session, lang, ids))
            except (KeyNotSet, ProviderError):
                listed = ask_plan.plain_list(session, lang, today, filters)  # the exact list, said plainly
                if listed:
                    return _reply("question", listed[0], "llm", people=person_rows(session, lang, listed[1]))
        # Not a question about choosing people (e.g. "how many visits this month?"): the one-step answer.
        # Never for a medicine / sign / village question the filters got wrong: that would guess a list.
        if not (meds_said or signs_said or village_said) and not (filters and ask_select.is_filtered(filters)):
            try:
                answer, ids = ask_llm.ask(q, lang, register(session, today, lang), means=means, namesakes=namesakes)
                return _reply("question", answer, "llm", people=person_rows(session, lang, ids))
            except (KeyNotSet, ProviderError):
                pass  # the rules below answer what they can

    if ruled and not risky and not extra:
        # Overdue, visited today, a date / this week, counts, month N: straight from the database.
        items = [i.model_dump() for i in ruled["items"]]
        return _reply("question", ruled["text"], "rules", items, people=person_rows(session, lang, ruled["ids"][:8]),
                      date=ruled["date"])
    if item:  # "who got calcium?", "did Padma get iron?": exact, from her visits
        return _reply("question", item["text"], "rules", people=person_rows(session, lang, item["ids"][:8]))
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
