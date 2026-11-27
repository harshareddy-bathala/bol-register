"""Saving visits: validation, risk, due items, timeline, Today."""

from datetime import timedelta

from app.timeutil import today


def _lakshmi_suresh(client):
    items = client.get("/api/today").json()["items"]
    return next(i for i in items if i["relation_name"] == "Suresh")["beneficiary_id"]


def _fields(**kw):
    return {k: {"value": v, "source_text": "x", "confidence": 0.9} for k, v in kw.items()}


def test_save_visit_closes_due_and_creates_next(client):
    bid = _lakshmi_suresh(client)
    nxt = (today() + timedelta(days=10)).isoformat()
    r = client.post("/api/visits", json={
        "beneficiary_id": bid, "language": "te", "transcript": "t", "visit_type": "anc",
        "fields": _fields(pregnancy_month=6, bp={"sys": 120, "dia": 80}, next_visit_date=nxt,
                          medicines=[{"name": "IFA", "quantity": None, "given": True}]),
    })
    assert r.status_code == 201, r.text
    assert r.json()["due_created"] == nxt and r.json()["high_risk"] is False
    body = client.get("/api/today").json()
    assert all(i["beneficiary_id"] != bid for i in body["items"])  # today's due item closed
    assert body["visited"][0]["beneficiary_id"] == bid
    person = client.get(f"/api/beneficiaries/{bid}").json()
    assert person["visits"][0]["bp_sys"] == 120
    assert person["due_items"][0]["due_date"] == nxt and person["due_items"][0]["source"] == "spoken"


def test_server_recomputes_risk(client):
    bid = client.get("/api/beneficiaries").json()[0]["id"]
    r = client.post("/api/visits", json={"beneficiary_id": bid, "fields": _fields(bp={"sys": 150, "dia": 95}, danger_signs=["swelling"])})
    assert r.json()["risk_reasons"] == ["bp_high", "swelling"]
    assert client.get(f"/api/beneficiaries/{bid}").json()["beneficiary"]["high_risk"] is True
    visited = client.get("/api/today").json()["visited"]
    assert visited[0]["high_risk"] is True


def test_invalid_fields_rejected(client):
    bid = client.get("/api/beneficiaries").json()[0]["id"]
    r = client.post("/api/visits", json={"beneficiary_id": bid, "fields": _fields(bp={"sys": 80, "dia": 120})})
    assert r.status_code == 422 and r.json()["detail"]["issues"][0]["code"] == "bp_order"
    past = (today() - timedelta(days=1)).isoformat()
    r = client.post("/api/visits", json={"beneficiary_id": bid, "fields": _fields(next_visit_date=past)})
    assert r.status_code == 422


def test_unknown_beneficiary(client):
    assert client.post("/api/visits", json={"beneficiary_id": 9999, "fields": {}}).status_code == 404
    assert client.get("/api/beneficiaries/9999").status_code == 404


def test_unconfirmed_visit_keeps_due_item(client):
    bid = _lakshmi_suresh(client)
    client.post("/api/visits", json={"beneficiary_id": bid, "confirmed": False, "fields": _fields(pregnancy_month=6)})
    body = client.get("/api/today").json()
    assert any(i["beneficiary_id"] == bid for i in body["items"])
    assert body["visited"][0]["confirmed"] is False


def test_spoken_next_date_replaces_earlier_open_items(client):
    """Visited today and booked for +10 days: the seeded visit tomorrow is no longer due."""
    tomorrow = (today() + timedelta(days=1)).isoformat()
    item = next(i for i in client.get("/api/due?date=" + tomorrow).json()["items"] if i["due_date"] == tomorrow)
    bid = item["beneficiary_id"]
    nxt = (today() + timedelta(days=10)).isoformat()
    client.post("/api/visits", json={"beneficiary_id": bid, "fields": _fields(next_visit_date=nxt)})
    due = client.get(f"/api/beneficiaries/{bid}").json()["due_items"]
    assert [d["due_date"] for d in due] == [nxt]


def test_unconfirmed_visit_keeps_due_items(client):
    bid = _lakshmi_suresh(client)
    before = client.get(f"/api/beneficiaries/{bid}").json()["due_items"]
    client.post("/api/visits", json={"beneficiary_id": bid, "confirmed": False, "fields": {}})
    assert client.get(f"/api/beneficiaries/{bid}").json()["due_items"] == before
