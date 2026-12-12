"""Read-back sentences, built on the server so wording is consistent and testable.

Every spoken reply stays short (well under 10 seconds). Templates live in
templates/readback/<code>.json; adding a language = adding one file.
"""

from __future__ import annotations

import json
from datetime import date
from pathlib import Path

from .parser.translit import to_script

TEMPLATE_DIR = Path(__file__).parent / "templates" / "readback"


def _load_templates() -> dict[str, dict]:
    out = {}
    for f in sorted(TEMPLATE_DIR.glob("*.json")):
        with open(f, encoding="utf-8") as fh:
            out[f.stem] = json.load(fh)
    return out


# One JSON file per language: templates/readback/<code>.json
T: dict[str, dict] = _load_templates()

_SCRIPT = {
    "te": ("ఀ", "౿"), "hi": ("ऀ", "ॿ"), "ta": ("஀", "௿"),
    "kn": ("ಀ", "೿"), "ml": ("ഀ", "ൿ"),
}


def lang_of(language: str | None) -> str:
    code = (language or "te").split("-")[0].lower()
    return code if code in T else "en"


def in_script(native: str | None, latin: str | None, lang: str, relation: bool = False) -> str:
    """Pick the spelling a TTS voice for `lang` can read: the stored name if it is
    in her script, else the name moved into her script, else the Latin spelling.
    `relation`: a husband's/parent's name (Hindi keeps its final i short: रवि)."""
    lo_hi = _SCRIPT.get(lang)
    if native and lo_hi and any(lo_hi[0] <= c <= lo_hi[1] for c in native):
        return native
    if native and lo_hi:
        moved = to_script(native, lang, long_final_i=not relation)
        if moved:
            return moved
    return latin or native or ""


def relation_text(rel_type: str, rel_native: str | None, rel_latin: str, lang: str) -> str:
    tpl = T[lang]["relation"].get(rel_type, "{n}")
    return tpl.format(n=in_script(rel_native, rel_latin, lang, relation=True))


def person_display(name_native: str | None, name_latin: str | None, rel_type: str | None,
                   rel_native: str | None, rel_latin: str | None, lang: str) -> dict:
    """Server-built display strings in her language, e.g. for Hindi:
    {"name_display": "लक्ष्मी", "relation_display": "सुरेश की पत्नी"}."""
    lang = lang_of(lang)
    has_rel = bool(rel_type) and bool(rel_latin or rel_native)
    return {
        "name_display": in_script(name_native, name_latin, lang) or "",
        "relation_display": relation_text(rel_type or "", rel_native, rel_latin or "", lang) if has_rel else "",
    }


def _num(v: float) -> str:
    return str(int(v)) if float(v).is_integer() else str(v)


def format_date(iso: str, lang: str) -> str:
    d = date.fromisoformat(iso)
    return T[lang]["date"].format(d=d.day, m=T[lang]["cal"][d.month])


def field_parts(fields: dict, lang: str, only: list[str] | None = None) -> list[str]:
    """Short phrases for each visit field present, in read-back order."""
    t, parts = T[lang], []

    def want(name: str) -> bool:
        return name in fields and fields[name] is not None and fields[name].get("value") is not None and (
            only is None or name in only
        )

    if want("pregnancy_month"):
        n = int(fields["pregnancy_month"]["value"])
        if n == 1:
            parts.append(t["one_month"])
        else:
            word = t["num"][n] if t["num"] and 1 <= n <= 10 else str(n)
            parts.append(t["months"].format(n=word))
    if want("bp"):
        bp = fields["bp"]["value"]
        v = f"{bp['sys']}/{bp['dia']}" if bp.get("dia") is not None else f"{bp['sys']}"
        parts.append(t["bp"].format(v=v))
    if want("weight_kg"):
        parts.append(t["weight"].format(v=_num(fields["weight_kg"]["value"])))
    if want("hb"):
        parts.append(t["hb"].format(v=_num(fields["hb"]["value"])))
    if want("medicines"):
        for med in fields["medicines"]["value"]:
            name = t["meds"].get(med["name"], med["name"])
            qty = f" {med['quantity']}" if med.get("quantity") else ""
            parts.append(f"{name}{qty} {t['given'] if med.get('given', True) else t['not_given']}")
    if want("danger_signs"):
        signs = [t["signs"].get(s, s) for s in fields["danger_signs"]["value"]]
        parts.append(t["danger"].format(v=t["sep"].join(signs)) if signs else t["no_danger"])
    if want("next_visit_date"):
        parts.append(t["next"].format(d=format_date(fields["next_visit_date"]["value"], lang)))
    return parts


def summary(fields: dict, person_name: str | None, lang: str, only: list[str] | None = None) -> str:
    """'లక్ష్మి, ఎనిమిది నెలలు, BP 130/90, ఐరన్ మాత్రలు ఇచ్చారు, తదుపరి చెకప్ డిసెంబర్ 20. సరేనా?'"""
    parts = ([person_name] if person_name and only is None else []) + field_parts(fields, lang, only)
    if not parts:
        return ""
    return f"{T[lang]['sep'].join(parts)}. {T[lang]['ask_ok']}"


def saved_fields(v) -> dict:
    """A saved Visit as read-back fields (an empty danger list is left out: it may just be unsaid)."""
    f: dict = {}
    if v.pregnancy_month is not None:
        f["pregnancy_month"] = {"value": v.pregnancy_month}
    if v.bp_sys is not None:
        f["bp"] = {"value": {"sys": v.bp_sys, "dia": v.bp_dia}}
    if v.weight_kg is not None:
        f["weight_kg"] = {"value": v.weight_kg}
    if v.medicines:
        f["medicines"] = {"value": list(v.medicines)}
    if v.danger_signs:
        f["danger_signs"] = {"value": list(v.danger_signs)}
    if v.next_visit_date is not None:
        f["next_visit_date"] = {"value": v.next_visit_date.isoformat()}
    return f


def message(key: str, lang: str, **kw) -> str:
    return T[lang][key].format(**kw)


def reask(field: str, lang: str) -> str:
    return T[lang]["reask"].get(field, T[lang]["no_fields"])


def ambiguous_question(name: str, rel: str, lang: str, village: str | None = None) -> str:
    """"రమేష్ భార్య లక్ష్మి ఆ?"; with `village` when the namesakes share the relation
    too: "Rapthadu ఊరి రమేష్ భార్య లక్ష్మి ఆ?"."""
    if village:
        return T[lang]["ambiguous_village"].format(name=name, rel=rel, village=village)
    return T[lang]["ambiguous"].format(name=name, rel=rel)


def new_person_readback(name: str, rel: str | None, lang: str) -> str:
    """'సుజాత, రాజు భార్య. సరేనా?'"""
    return f"{name}{T[lang]['sep'] + rel if rel else ''}. {T[lang]['ask_ok']}"
