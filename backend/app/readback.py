"""Read-back sentences, built on the server so wording is consistent and testable.

Every spoken reply stays short (well under 10 seconds). Templates per
language; adding a language = adding one entry to each table below.
"""

from __future__ import annotations

from datetime import date

T = {
    "te": {
        "ask_ok": "సరేనా?",
        "months": "{n} నెలలు", "one_month": "ఒక నెల",
        "bp": "BP {v}",
        "weight": "బరువు {v} కిలోలు",
        "hb": "Hb {v}",
        "next": "తదుపరి చెకప్ {d}",
        "given": "ఇచ్చారు", "not_given": "ఇవ్వలేదు",
        "danger": "ప్రమాద సూచనలు: {v}",
        "risk": "ఇది హై రిస్క్. ఈరోజే ANM కి చెప్పండి.",
        "empty": "ఏమీ వినపడలేదు, మళ్ళీ చెప్పండి.",
        "no_fields": "సరిగ్గా వినపడలేదు, మళ్ళీ చెప్పండి.",
        "what_wrong": "ఏది తప్పు?",
        "unknown_person": "{name} కొత్త వాళ్ళా?",
        "missing_name": "ఎవరి ఇంటికి వెళ్ళారు? పేరు చెప్పండి.",
        "ambiguous": "{rel} {name} ఆ?",
        "saved": "సేవ్ అయింది.",
        "reask": {"bp": "BP మళ్ళీ చెప్పండి.", "pregnancy_month": "ఎన్నో నెల? మళ్ళీ చెప్పండి.",
                  "next_visit_date": "తదుపరి తేదీ మళ్ళీ చెప్పండి.", "weight_kg": "బరువు మళ్ళీ చెప్పండి.",
                  "hb": "Hb మళ్ళీ చెప్పండి."},
        "relation": {"wife_of": "{n} భార్య", "daughter_of": "{n} కూతురు", "mother_of": "{n} తల్లి"},
        "meds": {"IFA": "ఐరన్ మాత్రలు", "Calcium": "కాల్షియం మాత్రలు", "Td": "టీడీ ఇంజక్షన్"},
        "signs": {"bleeding": "రక్తస్రావం", "swelling": "వాపు", "severe_headache": "తీవ్ర తలనొప్పి",
                  "blurred_vision": "కళ్ళు మసక", "fits": "ఫిట్స్", "reduced_fetal_movement": "బిడ్డ కదలిక తక్కువ"},
        "num": ["", "ఒకటి", "రెండు", "మూడు", "నాలుగు", "ఐదు", "ఆరు", "ఏడు", "ఎనిమిది", "తొమ్మిది", "పది"],
        "cal": ["", "జనవరి", "ఫిబ్రవరి", "మార్చి", "ఏప్రిల్", "మే", "జూన్", "జులై", "ఆగస్టు", "సెప్టెంబర్", "అక్టోబర్", "నవంబర్", "డిసెంబర్"],
        "date": "{m} {d}",
        "sep": ", ",
    },
    "hi": {
        "ask_ok": "ठीक है?",
        "months": "{n} महीने", "one_month": "एक महीना",
        "bp": "BP {v}",
        "weight": "वज़न {v} किलो",
        "hb": "Hb {v}",
        "next": "अगली जांच {d}",
        "given": "दी", "not_given": "नहीं दी",
        "danger": "खतरे के लक्षण: {v}",
        "risk": "यह हाई रिस्क है। आज ही ANM को बताइए।",
        "empty": "कुछ सुनाई नहीं दिया, फिर से बोलिए।",
        "no_fields": "ठीक से सुनाई नहीं दिया, फिर से बोलिए।",
        "what_wrong": "क्या गलत है?",
        "unknown_person": "क्या {name} नई हैं?",
        "missing_name": "किसके घर गईं? नाम बताइए।",
        "ambiguous": "{rel} {name}?",
        "saved": "सेव हो गया।",
        "reask": {"bp": "BP फिर से बताइए।", "pregnancy_month": "कौन सा महीना? फिर से बताइए।",
                  "next_visit_date": "अगली तारीख फिर से बताइए।", "weight_kg": "वज़न फिर से बताइए।",
                  "hb": "Hb फिर से बताइए।"},
        "relation": {"wife_of": "{n} की पत्नी", "daughter_of": "{n} की बेटी", "mother_of": "{n} की माँ"},
        "meds": {"IFA": "आयरन की गोली", "Calcium": "कैल्शियम की गोली", "Td": "टीडी का टीका"},
        "signs": {"bleeding": "खून आना", "swelling": "सूजन", "severe_headache": "तेज़ सिरदर्द",
                  "blurred_vision": "धुंधला दिखना", "fits": "दौरे", "reduced_fetal_movement": "बच्चा कम हिल रहा"},
        "num": ["", "एक", "दो", "तीन", "चार", "पांच", "छह", "सात", "आठ", "नौ", "दस"],
        "cal": ["", "जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
        "date": "{d} {m}",
        "sep": ", ",
    },
    "en": {
        "ask_ok": "Is that right?",
        "months": "{n} months", "one_month": "1 month",
        "bp": "BP {v}",
        "weight": "weight {v} kg",
        "hb": "Hb {v}",
        "next": "next checkup {d}",
        "given": "given", "not_given": "not given",
        "danger": "danger signs: {v}",
        "risk": "This is high risk. Tell the ANM today.",
        "empty": "I didn't hear anything, please say it again.",
        "no_fields": "I couldn't hear clearly, please say it again.",
        "what_wrong": "What is wrong?",
        "unknown_person": "Is {name} someone new?",
        "missing_name": "Whose house was it? Please say the name.",
        "ambiguous": "{name}, {rel}?",
        "saved": "Saved.",
        "reask": {"bp": "Please say the BP again.", "pregnancy_month": "Which month? Please say it again.",
                  "next_visit_date": "Please say the next date again.", "weight_kg": "Please say the weight again.",
                  "hb": "Please say the Hb again."},
        "relation": {"wife_of": "wife of {n}", "daughter_of": "daughter of {n}", "mother_of": "mother of {n}"},
        "meds": {"IFA": "iron tablets", "Calcium": "calcium tablets", "Td": "Td injection"},
        "signs": {"bleeding": "bleeding", "swelling": "swelling", "severe_headache": "severe headache",
                  "blurred_vision": "blurred vision", "fits": "fits", "reduced_fetal_movement": "baby moving less"},
        "num": None,
        "cal": ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
        "date": "{d} {m}",
        "sep": ", ",
    },
}

_SCRIPT = {"te": ("ఀ", "౿"), "hi": ("ऀ", "ॿ")}


def lang_of(language: str | None) -> str:
    code = (language or "te").split("-")[0].lower()
    return code if code in T else "en"


def in_script(native: str | None, latin: str | None, lang: str) -> str:
    """Pick the spelling a TTS voice for `lang` can read."""
    lo_hi = _SCRIPT.get(lang)
    if native and lo_hi and any(lo_hi[0] <= c <= lo_hi[1] for c in native):
        return native
    return latin or native or ""


def relation_text(rel_type: str, rel_native: str | None, rel_latin: str, lang: str) -> str:
    tpl = T[lang]["relation"].get(rel_type, "{n}")
    return tpl.format(n=in_script(rel_native, rel_latin, lang))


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
        parts.append(t["danger"].format(v=t["sep"].join(signs)))
    if want("next_visit_date"):
        parts.append(t["next"].format(d=format_date(fields["next_visit_date"]["value"], lang)))
    return parts


def summary(fields: dict, person_name: str | None, lang: str, only: list[str] | None = None) -> str:
    """'లక్ష్మి, ఎనిమిది నెలలు, BP 130/90, ఐరన్ మాత్రలు ఇచ్చారు, తదుపరి చెకప్ డిసెంబర్ 20. సరేనా?'"""
    parts = ([person_name] if person_name and only is None else []) + field_parts(fields, lang, only)
    if not parts:
        return ""
    return f"{T[lang]['sep'].join(parts)}. {T[lang]['ask_ok']}"


def message(key: str, lang: str, **kw) -> str:
    return T[lang][key].format(**kw)


def reask(field: str, lang: str) -> str:
    return T[lang]["reask"].get(field, T[lang]["no_fields"])


def ambiguous_question(name: str, rel: str, lang: str) -> str:
    return T[lang]["ambiguous"].format(name=name, rel=rel)


def new_person_readback(name: str, rel: str | None, lang: str) -> str:
    """'సుజాత, రాజు భార్య. సరేనా?'"""
    return f"{name}{T[lang]['sep'] + rel if rel else ''}. {T[lang]['ask_ok']}"
