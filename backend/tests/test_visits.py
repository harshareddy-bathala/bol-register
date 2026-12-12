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


def _by_name(client, name):
    return next(b for b in client.get("/api/beneficiaries").json() if b["name_latin"] == name)


def test_correcting_a_misheard_bp_clears_the_flag(client):
    padma = _by_name(client, "Padma")
    assert padma["high_risk"] is False
    vid = client.post("/api/visits", json={"beneficiary_id": padma["id"], "fields": _fields(bp={"sys": 150, "dia": 80})}).json()["visit"]["id"]
    assert _by_name(client, "Padma")["high_risk"] is True
    client.patch(f"/api/visits/{vid}", json={"fields": _fields(bp={"sys": 115, "dia": 80})})
    assert _by_name(client, "Padma")["high_risk"] is False


def test_a_correction_keeps_reasons_from_other_visits(client):
    lak = next(b for b in client.get("/api/beneficiaries").json() if b["relation_name"] == "Suresh")
    assert lak["high_risk"] is True  # seeded: BP 150/96 + swelling
    vid = client.post("/api/visits", json={"beneficiary_id": lak["id"], "fields": _fields(bp={"sys": 120, "dia": 80})}).json()["visit"]["id"]
    client.patch(f"/api/visits/{vid}", json={"fields": _fields(bp={"sys": 118, "dia": 78})})
    assert next(b for b in client.get("/api/beneficiaries").json() if b["id"] == lak["id"])["high_risk"] is True


def test_delivered_moves_her_to_mothers(client):
    padma = _by_name(client, "Padma")
    client.post("/api/visits", json={"beneficiary_id": padma["id"], "visit_type": "pnc", "confirmed": True,
                                     "fields": _fields(weight_kg=50)})
    assert _by_name(client, "Padma")["category"] == "mother"


def test_unconfirmed_visit_can_be_heard_and_confirmed_later(client):
    """An amber visit carries its read-back on Today; PATCH confirmed=true then closes the due item."""
    bid = _lakshmi_suresh(client)
    r = client.post("/api/visits", json={
        "beneficiary_id": bid, "language": "en", "transcript": "t", "confirmed": False,
        "fields": _fields(pregnancy_month=6, bp={"sys": 120, "dia": 80}),
    })
    vid = r.json()["visit"]["id"]
    body = client.get("/api/today?lang=en").json()
    amber = next(v for v in body["visited"] if v["visit_id"] == vid)
    assert amber["confirmed"] is False and "120/80" in amber["readback"] and amber["readback"].endswith("?")
    assert any(i["beneficiary_id"] == bid for i in body["items"])  # still due
    assert client.patch(f"/api/visits/{vid}", json={"confirmed": True}).json()["changed"] == ["confirmed"]
    body = client.get("/api/today?lang=en").json()
    done = next(v for v in body["visited"] if v["visit_id"] == vid)
    assert done["confirmed"] is True and done["readback"] == ""
    assert all(i["beneficiary_id"] != bid for i in body["items"])


def _open_due(client, bid):
    return sorted(d["due_date"] for d in client.get(f"/api/beneficiaries/{bid}").json()["due_items"] if not d["done"])


def test_correcting_next_date_earlier_moves_the_booking(client):
    bid = _lakshmi_suresh(client)
    later, sooner = (today() + timedelta(days=20)).isoformat(), (today() + timedelta(days=10)).isoformat()
    vid = client.post("/api/visits", json={"beneficiary_id": bid, "fields": _fields(next_visit_date=later)}).json()["visit"]["id"]
    assert later in _open_due(client, bid)
    r = client.patch(f"/api/visits/{vid}", json={"fields": _fields(next_visit_date=sooner)})
    assert r.status_code == 200 and r.json()["due_created"] == sooner
    assert sooner in _open_due(client, bid) and later not in _open_due(client, bid)


def test_clearing_next_date_takes_the_booking_back(client):
    bid = _lakshmi_suresh(client)
    later = (today() + timedelta(days=20)).isoformat()
    vid = client.post("/api/visits", json={"beneficiary_id": bid, "fields": _fields(next_visit_date=later)}).json()["visit"]["id"]
    r = client.patch(f"/api/visits/{vid}", json={"fields": {"next_visit_date": {"value": None}}})
    assert r.status_code == 200 and r.json()["changed"] == ["next_visit_date"]
    assert later not in _open_due(client, bid)


def test_resent_visit_is_saved_once(client):
    """A weak signal lost the reply; the phone sends the same visit again with the same id."""
    bid = _lakshmi_suresh(client)
    body = {"beneficiary_id": bid, "client_id": "a1b2c3d4e5f60718293a4b5c6d7e8f90",
            "fields": _fields(bp={"sys": 150, "dia": 95}, next_visit_date=(today() + timedelta(days=7)).isoformat())}
    first = client.post("/api/visits", json=body).json()
    again = client.post("/api/visits", json=body)
    assert again.status_code == 201 and again.json()["duplicate"] is True
    assert again.json()["visit"]["id"] == first["visit"]["id"] and again.json()["high_risk"] is True
    assert again.json()["referral_id"] == first["referral_id"]
    visits = client.get(f"/api/beneficiaries/{bid}").json()["visits"]
    assert sum(1 for v in visits if v["id"] == first["visit"]["id"]) == 1 and len(visits) == len(
        [v for v in visits if v.get("client_id") != body["client_id"]]) + 1


def test_client_id_shape_is_checked(client):
    bid = _lakshmi_suresh(client)
    assert client.post("/api/visits", json={"beneficiary_id": bid, "client_id": "x';--"}).status_code == 422


def test_hb_correction_is_logged_as_numbers(client):
    from sqlmodel import Session, select

    from app import db
    from app.models import CorrectionLog

    bid = _lakshmi_suresh(client)
    vid = client.post("/api/visits", json={"beneficiary_id": bid, "fields": _fields(hb=9.5)}).json()["visit"]["id"]
    assert client.patch(f"/api/visits/{vid}", json={"fields": _fields(hb=9.5)}).json()["changed"] == []  # same value: no log
    assert client.patch(f"/api/visits/{vid}", json={"fields": _fields(hb=10.5)}).json()["changed"] == ["hb"]
    with Session(db.get_engine()) as s:
        log = s.exec(select(CorrectionLog).where(CorrectionLog.visit_id == vid)).all()
    assert [(c.old_value, c.new_value) for c in log] == [("9.5", "10.5")]
