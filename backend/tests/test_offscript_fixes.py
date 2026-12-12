"""Wrong saves found by off-script probing before the finale (12 Dec 2026).

Each case was a real wrong or dead-end answer; the rule is: right, or ask, never wrong.
Today is fixed to Sat 12 Dec 2026 (the day these were found).
"""

from datetime import date

import pytest

from app.parser.parse import Context, parse
from tests.test_parser import PEOPLE_LIST, ID

TODAY = date(2026, 12, 12)
ALL = ["te", "hi", "en"]


def p(text, lang="en", languages=ALL, **ctx):
    return parse(text, lang, PEOPLE_LIST, TODAY, languages, Context(**ctx) if ctx else None)


def val(r, field):
    f = r.fields.get(field)
    return f["value"] if f else None


def codes(r):
    return [i["code"] for i in r.issues]


# ---- A. Dates ------------------------------------------------------------------

@pytest.mark.parametrize("text,lang,expected", [
    ("Padma next visit in two weeks", "en", "2026-12-26"),
    ("Padma next visit after 10 days", "en", "2026-12-22"),
    ("Padma next visit after 15 days", "en", "2026-12-27"),
    ("Padma next checkup after 1 month", "en", "2027-01-12"),
    ("Padma come again in 3 days", "en", "2026-12-15"),
    ("Padma next visit next month", "en", "2027-01-12"),
    ("Padma next visit on Monday", "en", "2026-12-14"),
    ("Padma next visit day after tomorrow", "en", "2026-12-14"),
    ("Padma next visit 3/2", "en", "2027-02-03"),
    ("Padma next visit 20/12", "en", "2026-12-20"),
    ("Padma next visit 2027-01-05", "en", "2027-01-05"),
    ("पद्मा की अगली जांच दस दिन बाद", "hi", "2026-12-22"),
    ("पद्मा की अगली जांच दो हफ्ते बाद", "hi", "2026-12-26"),
    ("पद्मा की अगली जांच अगले महीने", "hi", "2027-01-12"),
    ("पद्मा की अगली जांच सोमवार को", "hi", "2026-12-14"),
    ("Padma agle hafte checkup", "hi", "2026-12-19"),
    ("పద్మ తదుపరి చెకప్ పది రోజుల తర్వాత", "te", "2026-12-22"),
    ("పద్మ తదుపరి చెకప్ రెండు వారాల తర్వాత", "te", "2026-12-26"),
    ("పద్మ తదుపరి చెకప్ సోమవారం", "te", "2026-12-14"),
    ("పద్మ తదుపరి చెకప్ వచ్చే నెల", "te", "2027-01-12"),
])
def test_relative_dates(text, lang, expected):
    r = p(text, lang)
    assert val(r, "next_visit_date") == expected, (r.fields, r.issues)
    assert val(r, "pregnancy_month") is None


@pytest.mark.parametrize("text", [
    "Padma ko kal bukhar tha, BP 120/80",
    "पद्मा को कल खून आया था, BP 120/80",
    "पद्मा को कल चक्कर आया था",
])
def test_hindi_kal_in_the_past_is_not_a_next_date(text):
    r = p(text, "hi")
    assert val(r, "next_visit_date") is None


def test_pregnancy_month_still_read_next_to_a_duration():
    r = p("Padma 8 months, next checkup after 2 weeks")
    assert val(r, "pregnancy_month") == 8
    assert val(r, "next_visit_date") == "2026-12-26"


def test_telugu_month_then_next_checkup_is_not_a_duration():
    r = p("పద్మ ఎనిమిది నెలలు, తర్వాత చెకప్ ఇరవై వ తేదీ", "te")
    assert val(r, "pregnancy_month") == 8
    assert val(r, "next_visit_date") == "2026-12-20"


# ---- B. Negation scope ----------------------------------------------------------

@pytest.mark.parametrize("text,lang,signs", [
    ("Padma swelling and no bleeding", "en", ["swelling"]),
    ("Padma has swelling but no bleeding", "en", ["swelling"]),
    ("Padma bleeding, not taking iron", "en", ["bleeding"]),
    ("Padma doesn't have any bleeding", "en", None),
    ("Padma denies bleeding", "en", None),
    ("Padma no bleeding or swelling", "en", None),
    ("Padma neither bleeding nor swelling", "en", None),
    ("Padma no swelling, but bleeding since morning", "en", ["bleeding"]),
    ("Padma mild headache", "en", None),
    ("Padma had fits in last pregnancy", "en", None),
    ("Padma fits last year", "en", None),
    ("Padma severe headache", "en", ["severe_headache"]),
    ("Padma ko sujan hai", "hi", ["swelling"]),
    ("Padma ko khoon aa raha hai", "hi", ["bleeding"]),
    ("Padma baby is not moving", "en", ["reduced_fetal_movement"]),
    ("Padma vision blurred", "en", ["blurred_vision"]),
    ("सुनीता के घर दौरा किया, BP 120 by 80", "hi", None),
    ("सुनीता की खून की जांच हुई", "hi", None),
    ("सुनीता को दौरा पड़ा", "hi", ["fits"]),
])
def test_danger_sign_scope(text, lang, signs):
    r = p(text, lang)
    assert val(r, "danger_signs") == signs, r.fields.get("danger_signs")


