"""Free questions in two small LLM steps around an exact database step (12 Dec).

1. plan():   the LLM turns her question (any wording, 6 languages) into filters: village, group,
             medicines given / not given / refused, danger signs, a date range, overdue, due dates,
             pregnancy month, risk, named people. It never sees the visits, so it cannot count wrong.
2. ask_select.run(): our code finds exactly the people who match.
3. phrase(): the LLM answers in her language from ONLY those people; ids it was not given are dropped.

Live checks showed the one-step answer (whole register in the prompt) inventing and missing names when
it had to filter or count ("who got iron this month?"). Questions with no filter still use that path.
"""

from __future__ import annotations

import json
import re
import unicodedata
from datetime import date

from sqlmodel import Session, select

from .. import ask_select
from .. import readback as rb
from ..config import sarvam_llm_model
from ..models import Beneficiary
from .ask_llm import LANGS, SCHEMA, local_dates, local_months, scrub_ids
from .llm import json_with_retry
from .sarvam import ProviderError, client, failed, request_options

TIMEOUT_S = 10
S, I, B = {"type": "string"}, {"type": "integer"}, {"type": "boolean"}
PLAN_SCHEMA = {
    "type": "object", "additionalProperties": False, "required": list(ask_select.EMPTY),
    "properties": {
        "village": S, "group": S, "high_risk": S, "person_ids": {"type": "array", "items": I}, "pregnancy_month": I,
        "got_all": {"type": "array", "items": S}, "got_none": {"type": "array", "items": S},
        "refused": {"type": "array", "items": S}, "signs": {"type": "array", "items": S},
        "visit_from": S, "visit_to": S, "visited_in_range": B, "overdue": B, "due_from": S, "due_to": S,
        "no_signs": {"type": "array", "items": S}, "bp_sys_min": I, "bp_dia_min": I, "month_min": I, "unknown_name": S,
    },
}

PLAN = """You turn an ASHA health worker's question about her visit register into search filters. Today is {today}.
Do not answer the question. Fill every field; use "" / [] / 0 / false for a filter she did not ask for.

- village: one of {villages}, only if she names a village (in any script), else "".
- group: "pregnant", "child", "mother" ONLY for women who have delivered ("new mothers", "after delivery"),
  else "". "mothers", "women", "ladies" in general mean everyone: "".
- high_risk: "yes" if she asks about high-risk people, "no" for not high risk, else "".
- person_ids: ids of the people she names (from the list below; all namesakes if she does not say whose wife), else [].
- pregnancy_month: the month if she asks who is in month N of pregnancy, else 0.
- got_all: medicines that must have been GIVEN: "IFA" (iron, iron folic acid, red tablets), "Calcium", "Td" (injection).
  "both iron and calcium" = ["IFA","Calcium"]. "tablets" in general = ["IFA","Calcium"] for got_none / refused.
- got_none: medicines NOT received at all ("who did not get iron", "who has no calcium").
- refused: medicines recorded as refused / not given / out of stock.
- signs: danger signs she asks about: bleeding, swelling, severe_headache, blurred_vision, fits, reduced_fetal_movement.
- no_signs: danger signs she asks who did NOT have ("who has no swelling").
- bp_sys_min / bp_dia_min: "BP above 140" -> bp_sys_min 140; "BP 140/90 or more" -> 140 and 90; else 0.
- month_min: "7th month or more" -> 7; "who will deliver soon" -> 8; else 0.
- unknown_name: a person's name she asks about that is NOT in the people list below (as she said it), else "".
- visit_from / visit_to: ISO dates limiting WHICH VISITS count, when she gives a time for the visits or medicines
  ("this month" = 1st of this month to today, "last week" = the 7 days before today, "today" = today, "in November").
- visited_in_range: true for "who did I visit (today / this week / …)".
- overdue: true for "who is overdue / late / missed".
- due_from / due_to: ISO dates for "who is due on Monday / day after tomorrow / this week" (houses to visit).

Examples (today 2026-12-12, Saturday):
"who got iron this month?" -> got_all ["IFA"], visit_from "2026-12-01", visit_to "2026-12-12"
"who did not get calcium?" -> got_none ["Calcium"]
"did anyone refuse tablets?" -> refused ["IFA","Calcium"]
"which pregnant women in Gonipeta had swelling?" -> group "pregnant", village "Gonipeta", signs ["swelling"]
"who did I visit last week?" -> visited_in_range true, visit_from "2026-12-05", visit_to "2026-12-11"
"who is due on Monday?" -> due_from "2026-12-14", due_to "2026-12-14"
"how many high risk women in Rapthadu?" -> high_risk "yes", village "Rapthadu"
"what was Padma's last BP?" -> person_ids [Padma's id]
"how many visits did I do this month?" -> all empty (not about choosing people)
"who did not have swelling?" -> no_signs ["swelling"]
"whose BP is above 140?" -> bp_sys_min 140
"did Meena get iron?" (no Meena in the list) -> unknown_name "Meena"

People (id: name, relation, village): {people}
"""

