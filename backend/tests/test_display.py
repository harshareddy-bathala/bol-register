"""relation_display / name_display: names and relations in the requested language,
built on the server (parse candidates and person, today, people, one person)."""

import pytest

from tests.test_parser import GOLDEN_TE, ID

EXPECT = {  # Lakshmi, wife of Suresh (seeded in Telugu script)
    "hi": ("लक्ष्मी", "सुरेश की पत्नी"),
    "ta": ("லக்ஷ்மி", "சுரேஷ்"),
    "kn": ("ಲಕ್ಷ್ಮಿ", "ಸುರೇಶ್"),
    "ml": ("ലക്ഷ്മി", "സുരേഷ്"),
    "te": ("లక్ష్మి", "సురేష్"),
    "en": ("Lakshmi", "Suresh"),
}
LANGS = list(EXPECT)


def _check(row, lang):
    name, rel = EXPECT[lang]
    assert row["name_display"] == name
    assert rel in row["relation_display"], row["relation_display"]


@pytest.mark.parametrize("lang", LANGS)
def test_parse_candidates_and_person(client, lang):
    body = client.post("/api/parse", json={"transcript": GOLDEN_TE, "language": lang, "languages": ["te", "en"]}).json()
    suresh = next(c for c in body["beneficiary_candidates"] if c["id"] == ID["lakshmi_s"])
    _check(suresh, lang)
    picked = client.post("/api/parse", json={"transcript": "సురేష్ భార్య లక్ష్మికి ఎనిమిది నెలలు", "language": lang,
                                             "languages": ["te"]}).json()
    _check(picked["fields"]["person"]["value"], lang)


@pytest.mark.parametrize("lang", LANGS)
def test_people_and_person(client, lang):
    rows = client.get(f"/api/beneficiaries?lang={lang}").json()
    _check(next(r for r in rows if r["id"] == ID["lakshmi_s"]), lang)
    _check(client.get(f"/api/beneficiaries/{ID['lakshmi_s']}?lang={lang}").json()["beneficiary"], lang)


@pytest.mark.parametrize("lang", LANGS)
def test_today_items_and_visited(client, lang):
    bid = ID["lakshmi_s"]
    r = client.post("/api/visits", json={"beneficiary_id": bid, "visit_type": "anc", "language": "te", "confirmed": True,
                                         "fields": {"bp": {"value": {"sys": 120, "dia": 80}, "source_text": "x", "confidence": 1}}})
    assert r.status_code == 201
    today = client.get(f"/api/today?lang={lang}").json()
    _check(next(v for v in today["visited"] if v["beneficiary_id"] == bid), lang)
    for item in today["items"]:
        assert item["name_display"] and item["relation_display"]


def test_default_is_telugu_and_unknown_lang_is_english(client):
    rows = {r["id"]: r for r in client.get("/api/beneficiaries").json()}
    assert rows[ID["lakshmi_s"]]["relation_display"].startswith("సురేష్")
    rows = {r["id"]: r for r in client.get("/api/beneficiaries?lang=xx").json()}
    assert rows[ID["lakshmi_s"]]["name_display"] == "Lakshmi"


def test_rekha_hindi_name_in_telugu(client):
    rows = {r["id"]: r for r in client.get("/api/beneficiaries?lang=te").json()}
    _ = rows[ID["rekha"]]
    assert rows[ID["rekha"]]["name_display"] == "రేఖ" and rows[ID["rekha"]]["relation_display"].startswith("రాజేశ్")


def test_new_person_relation_display(client):
    body = client.post("/api/parse", json={"transcript": "కొత్త పేరు, సుజాత, రాజు భార్య", "language": "hi",
                                           "languages": ["te", "hi"]}).json()
    rel = body["fields"]["person"]["value"]["relation_display"]
    assert rel.startswith("राज") and rel.endswith("की पत्नी")
