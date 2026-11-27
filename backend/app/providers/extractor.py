"""VisitExtractor: rule-based parser by default; Sarvam LLM when a key is set.

The LLM only handles a new visit (no open card). Answers on the card
(yes / no / "కాదు, BP ...", a name, a re-asked field) stay with the rules:
they are short, must be instant, and the rules handle them well.
Any LLM failure returns the rule-based result, marked with `fallback`.
"""

from __future__ import annotations

import logging
from datetime import date

from .. import readback as rb
from ..config import sarvam_key_set
from ..parser.llm_merge import merge
from ..parser.names import Person
from ..parser.parse import Context, ParseResult, parse
from ..parser.text import using_languages
from . import llm
from .status import IMPLEMENTED

log = logging.getLogger("bol_register.extractor")


def extract_visit(
    transcript: str, language: str, people: list[Person], today: date,
    languages: list[str] | None = None, context: Context | None = None,
) -> ParseResult:
    rules = parse(transcript, language, people, today, languages=languages, context=context)
    use_llm = (
        sarvam_key_set() and IMPLEMENTED["llm"] and context is None
        and rules.intent in ("visit", "unclear")
        and not any(i["code"] == "empty_transcript" for i in rules.issues)
    )
    if not use_llm:
        return rules
    lang = rb.lang_of(language)
    try:
        raw = llm.extract_raw(transcript, today)
        with using_languages([lang] + list(languages or [])):
            return merge(rules, raw, transcript, lang, people, today)
    except Exception as err:  # KeyNotSet, ProviderError or a bug in the merge: never crash the visit
        log.warning("LLM extractor fell back to rules (%s)", type(err).__name__)  # no content logged
        rules.fallback = "llm_failed"
        return rules