LIST = """- 2 or more people: start with the number {n} as digits. Up to 8 people: then name every one of them.
  More than 8: then the first 6 names in order.
- When you name 2 or more people, add no other facts about them unless her question asks for a value
  (a BP, a date, a month): every one of them matches the search, so never say one of them did not."""
ONE = """- One person matches: answer her question in one full sentence that names her (no number, no list)."""
NAMED = """- She asked about the person or people she named: answer her question for EACH of them from their facts
  (e.g. the BP of each), in the order given. If a fact is not in the register, say so."""

PHRASE = """You are the voice assistant inside Bol-Register, the visit register of an ASHA health worker in India.
Today is {today}. The register itself searched for: {searched}.
It found EXACTLY {n} people, listed below with their facts. Every one of them matches and nobody else does:
do not add, drop or re-check anyone; answer her question by naming them (or saying nobody, if {n} is 0).

Rules:
- Answer her question in {language}, in its own script, the way she speaks (English words like BP, tablets are fine).
- At most two short sentences, read aloud in under 10 seconds.
- If the list is empty, say that nobody matches (e.g. "Nobody got calcium this month."). That is an answer.
{shape}
- For what a person was given or had, use her "in_short" (all her visits counted), not only her latest visit.
- Write each person exactly as their "label". Never mention ids, field names or JSON.
- Numbers as digits; BP like 130/90. Copy every date exactly as written in the facts (YYYY-MM-DD): the app
  reads it out as a day and month in her language.
- Never diagnose and never suggest medicines or treatment.
- person_ids: the "id" of each person you mention, in order (at most 6).

People found: {people}
"""


def _call(system: str, user: str, schema: dict, name: str) -> dict:
    c = client()
    model = sarvam_llm_model()
    extra = {} if model.endswith("-conversations") else {"reasoning_effort": "low"}

    def call() -> str:
        try:
            res = c.chat.completions(
                model=model, messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
                response_format={"type": "json_schema", "json_schema": {"name": name, "schema": schema, "strict": True}},
                temperature=0, max_tokens=600, request_options=request_options(TIMEOUT_S), **extra,
            )
            return res.choices[0].message.content or ""
        except Exception as err:
            raise failed("llm", err) from err

    return json_with_retry(call)


def plan(session: Session, question: str, today: date, means: list[int] | None, namesakes: list[int] | None) -> dict:
    """Filters for her question, cleaned. The name matcher's verdict wins over the model's for named people."""
    people = session.exec(select(Beneficiary)).all()
    villages = {b.village for b in people if b.village}
    listing = "; ".join(f"{b.id}: {b.name_latin}, {b.relation_type.replace('_', ' ')} {b.relation_name}, {b.village}"
                        for b in people[:300])
    system = PLAN.format(today=f"{today.isoformat()} ({today:%A})", villages=sorted(villages), people=listing)
    raw = _call(system, question, PLAN_SCHEMA, "filters")
    p = ask_select.clean(raw, villages, {b.id for b in people}, today)
    if means:
        p["person_ids"] = means[:1]
    elif namesakes:  # she did not say whose wife: every namesake
        p["person_ids"] = list(namesakes)
    if means or namesakes or not said_in(p["unknown_name"], question):
        # Our name matcher found her, or the "name" is not words she said (the model once put its own
        # notes there): never answer "… is not in the register" then.
        p["unknown_name"] = ""
    if p["person_ids"]:
        # About named people: select them only, and answer from all their facts ("did Padma get iron?" ->
        # "No, …"), instead of filtering them away and saying "nobody".
        keep = {k: p[k] for k in ("person_ids", "visit_from", "visit_to")}
        p = dict(ask_select.EMPTY, **keep)
    return p


def repair(p: dict, meds: set[str], signs: set[str], village: str, negated: bool) -> dict:
    """Add what our parser heard and the model's filters left out: a medicine (as not given when she said
    "not"), a danger sign, the village. Used after the model missed it twice."""
    p = {k: (list(v) if isinstance(v, list) else v) for k, v in p.items()}
    have = set(p["got_all"]) | set(p["got_none"]) | set(p["refused"])
    for m in sorted(meds - have):
        p["got_none" if negated else "got_all"].append(m)
    p["no_signs" if negated else "signs"] += sorted(signs - set(p["signs"]) - set(p["no_signs"]))
    if village and not p["village"]:
        p["village"] = village
    return p


def plain_list(session: Session, lang: str, today: date, p: dict) -> tuple[str, list[int]] | None:
    """The exact people found, read out as a number and names: used when the wording step fails."""
    found = ask_select.run(session, p, today)
    if not found:
        return None
    labels = [row["label"] for row in ask_select.evidence(session, found, p, today, lang)]
    return (f"{len(labels)}: " if len(labels) > 1 else "") + ", ".join(labels) + ".", [b.id for b in found][:6]


