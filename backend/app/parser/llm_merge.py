"""Merge the LLM's proposed fields with the rule-based result.

Policy (decided 27 Nov after live tests):
- The rules win wherever they found a field: they are deterministic, tested,
  and give tight "heard" spans. Live, the LLM once read "20వ తేదీ" as 30 Nov.
- The LLM fills only the fields the rules missed (messy or unusual phrasing).
- Never invent values: an LLM value is kept only if its source_text really
  occurs in the transcript. An LLM date is re-derived by the rules' date
  logic from those words when possible (LLM date arithmetic is unreliable).
- Then the same validation, name matching (against the database), risk rules
  and read-back as the rule-based parser run, so both extractors produce
  exactly the same response shape.
"""

from __future__ import annotations

import re
from datetime import date, timedelta
from typing import Any

from .. import readback as rb
from .extract import validate
from .fields import VISIT_FIELDS, Field, issue
from .names import Person, match_person
from .parse import ParseResult, _apply_person, _finish, _visit_type
from .dates import find_date
from .text import prepare, tokenize

LLM_CONFIDENCE = 0.85
_PUNCT = re.compile(r"[\s,.;:!?।()\"'“”‘’-]+")


def _norm(text: str) -> str:
    return _PUNCT.sub(" ", (text or "").casefold()).strip()


def _grounded(src: Any, transcript_norm: str) -> bool:
    return isinstance(src, str) and bool(_norm(src)) and _norm(src) in transcript_norm


def _num(v: Any) -> float | None:
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def llm_fields(raw: dict, transcript: str, today: date) -> tuple[dict[str, Field], list[dict]]:
    """Grounded visit fields from the LLM output, plus date issues."""
    t = _norm(transcript)
    out: dict[str, Field] = {}
    issues: list[dict] = []

    def simple(name: str, integer: bool = False):
        f = raw.get(name) or {}
        v = _num(f.get("value"))
        if v is not None and _grounded(f.get("source_text"), t):
            out[name] = Field(int(v) if integer and float(v).is_integer() else v, f["source_text"], LLM_CONFIDENCE)

    simple("pregnancy_month", integer=True)
    simple("weight_kg")
    simple("hb")

    bp = raw.get("bp") or {}
    sys_, dia = _num(bp.get("sys")), _num(bp.get("dia"))
    if sys_ is not None and _grounded(bp.get("source_text"), t):
        out["bp"] = Field({"sys": int(sys_), "dia": int(dia) if dia is not None else None}, bp["source_text"], LLM_CONFIDENCE)

    meds = [m for m in raw.get("medicines") or [] if isinstance(m, dict) and m.get("name") in ("IFA", "Calcium", "Td")
            and _grounded(m.get("source_text"), t)]
    if meds:
        value = [{"name": m["name"], "quantity": m.get("quantity") if _num(m.get("quantity")) else None,
                  "given": m.get("given") is not False} for m in meds]
        out["medicines"] = Field(value, " … ".join(m["source_text"] for m in meds), LLM_CONFIDENCE)

    signs = [s for s in raw.get("danger_signs") or [] if isinstance(s, dict) and _grounded(s.get("source_text"), t)]
    codes = list(dict.fromkeys(s["code"] for s in signs))
    if codes:
        out["danger_signs"] = Field(codes, " … ".join(s["source_text"] for s in signs), LLM_CONFIDENCE)

    nd = raw.get("next_visit_date") or {}
    if isinstance(nd.get("value"), str) and _grounded(nd.get("source_text"), t):
        try:
            d = date.fromisoformat(nd["value"])
        except ValueError:
            d = None
        src_tokens = tokenize(prepare(nd["source_text"]), nd["source_text"])
        hit = find_date(src_tokens, today, set(), expect=True)
        if hit and hit.value:  # the rules can read these words: trust their date, not the model's
            d = hit.value
        if d is None or d > today + timedelta(days=366):
            out["next_visit_date"] = Field(None, nd["source_text"], 0.5)
            issues.append(issue("date_invalid", "next_visit_date"))
        elif d <= today:
            out["next_visit_date"] = Field(None, nd["source_text"], 0.5)
            issues.append(issue("date_in_past", "next_visit_date"))
        else:
            out["next_visit_date"] = Field(d.isoformat(), nd["source_text"], LLM_CONFIDENCE)
    return out, issues


def merge(rules: ParseResult, raw: dict, transcript: str, lang: str, people: list[Person], today: date) -> ParseResult:
    if any(i["code"] == "second_person" for i in rules.issues):
        return rules  # two people in one sentence: the model sees both, so only the rules' cut is safe
    fields = {k: Field(**rules.fields[k]) for k in VISIT_FIELDS if k in rules.fields}
    issues = [i for i in rules.issues if i["field"] in fields]  # the rules' own checks on their fields
    proposed, llm_issues = llm_fields(raw, transcript, today)
    ds = proposed.get("danger_signs")
    if ds is not None and rules.denied_signs:  # "no bleeding": the rules saw the denial
        kept = [c for c in ds.value if c not in rules.denied_signs]
        if kept:
            proposed["danger_signs"] = Field(kept, ds.source_text, ds.confidence)
        else:
            proposed.pop("danger_signs")
    added = {k: f for k, f in proposed.items() if k not in fields}  # only gaps the rules left
    fields.update(added)
    issues += [i for i in llm_issues if i["field"] in added] + validate(added)

    res = ParseResult(intent="visit", language=lang, extractor="llm")
    out = {k: v.to_dict() for k, v in fields.items()}
    person_issue = _person(res, out, rules, raw, transcript, people, lang)
    pv = (out.get("person") or {}).get("value") or {}
    known_person = bool(pv.get("beneficiary_id")) or (person_issue or {}).get("code") == "ambiguous_person"
    if not fields and not known_person:
        rules.extractor = "llm"  # the model agreed there is nothing usable
        return rules
    if not fields:  # only a name: ask what she checked, never an empty card
        issues.append(issue("no_fields", "visit"))
        if pv.get("beneficiary_id"):
            res.prompt = rb.message("what_checked", lang, name=pv.get("name_display") or pv.get("name_native") or "")
    res.fields = out
    res.issues = ([person_issue] if person_issue else []) + issues
    flags = {"newborn": rules.visit_type == "newborn", "pregnancy": rules.visit_type == "anc" or "pregnancy_month" in out}
    res.visit_type = _visit_type(flags, out, res, {p.id: p for p in people})
    _finish(res, out, lang)
    return res


def _person(res: ParseResult, out: dict, rules: ParseResult, raw: dict, transcript: str,
            people: list[Person], lang: str) -> dict | None:
    """Keep the rules' person if it matched someone; else try the name the LLM heard."""
    rules_issue = next((i for i in rules.issues if i["field"] == "person"), None)
    known = rules.fields.get("person") and (not rules_issue or rules_issue["code"] == "ambiguous_person")
    name = (raw.get("person_name") or {})
    t = _norm(transcript)
    if known or not (isinstance(name.get("value"), str) and _grounded(name.get("source_text"), t)):
        if rules.fields.get("person"):
            out["person"] = rules.fields["person"]
        res.beneficiary_candidates = rules.beneficiary_candidates
        res.prompt, res.person_readback = rules.prompt, rules.person_readback
        return rules_issue
    rel = raw.get("relation") or {}
    rel_text = rel.get("source_text") if _grounded(rel.get("source_text"), t) else ""
    text = f"{name['value']} {rel_text or ''}".strip()
    tokens = tokenize(prepare(text), text)
    return _apply_person(res, out, match_person(tokens, people, set()), None, lang, tokens)
