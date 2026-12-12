"""Spoken questions (POST /api/ask), the ANM API, CSV export and demo reset."""

import csv
import io
from datetime import timedelta
from types import SimpleNamespace

from app.ask import answer_text
from app.timeutil import today


def ask(client, text, lang="te"):
    return client.post("/api/ask", json={"transcript": text, "language": lang}).json()


def _p(native, latin, high=False, rel="", rel_name="", rel_native=None):
    return SimpleNamespace(name_native=native, name_latin=latin, relation_type=rel, relation_name=rel_name,
                           relation_name_native=rel_native, high_risk=high)


# ---- /api/ask --------------------------------------------------------------------

def test_ask_tomorrow_telugu(client):
    r = ask(client, "రేపు ఎవరి ఇంటికి వెళ్లాలి?")
    tomorrow = (today() + timedelta(days=1)).isoformat()
    assert r["intent"] == "ask_tomorrow" and r["date"] == tomorrow
    assert len(r["items"]) == 4 and all(i["due_date"] == tomorrow for i in r["items"])
    assert r["answer_text"].startswith("రేపు 4 ఇళ్ళు: ")


def test_ask_today_high_risk_first(client):
    r = ask(client, "ఈరోజు ఎవరి ఇంటికి వెళ్లాలి?")
    assert r["intent"] == "ask_today" and len(r["items"]) == 5  # 4 today + 1 overdue
    assert r["items"][0]["high_risk"] is True
    assert r["answer_text"].startswith("ఈరోజు 5 ఇళ్ళు: లక్ష్మి — హై రిస్క్, ")


def test_ask_hindi_and_english(client):
    assert ask(client, "कल किसके घर जाना है?", "hi")["answer_text"].startswith("कल 4 घर: ")
    assert ask(client, "who is due today", "en")["answer_text"].startswith("Today, 5 houses: Lakshmi — high risk")


def test_ask_south_indian(client):
    assert ask(client, "நாளை யார் வீட்டுக்குப் போக வேண்டும்?", "ta")["answer_text"].startswith("நாளை 4 வீடுகள்: ")
    assert ask(client, "ನಾಳೆ ಯಾರ ಮನೆಗೆ ಹೋಗಬೇಕು?", "kn")["intent"] == "ask_tomorrow"
    assert ask(client, "നാളെ ആരുടെ വീട്ടിൽ പോകണം?", "ml")["intent"] == "ask_tomorrow"


def test_ask_unclear(client):
    r = ask(client, "హలో")
    assert r["intent"] == "unclear" and r["items"] == []
    assert r["answer_text"] == "అడగండి: రేపు ఎవరి ఇంటికి వెళ్లాలి? లేదా లక్ష్మి BP ఎంత?"


def test_ask_comes_from_the_database(client):
    """Saving a visit closes today's due item, so the answer changes."""
    first = ask(client, "ఈరోజు ఎవరు?")["items"][0]["beneficiary_id"]
    client.post("/api/visits", json={"beneficiary_id": first, "fields": {}})
    after = ask(client, "ఈరోజు ఎవరు?")
    assert len(after["items"]) == 4 and all(i["beneficiary_id"] != first for i in after["items"])


def test_answer_text_nothing_due():
    assert answer_text("tomorrow", [], "te") == "రేపు ఎవరి ఇంటికీ వెళ్ళనవసరం లేదు."
    assert answer_text("today", [], "en") == "No houses are due today."


def test_answer_text_one_house():
    assert answer_text("today", [_p("పద్మ", "Padma")], "te") == "ఈరోజు ఒక ఇల్లు: పద్మ."


def test_answer_text_namesakes_say_whose_wife():
    items = [_p("లక్ష్మి", "Lakshmi", True, "wife_of", "Suresh", "సురేష్"), _p("లక్ష్మి", "Lakshmi", False, "wife_of", "Ramesh", "రమేష్")]
    assert answer_text("tomorrow", items, "te") == \
        "రేపు 2 ఇళ్ళు: లక్ష్మి (సురేష్ భార్య) — హై రిస్క్, లక్ష్మి (రమేష్ భార్య)."


def test_answer_text_caps_long_lists():
    items = [_p(n, n) for n in ("A1", "B2", "C3", "D4", "E5", "F6", "G7")]
    assert answer_text("today", items, "en") == "Today, 7 houses: A1, B2, C3, D4, E5, and 2 more."


# ---- ANM API ------------------------------------------------------------------------

def _high_risk_visit(client):
    bid = next(b["id"] for b in client.get("/api/beneficiaries").json() if b["name_latin"] == "Padma")
    f = {"bp": {"value": {"sys": 150, "dia": 100}, "source_text": "x", "confidence": 1}}
    assert client.post("/api/visits", json={"beneficiary_id": bid, "fields": f}).status_code == 201
    return bid


def test_anm_visits_filters(client):
    all_visits = client.get("/api/anm/visits").json()
    assert len(all_visits) == 20
    assert all_visits[0]["visit_date"] >= all_visits[-1]["visit_date"]  # newest first
    risky = client.get("/api/anm/visits?high_risk=true").json()
    assert risky and all(v["high_risk"] for v in risky)
    week = (today() - timedelta(days=7)).isoformat()
    recent = client.get(f"/api/anm/visits?from={week}&to={today().isoformat()}").json()
    assert recent and all(week <= v["visit_date"] <= today().isoformat() for v in recent)
    assert len(recent) < len(all_visits)


