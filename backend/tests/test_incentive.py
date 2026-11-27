"""Monthly incentive claim from confirmed visits (sample rates) and 'registers filled'."""

from datetime import timedelta

import pytest

from app.incentive import month_range, rules
from app.timeutil import today

RATES = {a["code"]: a["rate"] for a in rules()["activities"]}


def _fields(**kw):
    return {k: {"value": v, "source_text": "x", "confidence": 0.9} for k, v in kw.items()}


def _month():
    return today().strftime("%Y-%m")


def _save(client, bid, confirmed=True, **fields):
    r = client.post("/api/visits", json={"beneficiary_id": bid, "visit_type": "anc", "language": "te",
                                         "fields": _fields(**fields), "confirmed": confirmed})
    assert r.status_code == 201, r.text
    return r.json()


def test_month_range():
    assert [d.isoformat() for d in month_range("2026-12")] == ["2026-12-01", "2027-01-01"]


def test_claim_grows_with_a_confirmed_visit(client):
    before = client.get("/api/incentive").json()
    assert before["month"] == _month() and "Sample rates" in before["note"]
    _save(client, 3, bp={"sys": 120, "dia": 80}, medicines=[{"name": "IFA", "quantity": 30, "given": True}])
    after = client.get("/api/incentive").json()
    gained = after["total"] - before["total"]
    # IFA always counts; the ANC line only if Padma had no ANC visit this month yet.
    assert gained in (RATES["ifa_given"], RATES["ifa_given"] + RATES["anc_checkup"])


def test_once_a_month_activities_count_once_per_person(client):
    _save(client, 3, bp={"sys": 120, "dia": 80})
    mid = client.get("/api/incentive").json()
    _save(client, 3, bp={"sys": 122, "dia": 80})
    assert client.get("/api/incentive").json()["total"] == mid["total"]


def test_high_risk_and_unconfirmed(client):
    before = client.get("/api/incentive").json()
    _save(client, 4, confirmed=False, bp={"sys": 150, "dia": 100})
    pending = client.get("/api/incentive").json()
    assert pending["total"] == before["total"]  # not confirmed -> not claimed
    assert pending["unconfirmed"] == before["unconfirmed"] + 1


def test_registers_updated(client):
    nxt = (today() + timedelta(days=10)).isoformat()
    res = _save(client, 3, bp={"sys": 150, "dia": 96}, pregnancy_month=4, next_visit_date=nxt,
                medicines=[{"name": "IFA", "quantity": 30, "given": True}])
    assert res["registers_updated"] == ["anc", "medicines", "high_risk", "due_list", "incentive", "person"]
    assert _save(client, 3, confirmed=False, bp={"sys": 120, "dia": 80})["registers_updated"] == []


def test_bad_month(client):
    assert client.get("/api/incentive?month=2026-13").status_code == 422


def test_csv(client):
    r = client.get("/api/incentive/export.csv")
    assert r.status_code == 200 and "TOTAL" in r.text and "Sample rates" in r.text


def test_summary_has_claim(client):
    asha = client.get("/api/anm/summary").json()["ashas"][0]
    assert asha["claim_month"] == _month()
    assert asha["claim_total"] == client.get("/api/incentive").json()["total"]


@pytest.mark.parametrize("question,lang", [
    ("ఈ నెల నా incentive ఎంత?", "te"),
    ("ఈ నెల నా ఇన్సెంటివ్ ఎంత", "te"),
    ("इस महीने मेरा इंसेंटिव कितना है", "hi"),
    ("how much is my incentive this month", "en"),
    ("இந்த மாதம் என் ஊக்கத்தொகை எவ்வளவு", "ta"),
    ("ಈ ತಿಂಗಳ ನನ್ನ ಪ್ರೋತ್ಸಾಹಧನ ಎಷ್ಟು", "kn"),
    ("ഈ മാസം എന്റെ ഇൻസെന്റീവ് എത്ര", "ml"),
])
def test_ask_incentive_by_voice(client, question, lang):
    total = client.get("/api/incentive").json()["total"]
    parsed = client.post("/api/parse", json={"transcript": question, "language": lang, "languages": [lang]}).json()
    assert parsed["intent"] == "ask_incentive"
    res = client.post("/api/ask", json={"transcript": question, "language": lang, "languages": [lang]}).json()
    assert res["intent"] == "ask_incentive" and res["claim"]["total"] == total
    if total:
        assert str(total) in res["answer_text"]