@pytest.mark.parametrize("text,lang,given", [
    ("Padma did not give iron", "en", False),
    ("Padma no iron given", "en", False),
    ("Padma iron stock over", "en", False),
    ("Padma ne iron nahi liya", "hi", False),
    ("Padma iron tablets given, no problems", "en", True),
    ("Padma gave 30 iron tablets", "en", True),
])
def test_medicine_negation(text, lang, given):
    r = p(text, lang)
    meds = val(r, "medicines")
    assert meds and meds[0]["name"] == "IFA" and meds[0]["given"] is given, meds


def test_leading_no_of_a_correction_is_not_a_medicine_negation():
    first = p("Padma iron given")
    r = p("no, 30 calcium also", fields=first.fields, beneficiary_id=ID["padma"])
    meds = {m["name"]: m for m in val(r, "medicines")}
    assert meds["Calcium"]["given"] is True and meds["Calcium"]["quantity"] == 30
    assert meds["IFA"]["given"] is True  # kept: a correction adds to the list


# ---- E. A later value is the correction ---------------------------------------

@pytest.mark.parametrize("text", [
    "Padma BP 120/80, sorry, 140/90",
    "Padma BP 120/80 no wait 140/90",
])
def test_self_correction_last_value_wins(text):
    assert val(p(text), "bp") == {"sys": 140, "dia": 90}


# ---- F. Values that belong to someone else -------------------------------------

def test_age_in_months_is_not_a_pregnancy_month():
    r = p("Divya 9 months old, weight 8 kg")
    assert val(r, "pregnancy_month") is None


def test_decimal_spoken_with_point():
    assert val(p("Padma hb 8 point 5"), "hb") == 8.5


# ---- D. Names ------------------------------------------------------------------

@pytest.mark.parametrize("text,lang,who", [
    ("Lakshmi W/O Suresh BP 120/80", "en", "lakshmi_s"),
    ("Ramesh's Lakshmi BP 120/80", "en", "lakshmi_r"),
    ("Lakshmi from Gonipeta BP 120/80", "en", "lakshmi_s"),
    ("Ramesh ki patni Lakshmi BP 120/80", "hi", "lakshmi_r"),
    ("లక్ష్మి రాప్తాడు BP 120/80", "te", "lakshmi_r"),
    ("కొత్తపల్లి లో పద్మ BP 120 by 80", "te", "padma"),
    ("new BP for Padma 120/80", "en", "padma"),
])
def test_namesakes_and_not_new(text, lang, who):
    r = p(text, lang)
    assert r.intent == "visit" and (val(r, "person") or {}).get("beneficiary_id") == ID[who], (r.intent, r.issues)


@pytest.mark.parametrize("text", ["Vanitha BP 120 by 80", "Kavya BP 120 by 80"])
def test_near_miss_names_are_asked(text):
    r = p(text)
    assert "ambiguous_person" in codes(r) and val(r, "person") is None and r.prompt


def test_contradicting_relation_is_someone_new():
    r = p("Padma wife of Kumar BP 120 by 80")
    assert "unknown_person" in codes(r)


def test_new_patient_takes_the_name_after():
    r = p("new patient Meena wife of Raju")
    assert r.intent == "new_person" and val(r, "person")["name_native"] == "Meena"


@pytest.mark.parametrize("text,lang", [("no, it's Sunitha", "en"), ("not Padma, Sunitha", "en"), ("పద్మ కాదు, సునీత", "te")])
def test_change_person_by_voice_keeps_fields(text, lang):
    first = p("Padma swelling, iron given")
    r = p(text, lang, fields=first.fields, beneficiary_id=ID["padma"])
    assert val(r, "person")["beneficiary_id"] == ID["sunitha"] and val(r, "danger_signs") == ["swelling"]


@pytest.mark.parametrize("text,signs,meds", [
    ("no swelling", ["bleeding"], ["IFA", "Calcium"]),
    ("remove swelling", ["bleeding"], ["IFA", "Calcium"]),
    ("swelling is not there", ["bleeding"], ["IFA", "Calcium"]),
    ("remove iron", ["swelling", "bleeding"], ["Calcium"]),
])
def test_remove_items_by_voice(text, signs, meds):
    first = p("Padma swelling and bleeding, iron and calcium given")
    r = p(text, fields=first.fields, beneficiary_id=ID["padma"])
    assert val(r, "danger_signs") == signs and [m["name"] for m in val(r, "medicines")] == meds


