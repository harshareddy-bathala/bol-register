"""Today shows one card per person per day; the incentive counts a house once a
day; People search by sound (GET /api/beneficiaries/search)."""

import pytest

from app.incentive import rules

RATES = {a["code"]: a["rate"] for a in rules()["activities"]}


def _fields(**kw):
    return {k: {"value": v, "source_text": "x", "confidence": 0.9} for k, v in kw.items()}


def _save(client, bid, confirmed=True, visit_type="anc", **fields):
    r = client.post("/api/visits", json={"beneficiary_id": bid, "visit_type": visit_type, "language": "te",
                                         "fields": _fields(**fields), "confirmed": confirmed})
    assert r.status_code == 201, r.text
    return r.json()


def _visit_id(res):
    return res["visit"]["id"]


def _visited(client, bid):
    return [v for v in client.get("/api/today").json()["visited"] if v["beneficiary_id"] == bid]


# ---- Today: one entry per person per day -------------------------------------------

def test_two_visits_same_day_are_one_card(client):
    first = _save(client, 3, bp={"sys": 150, "dia": 100})  # high risk
    second = _save(client, 3, confirmed=False, bp={"sys": 120, "dia": 80})  # later, normal, not confirmed
    cards = _visited(client, 3)
    assert len(cards) == 1
    card = cards[0]
    assert card["visit_id"] == _visit_id(second) != _visit_id(first)  # the latest visit
    assert card["high_risk"] is True and "bp_high" in card["risk_reasons"]  # any visit that day
    assert card["confirmed"] is False  # as the latest one


def test_high_risk_count_is_per_person(client):
    for bid in (3, 4):
        _save(client, bid, bp={"sys": 150, "dia": 100})
        _save(client, bid, bp={"sys": 152, "dia": 100})
    visited = client.get("/api/today").json()["visited"]
    ids = [v["beneficiary_id"] for v in visited]
    assert len(ids) == len(set(ids))
    assert sum(1 for v in visited if v["high_risk"] and v["beneficiary_id"] in (3, 4)) == 2


def test_reasons_merged_from_every_visit_that_day(client):
    _save(client, 5, bp={"sys": 150, "dia": 100})
    _save(client, 5, danger_signs=["bleeding"])
    [card] = _visited(client, 5)
    assert card["risk_reasons"] == ["bleeding", "bp_high"]  # latest visit's first, then the earlier one's


# ---- Incentive: per-visit activities once per person per day ------------------------

def test_ifa_twice_same_day_counts_once(client):
    ifa = [{"name": "IFA", "quantity": 30, "given": True}]
    _save(client, 6, medicines=ifa)
    once = client.get("/api/incentive").json()
    _save(client, 6, medicines=ifa)
    twice = client.get("/api/incentive").json()
    assert twice["total"] == once["total"]
    assert twice["visits_counted"] == once["visits_counted"]


def test_ifa_for_two_people_counts_twice(client):
    ifa = [{"name": "IFA", "quantity": 30, "given": True}]
    before = client.get("/api/incentive").json()
    _save(client, 7, visit_type="general", medicines=ifa)
    _save(client, 9, visit_type="general", medicines=ifa)
    after = client.get("/api/incentive").json()
    assert after["total"] - before["total"] == 2 * RATES["ifa_given"]


# ---- People search by sound -----------------------------------------------------------

def _ids_named(client, latin):
    return {b["id"] for b in client.get("/api/beneficiaries").json() if b["name_latin"] == latin}


def test_list_rows_carry_phonetic_key(client):
    rows = client.get("/api/beneficiaries").json()
    lakshmis = [b for b in rows if b["name_latin"] == "Lakshmi"]
    assert len(lakshmis) == 2 and {b["phonetic_key"] for b in lakshmis} == {"laksmi"}
    assert all(b["phonetic_key"] for b in rows)


@pytest.mark.parametrize("q", ["laxmi", "Lakshmee", "लक्ष्मी", "లక్ష్మి", "லக்ஷ்மி", "lak"])
def test_search_finds_both_lakshmis(client, q):
    r = client.get("/api/beneficiaries/search", params={"q": q})
    assert r.status_code == 200
    body = r.json()
    lakshmis = _ids_named(client, "Lakshmi")
    assert lakshmis <= set(body["ids"])
    assert set(body["ids"][:2]) == lakshmis  # best first
    assert all(x["match"] == "name" for x in body["results"] if x["id"] in lakshmis)


def test_search_is_specific(client):
    ids = client.get("/api/beneficiaries/search", params={"q": "Padma"}).json()["ids"]
    assert ids == list(_ids_named(client, "Padma"))


def test_search_by_husband(client):
    body = client.get("/api/beneficiaries/search", params={"q": "Ramesh"}).json()
    [hit] = body["results"]
    assert hit["match"] == "relation"
    assert client.get(f"/api/beneficiaries/{hit['id']}").json()["beneficiary"]["relation_name"] == "Ramesh"


@pytest.mark.parametrize("q", ["", "   ", "123", "zzzzqq"])
def test_search_nothing(client, q):
    assert client.get("/api/beneficiaries/search", params={"q": q}).json()["ids"] == []


def test_person_route_still_works(client):
    assert client.get("/api/beneficiaries/1").status_code == 200
    assert client.get("/api/beneficiaries/999").status_code == 404
