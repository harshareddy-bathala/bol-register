"""Bad field types from a client are a clear 422, never a 500 or an odd record (added 12 Dec)."""


def _bid(client):
    return client.get("/api/beneficiaries").json()[0]["id"]


def _f(v):
    return {"value": v, "source_text": "x", "confidence": 0.9}


def test_bad_types_are_422(client):
    bid = _bid(client)
    for name, bad in [("weight_kg", "heavy"), ("bp", [120, 80]), ("bp", {"sys": "x", "dia": 80}),
                      ("danger_signs", "bleeding"), ("pregnancy_month", 7.5), ("medicines", "IFA"),
                      ("next_visit_date", 20)]:
        r = client.post("/api/visits", json={"beneficiary_id": bid, "fields": {name: _f(bad)}})
        assert r.status_code == 422, (name, bad, r.status_code)
        assert r.json()["detail"]["issues"][0]["field"] == name


def test_numeric_strings_are_accepted(client):
    bid = _bid(client)
    r = client.post("/api/visits", json={"beneficiary_id": bid, "fields": {"pregnancy_month": _f("7"), "bp": _f({"sys": "120", "dia": 80})}})
    assert r.status_code == 201, r.text


def test_patch_and_parse_context_bad_types(client):
    bid = _bid(client)
    vid = client.post("/api/visits", json={"beneficiary_id": bid, "fields": {"pregnancy_month": _f(6)}}).json()["visit"]["id"]
    assert client.patch(f"/api/visits/{vid}", json={"fields": {"pregnancy_month": _f("x")}}).status_code == 422
    r = client.post("/api/parse", json={"transcript": "BP 120 by 80", "language": "en", "languages": ["en"],
                                         "context": {"fields": {"bp": _f("x")}}})
    assert r.status_code == 422


def test_blank_name_rejected(client):
    assert client.post("/api/beneficiaries", json={"name_native": "   "}).status_code == 422


def test_numbers_too_big_are_422_not_500(client):
    r = client.post("/api/visits", json={"beneficiary_id": 1, "fields": {"pregnancy_month": {"value": "1e400"}}})
    assert r.status_code == 422 and r.json()["detail"]["issues"] == [{"code": "bad_type", "field": "pregnancy_month"}]
    assert client.post("/api/visits", json={"beneficiary_id": 10**30}).status_code == 422
    assert client.patch(f"/api/visits/{10**30}", json={}).status_code == 422
    assert client.get(f"/api/beneficiaries/{10**30}").status_code == 422


def test_ids_and_tags_reject_a_trailing_newline():
    # `$` also matches before a final "\n"; a quoted cookie can carry "\012".
    from app import field_types, sandbox
    assert sandbox.valid("a" * 24) and not sandbox.valid("a" * 24 + "\n")
    assert field_types.tag("rules", "x") == "rules"
    assert field_types.tag("rules\n", "x") == "x"
