"""The rule-based VisitExtractor: transcript -> {intent, candidates, fields, issues, readback}.

Pure function of its inputs (transcript, languages, today, known people,
optional context), so it is easy to test and to swap for the LLM extractor.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Any

from .. import readback as rb
from ..risk import risk_reasons
from .extract import extract, validate
from .fields import VISIT_FIELDS, Field, issue
from .intents import detect
from .names import (
    MATCH_THRESHOLD, NameResult, Person, clean_spoken_name, display_latin, find_relation, is_name_like,
    SURE, _denied, match_person, person_score, phonetic_key, score,
)
from .text import phrases, original, prepare, scripts_in, span_text, tokenize, using_languages


@dataclass
class Context:
    """What the app already knows when the ASHA answers a question."""

    fields: dict[str, Any] | None = None  # fields on the open confirm card (API shape)
    beneficiary_id: int | None = None  # person already chosen
    expect: str | None = None  # field we just asked for: "bp", ..., "person", "new_person"
    candidates: list[int] | None = None  # namesakes on the card: she may answer with a village


@dataclass
class ParseResult:
    intent: str
    language: str
    fields: dict[str, Any] = field(default_factory=dict)
    beneficiary_candidates: list[dict] = field(default_factory=list)
    issues: list[dict] = field(default_factory=list)
    changed_fields: list[str] = field(default_factory=list)
    visit_type: str | None = None
    high_risk: bool = False
    risk_reasons: list[str] = field(default_factory=list)
    readback: str = ""  # full card read-back ("... సరేనా?")
    person_readback: str = ""  # new person read-back ("సుజాత, రాజు భార్య. సరేనా?")
    prompt: str = ""  # what to say first when something needs an answer
    risk_text: str = ""
    extractor: str = "rules"
    fallback: str = ""  # e.g. "llm_failed": a keyed provider failed and the rules answered

    # Signs she denied ("no bleeding"): the LLM merge may never add them back. Not sent to the app.
    denied_signs: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {k: v for k, v in self.__dict__.items() if k != "denied_signs"}


def _display(p: Person, lang: str) -> dict:
    return rb.person_display(p.name_native, p.name_latin, p.relation_type, p.relation_name_native, p.relation_name, lang)


def _candidate(p: Person, score: int, lang: str) -> dict:
    return {
        "id": p.id, "name_native": p.name_native, "name_latin": p.name_latin,
        "relation_type": p.relation_type, "relation_name": p.relation_name,
        "relation_name_native": p.relation_name_native, "village": p.village,
        "category": p.category, "score": score, **_display(p, lang),
    }


def _person_value(p: Person, lang: str) -> dict:
    return {
        "beneficiary_id": p.id, "name_native": p.name_native, "name_latin": p.name_latin,
        "relation_type": p.relation_type, "relation_name": p.relation_name,
        "relation_name_native": p.relation_name_native, **_display(p, lang),
    }


def parse(
    transcript: str,
    language: str,
    people: list[Person],
    today: date,
    languages: list[str] | None = None,
    context: Context | None = None,
) -> ParseResult:
    lang = rb.lang_of(language)
    ctx = context or Context()
    # Her languages first, then any other script the transcript is written in.
    with using_languages([lang] + list(languages or []) + scripts_in(transcript)):
        return _parse(transcript, lang, people, today, ctx)


def _parse(transcript: str, lang: str, people: list[Person], today: date, ctx: Context) -> ParseResult:
    text = original(transcript)  # spans (source_text) are cut from this
    tokens = tokenize(prepare(transcript), text)
    guess = detect(tokens)
    res = ParseResult(intent=guess.intent, language=lang)

    if guess.intent == "empty":
        res.intent = "unclear"
        res.issues = [issue("empty_transcript", None)]
        res.prompt = rb.message("empty", lang)
        return res
    if guess.intent in ("confirm_yes", "ask_today", "ask_tomorrow", "ask_incentive", "ask_other"):
        return res
    by_id = {p.id: p for p in people}
    asked = [by_id[i] for i in (ctx.candidates or []) if i in by_id]  # in the order shown
    if guess.intent == "confirm_no":
        if len(asked) > 1:
            # "Ramesh's Lakshmi?" - "no": the next namesake is asked (or picked, if one is left).
            rest = asked[1:]
            res.beneficiary_candidates = [_candidate(p, 100, lang) for p in rest]
            q = rest[0]
            res.prompt = rb.ambiguous_question(
                rb.in_script(q.name_native, q.name_latin, lang),
                rb.relation_text(q.relation_type, q.relation_name_native, q.relation_name, lang), lang,
                village=q.village if any(_same_relation(q, o) for o in rest[1:]) else None)
            return res
        res.prompt = rb.message("what_wrong", lang)
        return res
    if asked:  # "which Lakshmi?" answered with her village ("రాప్తాడు") or "the second one"
        picked = _pick_by_village(tokens, asked) or _pick_by_position(tokens, asked)
        if picked:
            return _village_answer(res, picked, people, ctx, lang)
    if ctx.expect == "new_person":  # editing a new person's name/relation before saving
        base = ((ctx.fields or {}).get("person") or {}).get("value") or None
        return _new_person(res, text, tokens, guess.start, lang, base)
    if guess.intent == "new_person":
        return _new_person(res, text, tokens, guess.start, lang)
    if ctx.expect == "person":  # answer to "పేరు చెప్పండి" / "కొత్త వాళ్ళా?" with a name
        return _person_answer(res, text, tokens, people, ctx, lang)

    used = set(range(guess.start))
    # "Padma BP 120/80, Sunitha iron given": what follows Sunitha is never given to Padma.
    second = _second_person(tokens, people, used) if ctx.fields is None else None
    if second:
        used |= set(range(second[0], len(tokens)))
    fields, issues, used, flags = extract(text, tokens, today, used, ctx.expect)
    name = match_person(tokens, people, used)
    by_id = {p.id: p for p in people}
    chosen = by_id.get(ctx.beneficiary_id) if ctx.beneficiary_id else None

    # "no, it's Sunitha" / "Padma kaadu, Sunitha" on an open card: change only the person.
    if (ctx.fields is not None and not fields and name.status == "matched"
            and (chosen is None or name.candidates[0][0].id != chosen.id)):
        return _village_answer(res, name.candidates[0][0], people, ctx, lang)
    if ctx.fields is not None and (fields or guess.intent == "maybe_correction" or flags["gone_signs"] or flags["gone_meds"]):
        return _correction(res, fields, issues, ctx, lang, chosen, people, flags)

    # "Lakshmi not at home" (optionally "... come on the 25th"): move her due visit, no visit saved.
    if ctx.fields is None and set(fields) <= {"next_visit_date"} and phrases("terms", "not_home").find_all(tokens):
        return _not_home(res, fields, name, chosen, today, lang, tokens)

    if not fields and phrases("terms", "help").find_all(tokens):
        res.intent = "help"  # "what can you do?" / "మీరు ఏం చేస్తారు": one line + examples
        res.prompt = rb.message("help", lang)
        return res
    q = phrases("terms", "question").find_all(tokens)
    if not fields and q and (not issues or q[0].i == guess.start):
        res.intent = "ask_other"  # "who is high risk?", "what is Padma's BP?": Ask answers it
        return res
    if not fields and name.status not in ("matched", "ambiguous"):
        res.intent = "unclear"
        res.issues = [issue("no_fields", None)]
        res.prompt = rb.message("no_fields", lang)
        return res

    res.intent = "visit"
    res.denied_signs = list(flags["gone_signs"])
    out = {k: v.to_dict() for k, v in fields.items()}
    person_issue = _apply_person(res, out, name, chosen, lang, tokens)
    if not fields and not issues:
        # Only a name: never offer an empty card to say yes to. Ask what she checked.
        issues.append(issue("no_fields", "visit"))
        if not person_issue:
            p = (out.get("person") or {}).get("value") or {}
            res.prompt = rb.message("what_checked", lang, name=p.get("name_display") or p.get("name_native") or "")
    res.fields = out
    res.issues = ([person_issue] if person_issue else []) + issues
    res.visit_type = _visit_type(flags, out, res, by_id)
    # A woman's own weight under 25 kg is a baby's weight or a mishearing ("had a baby, 2.5 kg"): ask again.
    w = (out.get("weight_kg") or {}).get("value")
    if (res.visit_type in ("anc", "pnc") and isinstance(w, (int, float)) and w < 25
            and not any(i["field"] == "weight_kg" for i in res.issues)):
        res.issues.append(issue("weight_out_of_range", "weight_kg"))
    _finish(res, out, lang)
    if second:
        q = second[1]
        res.issues.append(issue("second_person", None))
        res.readback = rb.message("second_person", lang, name=rb.in_script(q.name_native, q.name_latin, lang)) + " " + res.readback
    return res


def _second_person(tokens, people: list[Person], used: set[int]) -> tuple[int, Person] | None:
    """A second register name later in the sentence (not the relation, not denied): (index, person)."""
    rel = find_relation(tokens, used)
    skip = set(used) | ({rel.name_token} if rel else set())
    first = None
    for idx, tok in enumerate(tokens):
        if idx in skip or not is_name_like(tok) or _denied(tokens, idx):
            continue
        hits = [q for q in people if person_score(tok.norm, q) >= SURE]
        if not hits:
            continue
        if first is None:
            first = {q.id for q in hits}
        elif not first & {q.id for q in hits}:
            return idx, hits[0]
    return None


def _apply_person(
    res: ParseResult, out: dict, name: NameResult, chosen: Person | None, lang: str, tokens: list
) -> dict | None:
    """Fill fields['person'] and candidates; return the person issue, if any."""
    cands = name.candidates
    if chosen is not None:
        cands = [(chosen, 100)]
    elif name.status == "ambiguous" and len(cands) > 1:
        # "Lakshmi from Gonipeta" / "లక్ష్మి రాప్తాడు": the village said in the same sentence picks her.
        picked = _pick_by_village(tokens, [p for p, _ in cands])
        if picked:
            cands = [(picked, 100)]
    res.beneficiary_candidates = [_candidate(p, s, lang) for p, s in cands]
    # One candidate is used only when sure; a near miss ("Vanitha" ~ Anitha) is asked.
    if len(cands) == 1 and (chosen is not None or name.status == "matched" or cands[0][1] == 100):
        p, s = cands[0]
        out["person"] = Field(_person_value(p, lang), name.spoken or "", s / 100).to_dict()
        return None
    if name.status == "ambiguous":
        out["person"] = Field(None, name.spoken or "", 0.5).to_dict()
        p = cands[0][0]
        rel = rb.relation_text(p.relation_type, p.relation_name_native, p.relation_name, lang)
        # Same name AND same relation (two "Lakshmi, wife of Ramesh"): only the village tells them apart.
        twin = any(_same_relation(p, q) for q, _ in cands[1:])
        res.prompt = rb.ambiguous_question(rb.in_script(p.name_native, p.name_latin, lang), rel, lang,
                                           village=p.village if twin else None)
        return issue("ambiguous_person", "person")
    if name.status == "unknown":
        value = {"new": True, "name_native": name.spoken, "name_latin": display_latin(name.spoken or "")}
        rel_text = _add_relation(value, tokens, name.relation, lang)
        out["person"] = Field(value, name.spoken or "", 0.6).to_dict()
        res.prompt = rb.message("unknown_person", lang, name=name.spoken)
        res.person_readback = rb.new_person_readback(
            rb.in_script(value["name_native"], value["name_latin"], lang), rel_text, lang)
        return issue("unknown_person", "person")
    res.prompt = rb.message("missing_name", lang)
    return issue("missing_name", "person")


def _not_home(res: ParseResult, fields: dict, name: NameResult, chosen: Person | None, today: date,
              lang: str, tokens: list) -> ParseResult:
    """She was not at home: the app moves her due visit to the day said (else tomorrow).
    Nothing clinical is recorded. An unsure name is asked again, never guessed."""
    res.intent = "not_home"
    out: dict = {}
    day = fields["next_visit_date"].to_dict() if "next_visit_date" in fields else None
    when = (day or {}).get("value") or (today + timedelta(days=1)).isoformat()
    out["next_visit_date"] = day or Field(when, "", 1.0).to_dict()
    person_issue = _apply_person(res, out, name, chosen, lang, tokens)
    res.fields = out
    if person_issue:
        res.issues = [person_issue]
        namesakes = [c for c, sc in name.candidates if sc >= SURE]
        if person_issue["code"] == "ambiguous_person" and len(namesakes) > 1:  # two Lakshmis: add her husband's name
            first = name.candidates[0][0]
            res.prompt = rb.message("not_home_which", lang, name=rb.in_script(first.name_native, first.name_latin, lang))
        else:
            res.prompt = rb.message("not_home_who", lang)
        return res
    p = out["person"]["value"]
    res.readback = rb.message("not_home", lang, name=p.get("name_display") or p.get("name_native"),
                              date=rb.format_date(when, lang))
    return res


def _pick_by_position(tokens, cands: list[Person]) -> Person | None:
    """"the second one" / "రెండవది" / "दूसरी वाली": the namesake in that place on the screen."""
    for n in range(1, 5):
        if n <= len(cands) and phrases("terms", f"ordinal_{n}").find_all(tokens):
            return cands[n - 1]
    return None


def _same_relation(a: Person, b: Person) -> bool:
    return a.relation_type == b.relation_type and phonetic_key(a.relation_name or "") == phonetic_key(b.relation_name or "")


def _pick_by_village(tokens, cands: list[Person]) -> Person | None:
    """The one namesake whose village was said, or None (no village, or two share it)."""
    hits = {
        p.id: p for p in cands
        if p.village and any(not t.is_digit and score(t.norm, phonetic_key(p.village)) >= MATCH_THRESHOLD for t in tokens)
    }
    if len(hits) != 1:
        return None
    (p,) = hits.values()
    if sum(1 for q in cands if q.village and phonetic_key(q.village) == phonetic_key(p.village)) > 1:
        return None
    return p


def _village_answer(res: ParseResult, p: Person, people: list[Person], ctx: Context, lang: str) -> ParseResult:
    """She named the village: that namesake is the person; every other field stays."""
    res.intent = "person"
    merged = {k: v for k, v in (ctx.fields or {}).items() if k != "person"}
    _apply_person(res, merged, NameResult("matched", [(p, 100)]), p, lang, [])
    res.fields = merged
    res.changed_fields = ["person"]
    by_id = {q.id: q for q in people}
    res.visit_type = _visit_type({"newborn": False, "pregnancy": "pregnancy_month" in merged}, merged, res, by_id)
    _finish(res, merged, lang)
    return res


def _visit_type(flags: dict, out: dict, res: ParseResult, by_id: dict[int, Person]) -> str:
    if flags["newborn"]:
        return "newborn"
    if flags["pregnancy"]:
        return "anc"
    person = (out.get("person") or {}).get("value") or {}
    category = getattr(by_id.get(person.get("beneficiary_id")), "category", None)
    return {"pregnant": "anc", "mother": "pnc", "child": "newborn"}.get(category, "general")


def _finish(res: ParseResult, out: dict, lang: str, only: list[str] | None = None) -> None:
    """Risk flags, read-back and the first re-ask prompt."""
    bp = (out.get("bp") or {}).get("value") or {}
    bp_ok = not any(i["field"] == "bp" for i in res.issues)
    signs = (out.get("danger_signs") or {}).get("value") or []
    res.risk_reasons = risk_reasons(bp.get("sys") if bp_ok else None, bp.get("dia") if bp_ok else None, signs)
    res.high_risk = bool(res.risk_reasons)
    res.risk_text = rb.message("risk", lang) if res.high_risk else ""

    person = (out.get("person") or {}).get("value") or {}
    if not person and res.beneficiary_candidates:  # ambiguous: namesakes share the name
        person = res.beneficiary_candidates[0]
    pname = rb.in_script(person.get("name_native"), person.get("name_latin"), lang) or None
    res.readback = rb.summary(out, pname, lang, only)
    if not res.prompt:
        field_issue = next((i for i in res.issues if i["field"] and i["field"] != "person"), None)
        if field_issue:
            res.prompt = rb.reask(field_issue["field"], lang)


def _correction(res, fields, issues, ctx, lang, chosen, people, flags=None) -> ParseResult:
    """'కాదు, BP నూట నలభై' -> change only BP, keep everything else.
    Lists change item by item: "30 calcium also" adds calcium and keeps iron;
    "no swelling" / "remove iron" takes one item off."""
    res.intent = "correction"
    merged = dict(ctx.fields or {})
    changed = []
    for name, f in fields.items():
        new = f.to_dict()
        if name == "bp":
            old = (merged.get("bp") or {}).get("value") or {}
            if new["value"].get("dia") is None and old.get("dia") is not None:
                new["value"]["dia"] = old["dia"]  # "BP నూట నలభై" keeps the old diastolic
        old_list = (merged.get(name) or {}).get("value") or []
        if name == "danger_signs" and old_list:
            new["value"] = list(dict.fromkeys(list(old_list) + list(new["value"])))
        if name == "medicines" and old_list:
            by_name = {m["name"]: m for m in old_list}
            by_name.update({m["name"]: m for m in new["value"]})
            new["value"] = list(by_name.values())
        merged[name] = new
        changed.append(name)
    for name, gone, key in (("danger_signs", (flags or {}).get("gone_signs", []), None),
                            ("medicines", (flags or {}).get("gone_meds", []), "name")):
        cur = (merged.get(name) or {}).get("value") or []
        keep = [x for x in cur if (x[key] if key else x) not in gone]
        if gone and len(keep) != len(cur):
            merged[name] = {**merged[name], "value": keep or None} if keep else None
            if merged[name] is None:
                merged.pop(name)
            if name not in changed:
                changed.append(name)
    if not changed:
        res.prompt = rb.message("what_wrong", lang)
        res.fields = merged
        return res

    # Re-validate the merged card; only the changed fields matter for issues now.
    revalidated = validate({k: Field(**merged[k]) for k in changed if k in VISIT_FIELDS}, partial_bp_ok=False)
    res.issues = [i for i in issues if i["code"] != "bp_incomplete"] + [
        i for i in revalidated if i not in issues
    ]
    res.fields = merged
    res.changed_fields = changed
    if chosen:
        res.beneficiary_candidates = [_candidate(chosen, 100, lang)]
    _finish(res, merged, lang, only=changed)
    return res


def _add_relation(value: dict, tokens: list, relation, lang: str) -> str | None:
    """Put a spoken relation ("రాజు భార్య") on a new person's value; return its read-back text."""
    if relation is None:
        return None
    rel_tok = clean_spoken_name(tokens[relation.name_token])  # ராஜுவின் -> ராஜு
    text = rb.relation_text(relation.relation_type, rel_tok, display_latin(rel_tok), lang)
    value.update(relation_type=relation.relation_type, relation_name=display_latin(rel_tok),
                 relation_name_native=rel_tok, relation_display=text)
    return text


