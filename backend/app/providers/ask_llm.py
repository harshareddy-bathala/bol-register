"""Free questions about her register ("Lakshmi's last BP?", "who is in month 8?",
"how many visits this week?"), answered by Sarvam's chat model.

The model sees only a compact copy of her register (app/ask_data.py) and is
told to answer from it alone, briefly, in her language, and never to give
medical advice. It names the people it talks about by id; ids it did not get
from the register are dropped. Any failure -> the caller uses the rule answers.
"""

from __future__ import annotations

import json
import re

from ..config import sarvam_llm_model
from .. import readback as rb
from ..ask_data import RECENT_VISITS
from .llm import json_with_retry
from .sarvam import ProviderError, client, failed, request_options

TIMEOUT_S = 10

LANGS = {"te": "Telugu", "hi": "Hindi", "ta": "Tamil", "kn": "Kannada", "ml": "Malayalam", "en": "English"}

SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["answer", "person_ids"],
    "properties": {
        "answer": {"type": "string"},
        "person_ids": {"type": "array", "items": {"type": "integer"}},
    },
}

PROMPT = """You are the voice assistant inside Bol-Register, the visit register of an ASHA health worker in India.
She asks a question about her own register. Answer ONLY from the register data below (JSON). Today is {today}.

Rules:
- Answer in {language}, in its own script, the way she speaks (English words like BP, checkup, tablets are fine).
- At most two short sentences: the answer is read aloud and must take under 10 seconds.
- Write each person's name exactly as "name" gives it. If two people share a name, add their "relation".
  If she names someone who matches more than one person and does not say which, answer for each of them.
- Numbers as digits; BP like 130/90. Copy every date exactly as the register writes it (YYYY-MM-DD): the app
  reads it out as a day and month in her language.
- Say visit kinds in plain words: anc = pregnancy checkup, pnc = check after delivery, newborn = baby visit,
  immunisation = vaccination.
- The register is complete: if nobody matches (e.g. nobody was refused tablets), say nobody; that is an answer.
  Only if the register has no such information at all, say so. Never guess or invent people, visits or numbers.
- Never diagnose and never suggest medicines or treatment. For health advice, tell her to ask the ANM or the doctor.
- Questions not about her register or her work: say you can only answer about her register.
- person_ids: the "id" of each person the answer is about (at most 6), most important first; [] if none.

Field notes: "now" holds each person's CURRENT values (latest month, latest BP, delivered); use it for any
question about the present, and recent_visits (newest first) only for history. "group" is pregnant / mother
(has delivered) / child / other. "people_by_group_and_village" lists everyone by group, then village: use it
for any "who is …" list, and "counts" for any "how many": never count by yourself. A list of more than 5
names is too long to say: give the count and the 5 most important (high risk first). "risk_reasons": bp_high = BP 140/90 or above; the rest are
danger signs (bleeding, swelling, severe_headache, blurred_vision, fits, reduced_fetal_movement). "open_due" are
visits still to make; days_overdue > 0 means late. "confirmed": false means she has not said yes to that visit yet.
"incentive_this_month" is her claim from confirmed visits (sample rates). "due_today" (overdue included) and "due_tomorrow" are
the houses she still has to visit: use them for any "today"/"tomorrow"/"what should I do" question.
"medicine_index" (IFA = iron tablets, Calcium, Td = injection), "danger_sign_index" and "latest_bp_highest_first"
cover ALL her visits, not just recent ones: for any "who got / who was not given / who had / highest or lowest BP"
question, take the names from these lists exactly (filter them by village, group or date if she asks), and never
build such a list from recent_visits. A person missing from a medicine's lists has no record of it.
"visit_counts" counts visits already done (saved) (recent_visits only shows the last {recent} per person).

Register:
{register}
"""


MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]


def local_months(text: str, cal: list[str] | dict) -> str:
    """'30 November' -> '30 నవంబర్': the model often keeps English month names."""
    for i, m in enumerate(MONTHS, start=1):
        name = cal[i] if isinstance(cal, list) and len(cal) > i else cal.get(str(i)) if isinstance(cal, dict) else None
        if name:
            text = re.sub(rf"\b{m}\b", name, text)
    return text


def scrub_ids(text: str) -> str:
    """Drop a sentence that reads out internal ids ("Her ID is 1.", "Their person ids are 1 and 7.")."""
    out = re.sub(r"[^.।]*\b(?:person[ _])?ids?\b[^.।]*\d[^.।]*[.।]?", "", text, flags=re.IGNORECASE).strip()
    return out or text


def local_dates(text: str, lang: str) -> str:
    """'2026-11-22' -> '22 November' / 'నవంబర్ 22'."""
    return re.sub(r"\b(\d{4}-\d{2}-\d{2})\b", lambda m: rb.format_date(m.group(1), lang), text)


def ask(question: str, lang: str, register: dict, means: list[int] | None = None,
        namesakes: list[int] | None = None) -> tuple[str, list[int]]:
    """(answer, person ids) from the model. Raises KeyNotSet or ProviderError.
    The name matcher's verdict is passed on: `means` = the one person she named (she said whose wife),
    `namesakes` = everyone a bare name could mean."""
    c = client()
    if namesakes:
        question += f"\n(Note: the name in this question matches more than one person, ids {namesakes}. Answer for each.)"
    elif means:
        question += f"\n(Note: she means only the person with id {means[0]}.)"
    system = PROMPT.format(today=register["today"], language=LANGS.get(lang, "English"), recent=RECENT_VISITS,
                           register=json.dumps(register, ensure_ascii=False, separators=(",", ":")))
    model = sarvam_llm_model()
    extra = {} if model.endswith("-conversations") else {"reasoning_effort": "low"}

    def call() -> str:
        try:
            res = c.chat.completions(
                model=model,
                messages=[{"role": "system", "content": system}, {"role": "user", "content": question}],
                response_format={"type": "json_schema", "json_schema": {"name": "answer", "schema": SCHEMA, "strict": True}},
                temperature=0, max_tokens=600, request_options=request_options(TIMEOUT_S), **extra,
            )
            return res.choices[0].message.content or ""
        except Exception as err:
            raise failed("llm", err) from err

    data = json_with_retry(call)
    answer = data.get("answer")
    if not isinstance(answer, str) or not answer.strip():
        raise ProviderError("empty_answer")
    known = {p["id"] for p in register["people"]}
    ids = [i for i in data.get("person_ids") or [] if isinstance(i, int) and i in known]
    answer = local_dates(scrub_ids(answer), lang)
    if lang != "en":
        answer = local_months(answer, rb.T[lang]["cal"])
    return answer.strip(), list(dict.fromkeys(ids))[:6]