def said_in(name: str, question: str) -> bool:
    """A name of 1-3 plain words that she actually said."""
    words = name.split()
    # Letters and the vowel signs of Indian scripts (Unicode L* and M*), nothing else.
    return (0 < len(words) <= 3 and all(unicodedata.category(c)[0] in "LM" for w in words for c in w)
            and name.lower() in question.lower())


def not_in_register(question: str, lang: str, name: str) -> str:
    """"Meena is not in the register." in her language (no model call in English)."""
    sentence = f"{name} is not in the register."
    if lang == "en":
        return sentence
    data = _call(NOBODY.format(language=LANGS.get(lang, "English"), sentence=sentence), question, NOBODY_SCHEMA, "nobody")
    answer = data.get("answer")
    if not isinstance(answer, str) or not answer.strip():
        raise ProviderError("empty_answer")
    return answer.strip()


def agrees(p: dict, meds: set[str], signs: set[str], village: bool) -> bool:
    """Our parser's check on the model's filters: every medicine and danger sign she said, and a village if she
    named one, must be in them. A filter the model dropped would give a wrong list, so it is never used."""
    named = p["person_ids"]
    got = set(p["got_all"]) | set(p["got_none"]) | set(p["refused"])
    return (bool(p["unknown_name"]) or named or meds <= got) and (named or bool(p["unknown_name"])
            or signs <= set(p["signs"]) | set(p["no_signs"])) and (named or not village or bool(p["village"]))


def phrase(session: Session, question: str, lang: str, today: date, p: dict) -> tuple[str, list[int]]:
    found = ask_select.run(session, p, today)
    if not found:  # an empty answer is built from what was searched, never worded freely (it inverted meanings)
        return _nobody(question, lang, p), []
    facts = ask_select.evidence(session, found, p, today, lang)
    system = PHRASE.format(today=f"{today.isoformat()} ({today:%A})", n=len(found), language=LANGS.get(lang, "English"),
                           searched=ask_select.describe(p),
                           shape=(NAMED if p["person_ids"] else ONE if len(found) == 1 else LIST.format(n=len(found))),
                           people=json.dumps(facts, ensure_ascii=False, separators=(",", ":")))
    labels = [row["label"] for row in facts]
    for _ in range(2):  # the model sometimes drops a name from a list: one more try, then a plain list
        data = _call(system, question, SCHEMA, "answer")
        answer = data.get("answer")
        if not isinstance(answer, str) or not answer.strip():
            raise ProviderError("empty_answer")
        if not missing(answer, labels) and not FIELD.search(answer):
            break
    else:
        answer = f"{len(labels)}: {', '.join(labels)}."
    answer = FIELD.sub(lambda m: m.group(0).replace("_", " "), answer)  # never read a field name out
    head = f"{len(labels)} "
    if answer.startswith(head) and any(answer[len(head):].startswith(x.split(" (")[0]) for x in labels):
        answer = f"{len(labels)}: {answer[len(head):]}"  # "2 Lakshmi and Saritha" would sound like two Lakshmis
    if len(labels) > 1 and not p["person_ids"] and not re.search(rf"(?<!\d){len(labels)}(?!\d)", answer):
        answer = f"{len(labels)}: {answer}"  # "how many…?" must hear the number
    allowed = [b.id for b in found]
    ids = [i for i in data.get("person_ids") or [] if isinstance(i, int) and i in allowed] or allowed[:6]
    answer = scrub_ids(answer)
    answer = local_dates(answer, lang)
    if lang != "en":
        answer = local_months(answer, rb.T[lang]["cal"])
    return answer.strip(), list(dict.fromkeys(ids))[:6]


FIELD = re.compile(r"\b[a-z]+_[a-z_]+\b")  # a JSON field name such as in_short or open_due


def missing(answer: str, labels: list[str]) -> list[str]:
    """Names (without the relation) the answer leaves out. Long lists may be cut short ("and 4 more"): not checked."""
    if len(labels) > 8:
        return []
    return [x for x in labels if x.split(" (")[0] not in answer]


NOBODY = """Translate this sentence into {language}, in its own script, as an ASHA worker would say it
(English words like BP, tablets are fine). Keep its meaning exactly; do not add anything. Write dates as day and month.
Sentence: {sentence}"""
NOBODY_SCHEMA = {"type": "object", "additionalProperties": False, "required": ["answer"],
                 "properties": {"answer": {"type": "string"}}}


def _nobody(question: str, lang: str, p: dict) -> str:
    sentence = "Nobody matches: " + ask_select.describe(p) + "."
    sentence = local_dates(sentence, "en")
    if lang == "en":
        return sentence
    data = _call(NOBODY.format(language=LANGS.get(lang, "English"), sentence=sentence), question, NOBODY_SCHEMA, "nobody")
    answer = data.get("answer")
    if not isinstance(answer, str) or not answer.strip():
        raise ProviderError("empty_answer")
    return local_months(local_dates(answer.strip(), lang), rb.T[lang]["cal"])