def _new_person(res: ParseResult, text: str, tokens, start: int, lang: str, base: dict | None = None) -> ParseResult:
    """'కొత్త పేరు, సుజాత, రాజు భార్య' -> new beneficiary read-back.

    With `base` (a new person already on the card), the answer may change only
    the name or only the relation: "రాజు భార్య" keeps the name, adds the relation.
    """
    relation = find_relation(tokens, set())
    skip = {relation.name_token} if relation else set()
    idx = next((k for k in range(start, len(tokens)) if k not in skip and is_name_like(tokens[k])), None)
    res.intent = "new_person"
    if idx is None and not (base and base.get("name_native")):
        res.issues = [issue("missing_name", "person")]
        res.prompt = rb.message("missing_name", lang)
        return res
    value: dict[str, Any] = dict(base or {}, new=True)
    value.pop("beneficiary_id", None)
    if idx is not None:
        native = clean_spoken_name(tokens[idx])
        value.update(name_native=native, name_latin=display_latin(native))
    if relation:
        _add_relation(value, tokens, relation, lang)
    rel_text = (
        rb.relation_text(value["relation_type"], value.get("relation_name_native"), value["relation_name"], lang)
        if value.get("relation_type") else None
    )
    end = max(idx + 1 if idx is not None else start, relation.j if relation else 0)
    source = span_text(text, tokens, start, end) if end > start else text
    res.fields = {"person": Field(value, source, 0.8).to_dict()}
    res.readback = rb.new_person_readback(rb.in_script(value["name_native"], value["name_latin"], lang), rel_text, lang)
    res.person_readback = res.readback
    return res


def _person_answer(res: ParseResult, text: str, tokens, people: list[Person], ctx: Context, lang: str) -> ParseResult:
    """Just a name, said after "పేరు చెప్పండి": resolve it and keep every other field."""
    res.intent = "person"
    name = match_person(tokens, people, set())
    merged = {k: v for k, v in (ctx.fields or {}).items() if k != "person"}
    person_issue = _apply_person(res, merged, name, None, lang, tokens)
    res.fields = merged
    res.issues = [person_issue] if person_issue else []
    res.changed_fields = ["person"]
    by_id = {p.id: p for p in people}
    res.visit_type = _visit_type({"newborn": False, "pregnancy": "pregnancy_month" in merged}, merged, res, by_id)
    _finish(res, merged, lang)
    return res
