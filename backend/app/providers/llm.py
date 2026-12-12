"""LLM visit extraction with Sarvam's chat model (sarvam-105b), strict JSON schema.

The model only proposes values. parser/llm_merge.py keeps a value only if
its source words really occur in the transcript, then runs the same checks
as the rule-based parser. Any failure here -> the caller uses the rules.
"""

from __future__ import annotations

import json
from datetime import date

from ..config import sarvam_llm_model
from .sarvam import ProviderError, charge, client, failed, request_options

TIMEOUT_S = 8  # slower than this, the rule-based result is used instead

SIGNS = ["bleeding", "swelling", "severe_headache", "blurred_vision", "fits", "reduced_fetal_movement"]


def _nullable(t: str) -> dict:
    return {"type": [t, "null"]}


def _field(value_schema: dict) -> dict:
    return {
        "type": "object", "additionalProperties": False, "required": ["value", "source_text"],
        "properties": {"value": value_schema, "source_text": _nullable("string")},
    }


SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["person_name", "relation", "pregnancy_month", "bp", "weight_kg", "hb",
                 "medicines", "danger_signs", "next_visit_date"],
    "properties": {
        "person_name": _field(_nullable("string")),
        "relation": {
            "type": "object", "additionalProperties": False, "required": ["type", "name", "source_text"],
            "properties": {
                "type": {"type": ["string", "null"], "enum": ["wife_of", "daughter_of", "mother_of", None]},
                "name": _nullable("string"), "source_text": _nullable("string"),
            },
        },
        "pregnancy_month": _field(_nullable("integer")),
        "bp": {
            "type": "object", "additionalProperties": False, "required": ["sys", "dia", "source_text"],
            "properties": {"sys": _nullable("integer"), "dia": _nullable("integer"), "source_text": _nullable("string")},
        },
        "weight_kg": _field(_nullable("number")),
        "hb": _field(_nullable("number")),
        "medicines": {"type": "array", "items": {
            "type": "object", "additionalProperties": False,
            "required": ["name", "quantity", "given", "source_text"],
            "properties": {
                "name": {"type": "string", "enum": ["IFA", "Calcium", "Td"]},
                "quantity": _nullable("integer"), "given": {"type": "boolean"}, "source_text": {"type": "string"},
            },
        }},
        "danger_signs": {"type": "array", "items": {
            "type": "object", "additionalProperties": False, "required": ["code", "source_text"],
            "properties": {"code": {"type": "string", "enum": SIGNS}, "source_text": {"type": "string"}},
        }},
        "next_visit_date": _field(_nullable("string")),
    },
}

PROMPT = """You turn an ASHA health worker's spoken home-visit note into structured fields.
The note may mix Telugu, Hindi, Tamil, Kannada, Malayalam and English, in any script.
Today is {today} ({weekday}).

Rules:
- Use ONLY what the note says. If something is not said, use null (or an empty list). Never guess or invent.
- source_text must be copied exactly, character for character, from the note: the words the value came from.
- person_name: the woman/child visited, without case endings (లక్ష్మికి -> లక్ష్మి, लक्ष्मी को -> लक्ष्मी). Keep her script.
- relation: only if said, e.g. "రమేష్ భార్య" -> wife_of, name "రమేష్".
- pregnancy_month: months pregnant (1-10).
- bp: systolic/diastolic, e.g. "నూట ముప్పై by తొంభై" -> 130 / 90.
- medicines: iron / IFA / red tablets -> IFA; calcium -> Calcium; TT or Td injection -> Td.
  given=false if she says it was not given or refused.
- danger_signs: only these codes: {signs}. Do not include a sign she says is absent.
- next_visit_date: ISO date YYYY-MM-DD, strictly after today. A day of the month alone ("20th") means
  its next occurrence after today; "tomorrow" = today + 1; "next week" = today + 7.
"""


def extract_raw(transcript: str, today: date) -> dict:
    """Ask the model for the fields. Raises KeyNotSet or ProviderError."""
    c = client()
    system = PROMPT.format(today=today.isoformat(), weekday=today.strftime("%A"), signs=", ".join(SIGNS))
    model = sarvam_llm_model()
    extra = {} if model.endswith("-conversations") else {"reasoning_effort": "low"}  # -conversations has none

    def call() -> str:
        try:
            res = c.chat.completions(
                model=model,
                messages=[{"role": "system", "content": system}, {"role": "user", "content": transcript}],
                response_format={"type": "json_schema", "json_schema": {"name": "visit", "schema": SCHEMA, "strict": True}},
                temperature=0.2, max_tokens=1500, request_options=request_options(TIMEOUT_S), **extra,
            )
            return res.choices[0].message.content or ""
        except Exception as err:
            raise failed("llm", err) from err

    return json_with_retry(call)


def json_with_retry(call) -> dict:
    """The model now and then returns broken JSON (seen ~1 in 3 on 29 Nov): ask once more
    (about a second) before the caller falls back. Network errors are not retried."""
    try:
        return parse_json(call())
    except ProviderError as err:
        if str(err) != "bad_json":
            raise
    charge()  # the retry is a second call: it counts against the budget too
    return parse_json(call())


def parse_json(content: str) -> dict:
    text = content.strip()
    if text.startswith("```"):  # tolerate a fenced block
        text = text.strip("`").removeprefix("json").strip()
    try:
        data = json.loads(text)
    except json.JSONDecodeError as err:
        raise ProviderError("bad_json") from err
    if not isinstance(data, dict):
        raise ProviderError("bad_json")
    return data
