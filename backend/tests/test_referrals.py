"""The referral loop: high-risk visit -> ANM reply -> read aloud on her phone (12 Dec)."""

from app.timeutil import today


def _fields(**kw):
    return {k: {"value": v, "source_text": "x", "confidence": 0.9} for k, v in kw.items()}


def _padma(client):
    return next(b for b in client.get("/api/beneficiaries").json() if b["name_latin"] == "Padma")


def _save(client, bid, confirmed=True, **f):
    return client.post("/api/visits", json={"beneficiary_id": bid, "confirmed": confirmed, "fields": _fields(**f)}).json()


def _open(client):
    return [r for r in client.get("/api/anm/referrals").json() if r["status"] == "open"]


def test_seed_has_one_answered_and_heard_referral(client):
    refs = client.get("/api/anm/referrals").json()
    assert len(refs) == 1 and refs[0]["status"] == "answered" and refs[0]["heard_at"]
    assert client.get("/api/today").json()["replies"] == []


def test_confirmed_high_risk_visit_opens_one_referral(client):
    bid = _padma(client)["id"]
    r = _save(client, bid, bp={"sys": 150, "dia": 100})
    assert r["referral_id"]
    _save(client, bid, bp={"sys": 152, "dia": 100})  # a second visit updates it, no duplicate
    mine = [x for x in _open(client) if x["beneficiary_id"] == bid]
    assert len(mine) == 1 and mine[0]["reasons"] == ["bp_high"]
    row = next(x for x in client.get("/api/anm/high-risk").json() if x["beneficiary_id"] == bid)
    assert row["referral"]["status"] == "open" and row["referral"]["visit"]["bp"] == "152/100"


def test_unconfirmed_or_normal_visit_opens_nothing(client):
    bid = _padma(client)["id"]
    assert _save(client, bid, confirmed=False, bp={"sys": 150, "dia": 100})["referral_id"] is None
    assert _save(client, bid, bp={"sys": 110, "dia": 70})["referral_id"] is None
    assert not [x for x in _open(client) if x["beneficiary_id"] == bid]


def test_correction_that_clears_risk_cancels_it(client):
    bid = _padma(client)["id"]
    vid = _save(client, bid, bp={"sys": 150, "dia": 80})["visit"]["id"]
    assert [x for x in _open(client) if x["beneficiary_id"] == bid]
    client.patch(f"/api/visits/{vid}", json={"fields": _fields(bp={"sys": 115, "dia": 80})})
    assert not [x for x in _open(client) if x["beneficiary_id"] == bid]


def test_anm_reply_reaches_her_phone_in_her_language(client):
    bid = _padma(client)["id"]
    ref = _save(client, bid, bp={"sys": 150, "dia": 100})["referral_id"]
    r = client.patch(f"/api/anm/referrals/{ref}", json={"outcome": "come_to_phc", "note": "Thursday 10 am"})
    assert r.status_code == 200 and r.json()["status"] == "answered"
    replies = client.get("/api/today?lang=te").json()["replies"]
    assert len(replies) == 1 and "PHC" in replies[0]["text"] and "పద్మ" in replies[0]["text"] and "Thursday" in replies[0]["text"]
    en = client.get("/api/today?lang=en").json()["replies"][0]["text"]
    assert en == "Reply from the ANM: bring Padma to the PHC. Note: Thursday 10 am."
    client.post(f"/api/referrals/{ref}/heard")
    assert client.get("/api/today").json()["replies"] == []


def test_bad_outcome_is_refused(client):
    ref = client.get("/api/anm/referrals").json()[0]["id"]
    assert client.patch(f"/api/anm/referrals/{ref}", json={"outcome": "give_medicine"}).status_code == 422


def test_what_did_the_anm_say(client):
    bid = _padma(client)["id"]
    ref = _save(client, bid, bp={"sys": 150, "dia": 100})["referral_id"]
    client.patch(f"/api/anm/referrals/{ref}", json={"outcome": "will_visit"})
    a = client.post("/api/ask", json={"transcript": "ANM ఏం చెప్పింది?", "language": "te"}).json()
    assert "ANM పద్మ ఇంటికి వస్తారు" in a["answer_text"]
    assert client.get("/api/today").json()["replies"] == []  # asking counts as hearing it


def test_followup_visits_count_on_her_claim_up_to_three():
    from datetime import timedelta

    from app.incentive import activities
    from app.models import Visit

    referred_on = today() - timedelta(days=10)
    later = Visit(beneficiary_id=3, visit_date=today(), visit_type="anc", language="te", confirmed=True)
    same_day = Visit(beneficiary_id=3, visit_date=referred_on, visit_type="anc", language="te", confirmed=True)
    other = Visit(beneficiary_id=4, visit_date=today(), visit_type="anc", language="te", confirmed=True)
    assert "referral_followup" in activities(later, {3: referred_on})
    assert "referral_followup" not in activities(same_day, {3: referred_on})
    assert "referral_followup" not in activities(other, {3: referred_on})


def test_claim_caps_followups_at_three(client):
    from datetime import timedelta

    from sqlmodel import Session

    from app import db
    from app.incentive import claim
    from app.models import Visit

    lak = next(b for b in client.get("/api/beneficiaries").json() if b["relation_name"] == "Suresh")
    with Session(db.get_engine()) as s:  # the seeded referral is 7 days old: 5 confirmed visits since
        for d in range(1, 6):
            s.add(Visit(beneficiary_id=lak["id"], visit_date=today() - timedelta(days=d - 1), visit_type="general",
                        language="te", confirmed=True))
        s.commit()
        lines = {ln["code"]: ln for ln in claim(s, f"{today():%Y-%m}")["lines"]}
    if today().day >= 5:  # all five visits fall in this month
        assert lines["referral_followup"]["count"] == 3 and lines["referral_followup"]["amount"] == 300


def test_summary_counts_open_referrals(client):
    bid = _padma(client)["id"]
    _save(client, bid, bp={"sys": 150, "dia": 100})
    s = client.get("/api/anm/summary").json()["referrals"]
    assert s["open"] == 1 and s["median_reply_minutes"] == 120