# ---- J. No empty cards; questions and help from the main orb ------------------------

def test_name_only_asks_what_was_checked():
    r = p("Padma")
    assert {"code": "no_fields", "field": "visit"} in r.issues and "Padma" in r.prompt


@pytest.mark.parametrize("text,lang", [("Padma she's fine", "en"), ("Padma no danger signs", "en"), ("పద్మ అంతా బాగుంది", "te"),
                                       ("पद्मा सब ठीक है", "hi")])
def test_all_clear_is_an_explicit_empty_list(text, lang):
    r = p(text, lang)
    assert val(r, "danger_signs") == [] and not codes(r) and r.readback


@pytest.mark.parametrize("text,lang", [("who is high risk", "en"), ("what is Padma's BP", "en"), ("कौन हाई रिस्क है", "hi"),
                                       ("how many visits this month", "en")])
def test_questions_into_the_orb_go_to_ask(text, lang):
    assert p(text, lang).intent == "ask_other"


@pytest.mark.parametrize("text,lang", [("help", "en"), ("what can you do", "en"), ("మీరు ఏం చేస్తారు", "te"), ("आप क्या कर सकते हो", "hi")])
def test_help_gets_a_spoken_example(text, lang):
    r = p(text, lang)
    assert r.intent == "help" and r.prompt


def test_hello_alone_is_still_say_it_again():
    assert p("ఆ... హలో... వినపడుతుందా... ఏం", "te").intent == "unclear"


# ---- I. Card replies -----------------------------------------------------------------

@pytest.mark.parametrize("text,lang", [
    ("ok fine", "en"), ("that's right", "en"), ("save it", "en"), ("correct save it", "en"), ("all correct", "en"),
    ("haan sahi hai", "hi"), ("हाँ सही है", "hi"), ("అవును సరైనది", "te"), ("అవును సేవ్ చేయండి", "te"),
])
def test_wider_yes(text, lang):
    assert p(text, lang).intent == "confirm_yes"


@pytest.mark.parametrize("text,lang", [("not right", "en"), ("galat hai", "hi")])
def test_wider_no(text, lang):
    assert p(text, lang).intent == "confirm_no"


def _three_lakshmis():
    from dataclasses import replace
    base = next(q for q in PEOPLE_LIST if q.id == ID["lakshmi_r"])
    third = replace(base, id=99, relation_name="Mahesh", relation_name_native="మహేష్", village="Bandameedapalli")
    return PEOPLE_LIST + [third]


def test_no_moves_to_the_next_namesake():
    people = _three_lakshmis()
    first = parse("Lakshmi BP 120/80", "en", people, TODAY, ALL)
    ids = [c["id"] for c in first.beneficiary_candidates]
    assert len(ids) == 3
    r = parse("no", "en", people, TODAY, ALL, Context(fields=first.fields, candidates=ids))
    assert [c["id"] for c in r.beneficiary_candidates] == ids[1:] and r.prompt


@pytest.mark.parametrize("text,lang,place", [("the second one", "en", 1), ("రెండవది", "te", 1), ("दूसरी वाली", "hi", 1),
                                             ("third", "en", 2)])
def test_pick_a_namesake_by_position(text, lang, place):
    people = _three_lakshmis()
    first = parse("Lakshmi BP 120/80", "en", people, TODAY, ALL)
    ids = [c["id"] for c in first.beneficiary_candidates]
    r = parse(text, lang, people, TODAY, ALL, Context(fields=first.fields, candidates=ids))
    assert r.intent == "person" and val(r, "person")["beneficiary_id"] == ids[place]


# ---- E/F. Other people's values ---------------------------------------------------

@pytest.mark.parametrize("text,lang", [("Padma BP 120/80, Sunitha iron given", "en"), ("Padma BP 120/80 and Sunitha BP 130/90", "en"),
                                       ("పద్మ BP 120/80, సునీత కి ఐరన్ ఇచ్చాను", "te")])
def test_a_second_person_keeps_her_own_values(text, lang):
    r = p(text, lang)
    assert val(r, "person")["beneficiary_id"] == ID["padma"] and val(r, "bp") == {"sys": 120, "dia": 80}
    assert val(r, "medicines") is None and "second_person" in codes(r) and r.readback.count("120/80") == 1


@pytest.mark.parametrize("text,kg", [("Renuka baby weight 2800 grams", 2.8), ("Padma weight 52000 grams", 52.0), ("Padma weight 52 kg", 52)])
def test_grams_are_kg(text, kg):
    assert val(p(text), "weight_kg") == kg
