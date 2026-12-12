"""Moving a due house: 'not at home' -> tomorrow, or a picked date; never closes it."""
from datetime import timedelta

from app.timeutil import today


def _first_due(client):
    return client.get("/api/today").json()["items"][0]


def test_not_home_moves_to_tomorrow(client):
    item = _first_due(client)
    r = client.patch(f"/api/due/{item['due_id']}", json={"not_home": True})
    assert r.status_code == 200 and r.json()["due_date"] == (today() + timedelta(days=1)).isoformat()
    assert all(i["due_id"] != item["due_id"] for i in client.get("/api/today").json()["items"])
    tomorrow = client.get(f"/api/today?date={(today() + timedelta(days=1)).isoformat()}").json()["items"]
    assert any(i["due_id"] == item["due_id"] for i in tomorrow)


def test_move_to_a_picked_date_and_bad_dates(client):
    item = _first_due(client)
    day = (today() + timedelta(days=5)).isoformat()
    assert client.patch(f"/api/due/{item['due_id']}", json={"due_date": day}).json()["due_date"] == day
    past = (today() - timedelta(days=1)).isoformat()
    assert client.patch(f"/api/due/{item['due_id']}", json={"due_date": past}).status_code == 422
    assert client.patch(f"/api/due/{item['due_id']}", json={}).status_code == 422
    assert client.patch("/api/due/99999", json={"not_home": True}).status_code == 404


def test_move_by_person_takes_her_earliest_open_visit(client):
    item = _first_due(client)
    day = (today() + timedelta(days=3)).isoformat()
    r = client.post(f"/api/due/person/{item['beneficiary_id']}", json={"due_date": day})
    assert r.status_code == 200 and r.json() == {"due_id": item["due_id"], "due_date": day}
    assert client.post("/api/due/person/99999", json={"not_home": True}).status_code == 404


def test_no_due_visit_says_so(client):
    people = client.get("/api/beneficiaries").json()
    idle = next((b for b in people if not b.get("next_due")), None)
    if idle:
        r = client.post(f"/api/due/person/{idle['id']}", json={"not_home": True})
        assert r.status_code == 404 and r.json()["detail"]["error"] == "no_due"