def test_anm_high_risk_list_end_to_end(client):
    before = client.get("/api/anm/high-risk").json()
    assert [r["name_latin"] for r in before] == ["Lakshmi"] and before[0]["relation"] == "wife of Suresh"
    bid = _high_risk_visit(client)
    after = client.get("/api/anm/high-risk").json()
    assert after[0]["beneficiary_id"] == bid  # flagged today -> on top
    assert after[0]["risk_reasons"] == ["bp_high"] and after[0]["last_bp"] == "150/100"
    v = client.get("/api/anm/visits?high_risk=true").json()[0]
    assert v["beneficiary_id"] == bid and v["visit_date"] == today().isoformat()


def test_csv_export(client):
    _high_risk_visit(client)
    r = client.get("/api/anm/export.csv")
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    assert "attachment" in r.headers["content-disposition"]
    rows = list(csv.reader(io.StringIO(r.text.lstrip("﻿"))))
    assert rows[0][:3] == ["visit_date", "beneficiary_id", "name_latin"]
    assert len(rows) == 22  # header + 20 seed + 1 new
    first = dict(zip(rows[0], rows[1]))
    assert (first["name_latin"], first["bp"], first["high_risk"], first["risk_reasons"]) == ("Padma", "150/100", "yes", "bp_high")
    assert "transcript" not in rows[0]
    risky = list(csv.reader(io.StringIO(client.get("/api/anm/export.csv?high_risk=true").text.lstrip("﻿"))))
    assert all(row[rows[0].index("high_risk")] == "yes" for row in risky[1:])


def test_csv_blocks_formula_injection(client):
    client.post("/api/beneficiaries", json={"name_native": "=HYPERLINK(1)", "name_latin": "=HYPERLINK(1)"})
    bid = next(b["id"] for b in client.get("/api/beneficiaries").json() if b["name_latin"].startswith("="))
    client.post("/api/visits", json={"beneficiary_id": bid, "fields": {}})
    assert "'=HYPERLINK(1)" in client.get("/api/anm/export.csv").text


def test_demo_reset(client):
    client.post("/api/beneficiaries", json={"name_native": "Geeta"})
    _high_risk_visit(client)
    r = client.post("/api/demo/reset")
    assert r.status_code == 200 and r.json()["status"] == "reset"
    assert len(client.get("/api/beneficiaries").json()) == 10
    assert len(client.get("/api/anm/visits").json()) == 20
    assert [x["name_latin"] for x in client.get("/api/anm/high-risk").json()] == ["Lakshmi"]
    # IDs start again at 1 (SQLite and Postgres), so a reset demo is identical.
    assert min(b["id"] for b in client.get("/api/beneficiaries").json()) == 1


def test_anm_summary(client):
    s = client.get("/api/anm/summary").json()
    assert s["totals"]["visits"] == 20 and s["totals"]["high_risk_people"] == 1 and s["totals"]["people"] == 10
    assert len(s["per_day"]) == 14 and s["per_day"][-1]["date"] == s["date"]
    assert sum(d["visits"] for d in s["per_day"]) <= 20
    # Seed: 4 due today, 4 tomorrow, 1 overdue; the high-risk Lakshmi is first today.
    assert (len(s["due"]["today"]), len(s["due"]["tomorrow"]), len(s["due"]["overdue"])) == (4, 4, 1)
    assert s["due"]["today"][0]["high_risk"] is True
    assert {r["code"] for r in s["risk_reasons"]} == {"bp_high", "swelling"}
    assert sum(v["people"] for v in s["villages"]) == 10
    assert s["ashas"][0]["visits_total"] == 20 and s["ashas"][0]["name"]


def test_anm_summary_counts_a_new_visit(client):
    bid = next(b["id"] for b in client.get("/api/beneficiaries").json() if b["name_latin"] == "Padma")
    before = client.get("/api/anm/summary").json()
    client.post("/api/visits", json={"beneficiary_id": bid, "fields": {"bp": {"value": {"sys": 150, "dia": 95}, "source_text": "x", "confidence": 1}}})
    after = client.get("/api/anm/summary").json()
    assert after["per_day"][-1]["visits"] == before["per_day"][-1]["visits"] + 1
    assert after["per_day"][-1]["high_risk"] == before["per_day"][-1]["high_risk"] + 1
    assert after["totals"]["high_risk_people"] == 2


def test_reset_is_refused_outside_demo_mode(client, monkeypatch):
    for flag in ("DEMO_ROLLING", "DEMO_DAILY_RESET", "DEMO_SANDBOX"):
        monkeypatch.setenv(flag, "off")
    r = client.post("/api/demo/reset")
    assert r.status_code == 403 and r.json()["detail"] == {"error": "demo_off"}
    monkeypatch.setenv("DEMO_ROLLING", "on")
    assert client.post("/api/demo/reset").status_code == 200
