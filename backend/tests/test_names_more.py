"""Namesakes with the same relation (village decides) and multi-word names."""

from datetime import date

import pytest

from app.parser.names import Person, phonetic_key
from app.parser.parse import Context, parse
from tests.test_parser import ID, PEOPLE_LIST

TODAY = date(2026, 11, 27)
# A second "Lakshmi, wife of Ramesh", in another village (fake).
TWIN = Person(98, "లక్ష్మి", "Lakshmi", phonetic_key("Lakshmi"), "wife_of", "Ramesh", "రమేష్", "Gonipeta", "pregnant")
VSL = Person(99, "వెంకట సత్య లక్ష్మి", "Venkata Satya Lakshmi", phonetic_key("Venkata Satya Lakshmi"),
             "wife_of", "Ramana", "రమణ", "Gonipeta", "pregnant")
PEOPLE = PEOPLE_LIST + [TWIN, VSL]


def p(text, lang="te", **ctx):
    return parse(text, lang, PEOPLE, TODAY, ["te", "hi", "en"], Context(**ctx) if ctx else None)


# ---- Same name, same husband: ask with the village; a village answer picks ------------

@pytest.mark.parametrize("lang,village_word", [
    ("te", "ఊరి"), ("hi", "गाँव"), ("en", "from"), ("ta", "ஊர்"), ("kn", "ಊರಿನ"), ("ml", "-ലെ"),
])
def test_twins_are_asked_with_the_village(lang, village_word):
    r = p("రమేష్ భార్య లక్ష్మికి ఎనిమిది నెలలు", lang)
    ids = sorted(c["id"] for c in r.beneficiary_candidates)
    assert ids == sorted([ID["lakshmi_r"], 98])
    assert "ambiguous_person" in [i["code"] for i in r.issues]
    assert village_word in r.prompt
    first = next(x for x in PEOPLE if x.id == r.beneficiary_candidates[0]["id"])
    assert first.village in r.prompt


def test_different_husbands_keep_the_short_question():
    r = parse("లక్ష్మికి ఎనిమిది నెలలు", "te", PEOPLE_LIST, TODAY, ["te"])
    assert r.prompt.endswith("లక్ష్మి ఆ?") and "ఊరి" not in r.prompt


@pytest.mark.parametrize("answer,who", [("రాప్తాడు", "lakshmi_r"), ("Gonipeta", 98), ("గోనిపేట ఊరు", 98), ("Rapthadu", "lakshmi_r")])
def test_village_answer_picks_the_namesake(answer, who):
    card = p("రమేష్ భార్య లక్ష్మికి ఎనిమిది నెలలు")
    r = p(answer, fields=card.fields, candidates=[c["id"] for c in card.beneficiary_candidates])
    want = ID[who] if isinstance(who, str) else who
    assert r.intent == "person" and r.fields["person"]["value"]["beneficiary_id"] == want
    assert r.fields["pregnancy_month"]["value"] == 8  # the rest of the card stays
    assert r.issues == []


def test_bare_yes_is_still_just_yes():
    card = p("రమేష్ భార్య లక్ష్మికి ఎనిమిది నెలలు")
    r = p("అవును", fields=card.fields, candidates=[c["id"] for c in card.beneficiary_candidates])
    assert r.intent == "confirm_yes" and "person" not in r.fields  # the app must not pick on it


def test_village_shared_by_both_does_not_pick():
    card = p("లక్ష్మికి ఎనిమిది నెలలు")
    ids = [c["id"] for c in card.beneficiary_candidates]  # Lakshmi (Ramesh) Rapthadu, (Suresh) Gonipeta, twin Gonipeta
    r = p("Gonipeta", fields=card.fields, candidates=ids)
    assert r.intent != "person"


# ---- Multi-word names ----------------------------------------------------------------

@pytest.mark.parametrize("text,lang", [
    ("వెంకట సత్య లక్ష్మికి ఏడు నెలలు", "te"),
    ("Venkata Satya Lakshmi 7 months", "en"),
    ("venkata satya laxmi ki 7 months", "en"),
    ("वेंकट सत्य लक्ष्मी को सात महीने", "hi"),
])
def test_multi_word_name(text, lang):
    r = p(text, lang)
    assert [c["id"] for c in r.beneficiary_candidates] == [99]
    assert r.fields["person"]["value"]["beneficiary_id"] == 99
    assert r.fields["pregnancy_month"]["value"] == 7


def test_single_lakshmi_does_not_pick_the_multi_word_one():
    r = parse("లక్ష్మికి ఏడు నెలలు", "te", PEOPLE_LIST + [VSL], TODAY, ["te"])
    assert 99 not in [c["id"] for c in r.beneficiary_candidates]


def test_parse_api_accepts_candidates(client):
    body = {"transcript": "Rapthadu", "language": "te", "languages": ["te"],
            "context": {"fields": {}, "candidates": [ID["lakshmi_r"], ID["lakshmi_s"]]}}
    r = client.post("/api/parse", json=body).json()
    assert r["intent"] == "person" and r["fields"]["person"]["value"]["beneficiary_id"] == ID["lakshmi_r"]
