"""'Lakshmi not at home' (12 Dec): move her due visit; never a visit, never a guessed person."""
import pytest

from tests.test_offscript_fixes import ID, p, val


@pytest.mark.parametrize("text,lang,who", [
    ("Padma not at home", "en", "padma"),
    ("Padma was not at home today", "en", "padma"),
    ("పద్మ ఇంట్లో లేరు", "te", "padma"),
    ("पद्मा घर पर नहीं है", "hi", "padma"),
    ("Padma ghar par nahi thi", "hi", "padma"),
    ("Sunitha house locked", "en", "sunitha"),
])
def test_not_home_moves_to_tomorrow(text, lang, who):
    r = p(text, lang)
    assert r.intent == "not_home" and not r.issues
    assert val(r, "person")["beneficiary_id"] == ID[who]
    assert val(r, "next_visit_date") == "2026-12-13"
    assert "13" in r.readback and not r.high_risk


def test_not_home_with_a_day():
    r = p("Padma not at home, come on the 18th")
    assert r.intent == "not_home" and val(r, "next_visit_date") == "2026-12-18"


def test_two_lakshmis_are_asked_with_the_husband():
    r = p("Lakshmi not at home")
    assert r.intent == "not_home" and r.issues[0]["code"] == "ambiguous_person"
    assert "husband" in r.prompt
    r = p("Ramesh's Lakshmi not at home")
    assert not r.issues and val(r, "person")["beneficiary_id"] == ID["lakshmi_r"]


def test_unknown_or_missing_name_asks_whose_house():
    for text in ("not at home", "Vanitha not at home"):
        r = p(text)
        assert r.intent == "not_home" and r.issues and "Whose house" in r.prompt


def test_a_visit_with_values_is_still_a_visit():
    r = p("Padma not at home yesterday, today BP 120/80")
    assert r.intent == "visit" and val(r, "bp") == {"sys": 120, "dia": 80}
