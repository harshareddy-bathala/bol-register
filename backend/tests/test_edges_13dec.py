"""Edge cases found in the 13 Dec sweep (parser, exports, limits)."""
import pytest


def parse(c, text, lang="en"):
    return c.post("/api/parse", json={"transcript": text, "language": lang, "languages": [lang, "en"]}).json()


def who(r):
    p = (r["fields"].get("person") or {}).get("value") or {}
    return None if p.get("new") else p.get("name_latin")


@pytest.mark.parametrize("text,lang,day", [
    ("Padma not at home come on 31st", "en", 31),
    ("Padma not at home, come on 25th", "en", 25),
    ("పద్మ ఇంట్లో లేదు, 25 న రండి", "te", 25),
    ("पद्मा घर पर नहीं थी, 25 को आना", "hi", 25),
])
def test_not_at_home_keeps_her_and_the_day(client, text, lang, day):
    r = parse(client, text, lang)
    assert r["intent"] == "not_home" and who(r) == "Padma" and not r["issues"]
    assert int(r["fields"]["next_visit_date"]["value"][-2:]) == day


def test_not_at_home_on_a_weekday(client):
    from datetime import date
    r = parse(client, "Padma not at home come on Monday")
    assert who(r) == "Padma" and date.fromisoformat(r["fields"]["next_visit_date"]["value"]).weekday() == 0


def test_real_denial_still_switches_person(client):
    assert who(parse(client, "Padma not, Sunitha BP 120 by 80")) == "Sunitha"
    assert who(parse(client, "not Padma, Sunitha BP 120 by 80")) == "Sunitha"


@pytest.mark.parametrize("text,lang", [("Padma BP 130 by 90 no 140 by 90", "en"),
                                        ("పద్మ BP 130 by 90 కాదు 140 by 90", "te"),
                                        ("पद्मा BP 130 by 90 नहीं 140 by 90", "hi")])
def test_no_corrects_the_bp_she_just_said(client, text, lang):
    assert parse(client, text, lang)["fields"]["bp"]["value"] == {"sys": 140, "dia": 90}


def test_no_before_a_sign_is_not_a_bp_correction(client):
    r = parse(client, "Padma BP 130 by 90, no swelling")
    assert r["fields"]["bp"]["value"] == {"sys": 130, "dia": 90}


def test_a_womans_weight_under_25_kg_is_asked_again(client):
    assert "weight_out_of_range" in [i["code"] for i in parse(client, "Padma had a baby boy, weight 2.5 kg")["issues"]]
    assert not parse(client, "Padma weight 52 kg")["issues"]
    assert not parse(client, "Renuka baby weight 2.8 kg")["issues"]  # a newborn's weight is fine


def test_csv_exports_open_in_excel(client):
    assert client.get("/api/anm/export.csv").content.startswith("﻿".encode())
    assert client.get("/api/incentive/export.csv").content.startswith("﻿".encode())


def test_incentive_month_far_future_is_refused_not_a_crash(client):
    assert client.get("/api/incentive", params={"month": "9999-12"}).status_code == 422


def test_people_list_month_moves_on(client):
    """The list shows the month now, the same as the Ask answers, not the month last said."""
    from sqlmodel import Session
    from app.ask_rules import _month_now
    from app.db import get_engine
    from app.models import Beneficiary
    from app.timeutil import today
    rows = {b["id"]: b["pregnancy_month"] for b in client.get("/api/beneficiaries").json()}
    with Session(get_engine()) as s:
        for b in s.exec(__import__("sqlmodel").select(Beneficiary)).all():
            if b.category == "pregnant":
                assert rows[b.id] == _month_now(s, b, today()), b.name_latin


def test_exactly_one_bom(client):
    for url in ("/api/anm/export.csv", "/api/incentive/export.csv"):
        body = client.get(url).content
        assert body.startswith("﻿".encode()) and not body[3:].startswith("﻿".encode()), url


def test_unknown_name_must_be_words_she_said():
    from app.providers.ask_plan import said_in
    assert said_in("Meena", "did Meena get iron?")
    assert said_in("సుజాత", "సుజాత కి ఐరన్ ఇచ్చానా?")
    assert not said_in("Who will deliver soon? -> month_min 8", "Who will deliver soon?")
    assert not said_in("Meena", "who will deliver soon?")
    assert not said_in("", "anything")


def test_mothers_keep_the_month_last_said(client):
    rows = {b["name_latin"]: b for b in client.get("/api/beneficiaries").json()}
    assert rows["Renuka"]["category"] == "mother" and (rows["Renuka"]["pregnancy_month"] or 0) <= 10


def test_count_is_kept_apart_from_the_first_name(client, monkeypatch):
    from sqlmodel import Session
    from app import ask_select
    from app.db import get_engine
    from app.providers import ask_plan
    from app.timeutil import today
    p = dict(ask_select.EMPTY, month_min=8)
    with Session(get_engine()) as s:
        found = ask_select.run(s, p, today())
        first = ask_select.evidence(s, found, p, today(), "en")[0]["label"]
        rest = " and ".join(x["label"] for x in ask_select.evidence(s, found, p, today(), "en")[1:])
        monkeypatch.setattr(ask_plan, "_call", lambda *a, **k: {"answer": f"{len(found)} {first} and {rest} are due soon.", "person_ids": []})
        answer = ask_plan.phrase(s, "who will deliver soon?", "en", today(), p)[0]
    assert len(found) > 1 and answer.startswith(f"{len(found)}: {first}")
