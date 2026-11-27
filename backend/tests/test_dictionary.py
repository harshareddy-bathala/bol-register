"""Her personal dictionary: a name heard wrongly, then corrected, matches next time."""

SAID = "లచ్చమ్మకి BP నూట ఇరవై by ఎనభై"


def _parse(client, text=SAID):
    return client.post("/api/parse", json={"transcript": text, "language": "te", "languages": ["te", "en"]}).json()


def _fields(**kw):
    return {k: {"value": v, "source_text": "x", "confidence": 0.9} for k, v in kw.items()}


def _ramesh_lakshmi(client):
    people = client.get("/api/beneficiaries").json()
    return next(p["id"] for p in people if p["name_latin"] == "Lakshmi" and p["relation_name"] == "Ramesh")


def test_unknown_name_is_learned_and_matches_next_time(client):
    first = _parse(client)
    assert any(i["code"] == "unknown_person" for i in first["issues"])
    bid = _ramesh_lakshmi(client)
    r = client.post("/api/visits", json={"beneficiary_id": bid, "fields": _fields(bp={"sys": 120, "dia": 80}),
                                         "heard_name": "లచ్చమ్మకి"})
    assert r.status_code == 201 and r.json()["learned"] == "లచ్చమ్మ"
    again = _parse(client)
    assert again["fields"]["person"]["value"]["beneficiary_id"] == bid  # straight to Ramesh's Lakshmi
    assert not any(i["code"] in ("unknown_person", "ambiguous_person") for i in again["issues"])
    words = client.get("/api/dictionary").json()
    assert words[0]["heard"] == "లచ్చమ్మ" and words[0]["beneficiary_id"] == bid


def test_nothing_learned_when_name_already_matches(client):
    bid = _ramesh_lakshmi(client)
    r = client.post("/api/visits", json={"beneficiary_id": bid, "fields": _fields(bp={"sys": 120, "dia": 80}),
                                         "heard_name": "లక్ష్మికి"})
    assert r.json()["learned"] is None
    assert client.get("/api/dictionary").json() == []


def test_unconfirmed_visit_learns_nothing(client):
    bid = _ramesh_lakshmi(client)
    client.post("/api/visits", json={"beneficiary_id": bid, "fields": _fields(bp={"sys": 120, "dia": 80}),
                                     "heard_name": "లచ్చమ్మ", "confirmed": False})
    assert client.get("/api/dictionary").json() == []


def test_learned_once(client):
    bid = _ramesh_lakshmi(client)
    for _ in range(2):
        client.post("/api/visits", json={"beneficiary_id": bid, "fields": _fields(bp={"sys": 120, "dia": 80}),
                                         "heard_name": "లచ్చమ్మ"})
    assert len(client.get("/api/dictionary").json()) == 1
