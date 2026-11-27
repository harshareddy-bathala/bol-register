"""New people (POST /api/beneficiaries) and corrections to saved visits (PATCH /api/visits/{id})."""

from datetime import timedelta

from sqlmodel import Session, select

from app import db
from app.models import CorrectionLog
from app.timeutil import today


def _fields(**kw):
    return {k: {"value": v, "source_text": "x", "confidence": 0.9} for k, v in kw.items()}


def test_create_new_person_then_parser_knows_her(client):
    r = client.post("/api/beneficiaries", json={
        "name_native": "సుజాత", "relation_type": "wife_of", "relation_name_native": "రాజు", "pregnancy_month": 6,
    })
    assert r.status_code == 201, r.text
    b = r.json()
    assert (b["name_latin"], b["relation_name"], b["category"]) == ("Sujata", "Raju", "pregnant")
    assert b["village"] == client.get("/api/profile").json()["village"]  # defaults to her village
    assert b["pregnancy_month_at_registration"] == 6

    parsed = client.post("/api/parse", json={"transcript": "సుజాతకి ఆరు నెలలు", "language": "te"}).json()
    assert parsed["issues"] == []
    assert parsed["fields"]["person"]["value"]["beneficiary_id"] == b["id"]


def test_create_person_without_relation(client):
    b = client.post("/api/beneficiaries", json={"name_native": "Geeta"}).json()
    assert (b["relation_type"], b["relation_name"], b["category"]) == ("", "", "other")
    assert client.get(f"/api/beneficiaries/{b['id']}").json()["visits"] == []


def test_create_person_rejects_bad_input(client):
    assert client.post("/api/beneficiaries", json={"name_native": ""}).status_code == 422
    assert client.post("/api/beneficiaries", json={"name_native": "X", "relation_type": "boss_of"}).status_code == 422
    assert client.post("/api/beneficiaries", json={"name_native": "X", "pregnancy_month": 14}).status_code == 422


def test_parse_unknown_person_returns_person_readback(client):
    r = client.post("/api/parse", json={"transcript": "సుజాతకి ఆరు నెలలు", "language": "te"}).json()
    assert r["issues"] == [{"code": "unknown_person", "field": "person"}]
    assert r["prompt"] == "సుజాత కొత్త వాళ్ళా?" and r["person_readback"] == "సుజాత. సరేనా?"


def _saved_visit(client, **fields):
    bid = client.get("/api/beneficiaries").json()[0]["id"]
    r = client.post("/api/visits", json={"beneficiary_id": bid, "fields": _fields(**fields)})
    assert r.status_code == 201, r.text
    return r.json()["visit"]["id"], bid


def _log(visit_id):
    with Session(db.get_engine()) as s:
        return [(c.field, c.old_value, c.new_value) for c in s.exec(select(CorrectionLog).where(CorrectionLog.visit_id == visit_id))]


def test_patch_visit_changes_one_field_and_logs_it(client):
    vid, bid = _saved_visit(client, pregnancy_month=6, bp={"sys": 120, "dia": 80})
    r = client.patch(f"/api/visits/{vid}", json={"fields": _fields(bp={"sys": 150, "dia": 80})})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["changed"] == ["bp"] and body["high_risk"] is True and body["risk_reasons"] == ["bp_high"]
    assert body["visit"]["pregnancy_month"] == 6  # untouched
    assert _log(vid) == [("bp", '{"sys": 120, "dia": 80}', '{"sys": 150, "dia": 80}')]
    assert client.get(f"/api/beneficiaries/{bid}").json()["beneficiary"]["high_risk"] is True


def test_patch_visit_same_value_is_not_logged(client):
    vid, _ = _saved_visit(client, pregnancy_month=6)
    r = client.patch(f"/api/visits/{vid}", json={"fields": _fields(pregnancy_month=6)})
    assert r.json()["changed"] == [] and _log(vid) == []


def test_patch_visit_validates(client):
    vid, _ = _saved_visit(client, pregnancy_month=6)
    r = client.patch(f"/api/visits/{vid}", json={"fields": _fields(bp={"sys": 80, "dia": 120})})
    assert r.status_code == 422 and r.json()["detail"]["issues"][0]["field"] == "bp"
    assert client.patch(f"/api/visits/{vid}", json={"fields": _fields(colour="red")}).status_code == 422
    assert client.patch("/api/visits/9999", json={"fields": {}}).status_code == 404


def test_patch_confirms_an_unconfirmed_visit(client):
    bid = client.get("/api/beneficiaries").json()[0]["id"]
    nxt = (today() + timedelta(days=9)).isoformat()
    vid = client.post("/api/visits", json={
        "beneficiary_id": bid, "confirmed": False, "fields": _fields(next_visit_date=nxt),
    }).json()["visit"]["id"]
    r = client.patch(f"/api/visits/{vid}", json={"confirmed": True}).json()
    assert r["changed"] == ["confirmed"] and r["visit"]["confirmed"] is True and r["due_created"] == nxt
    due = client.get(f"/api/beneficiaries/{bid}").json()["due_items"]
    assert any(d["due_date"] == nxt and d["source"] == "spoken" for d in due)


def test_list_has_people_fields(client):
    rows = client.get("/api/beneficiaries").json()
    assert len(rows) == 10
    for r in rows:
        assert {"last_visit", "pregnancy_month", "next_due", "next_due_kind"} <= r.keys()
    # The seeded high-risk Lakshmi (wife of Suresh) has a visit, a month and an open due item.
    lak = next(r for r in rows if r["name_latin"] == "Lakshmi" and r["relation_name"] == "Suresh")
    assert lak["high_risk"] and lak["last_visit"] and lak["next_due"] and lak["pregnancy_month"]
