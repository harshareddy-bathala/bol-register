"""Free questions on the Ask screen: rule answers without a key, the LLM path
with one (the model is stubbed: no network in tests), and its fallbacks."""

import pytest
from datetime import date

from sqlmodel import Session

from app import db
from app.ask_data import register
from app.providers import ask_llm
from app.providers.sarvam import ProviderError
from app.routes import ask as ask_route
from app.timeutil import today


def ask(client, text, lang="te"):
    return client.post("/api/ask", json={"transcript": text, "language": lang, "languages": [lang, "en"]}).json()


# ---- no key: rule answers ---------------------------------------------------------

def test_person_question_without_key(client):
    r = ask(client, "what is Kavitha's BP", "en")
    assert r["intent"] == "question" and r["answered_by"] == "rules"
    assert r["answer_text"].startswith("Kavitha, last visit ") and "BP 122/80" in r["answer_text"]
    assert [p["name_latin"] for p in r["people"]] == ["Kavitha"]


def test_two_lakshmis_get_both_answers(client):
    r = ask(client, "లక్ష్మి BP ఎంత?")
    assert {p["relation_name"] for p in r["people"]} == {"Ramesh", "Suresh"}
    assert "రమేష్ భార్య" in r["answer_text"] and "సురేష్ భార్య" in r["answer_text"]
    assert "BP 150/96" in r["answer_text"] and "హై రిస్క్" in r["answer_text"]


def test_high_risk_question_without_key(client):
    r = ask(client, "हाई रिस्क कौन है", "hi")
    assert r["answer_text"] == "हाई रिस्क में 1 लोग: लक्ष्मी।"
    assert [p["relation_name"] for p in r["people"]] == ["Suresh"]


def test_question_about_a_person_today_is_not_the_due_list(client):
    r = ask(client, "what was Lakshmi's BP today", "en")
    assert r["intent"] == "question" and r["items"] == [] and len(r["people"]) == 2


def test_plain_due_questions_stay_on_rules(client, monkeypatch):
    monkeypatch.setattr(ask_route, "llm_key_set", lambda: True)
    monkeypatch.setattr(ask_llm, "ask", lambda *a, **k: (_ for _ in ()).throw(AssertionError("LLM called")))
    assert ask(client, "రేపు ఎవరి ఇంటికి వెళ్లాలి?")["intent"] == "ask_tomorrow"
    assert ask(client, "my incentive this month", "en")["intent"] == "ask_incentive"


def test_off_topic_gets_the_hint(client):
    r = ask(client, "what is the weather", "en")
    assert r["intent"] == "unclear" and r["answer_text"] == "Ask: whose houses tomorrow? Or: what is Lakshmi's BP?"


# ---- with a key: the LLM, and its fallback -------------------------------------------

def test_free_question_goes_to_the_llm(client, monkeypatch):
    seen = {}

    def fake(question, lang, reg, means=None, namesakes=None):
        seen.update(question=question, lang=lang, people=len(reg["people"]), namesakes=namesakes)
        return "లక్ష్మి (సురేష్ భార్య) కి వాపు.", [7]

    monkeypatch.setattr(ask_route, "llm_key_set", lambda: True)
    monkeypatch.setattr(ask_llm, "ask", fake)
    # "Who is in month 9?" and "who has swelling?" are answered by rules (12 Dec); a free question still goes to the LLM.
    r = ask(client, "ఎవరికి BP ఎక్కువ ఉంది?")
    assert r["answered_by"] == "llm" and r["answer_text"] == "లక్ష్మి (సురేష్ భార్య) కి వాపు."
    assert [p["id"] for p in r["people"]] == [7] and seen["people"] == 10 and seen["lang"] == "te"


def test_llm_is_told_about_namesakes(client, monkeypatch):
    seen = {}
    monkeypatch.setattr(ask_route, "llm_key_set", lambda: True)
    monkeypatch.setattr(ask_llm, "ask", lambda q, l, r, means=None, namesakes=None: seen.update(m=means, n=namesakes) or ("ok", []))
    ask(client, "What was Lakshmi's last BP?", "en")
    assert len(seen["n"]) == 2 and seen["m"] is None
    ask(client, "రమేష్ భార్య లక్ష్మికి ఎన్ని నెలలు?")
    assert seen["n"] is None and len(seen["m"]) == 1


def test_llm_failure_falls_back_to_rules(client, monkeypatch):
    def boom(*a, **k):
        raise ProviderError("ReadTimeout")

    monkeypatch.setattr(ask_route, "llm_key_set", lambda: True)
    monkeypatch.setattr(ask_llm, "ask", boom)
    r = ask(client, "what is Kavitha's BP", "en")
    assert r["answered_by"] == "rules" and "BP 122/80" in r["answer_text"]


def test_model_output_is_cleaned(monkeypatch):
    class Msg:
        content = '{"answer": "Sunitha: next checkup 2026-11-30, in November.", "person_ids": [4, 99, 4]}'

    class Client:
        class chat:
            @staticmethod
            def completions(**kw):
                return type("R", (), {"choices": [type("C", (), {"message": Msg})]})

    monkeypatch.setattr(ask_llm, "client", lambda: Client)
    reg = {"today": "2026-11-29 (Sunday)", "people": [{"id": 4}]}
    answer, ids = ask_llm.ask("సునీత చెకప్?", "te", reg)
    assert ids == [4]  # unknown and repeated ids dropped
    assert answer == "Sunitha: next checkup నవంబర్ 30, in నవంబర్."


# ---- the register the model reads ------------------------------------------------------

def test_register_has_current_values_and_counts(client):
    with Session(db.get_engine()) as s:
        reg = register(s, today(), "te")
    saritha = next(p for p in reg["people"] if p["name_latin"] == "Saritha")
    assert saritha["now"]["pregnancy_month"] == 9  # the latest visit, not an older one
    renuka = next(p for p in reg["people"] if p["name_latin"] == "Renuka")
    assert renuka["now"].get("delivered") is True and "pregnancy_month" not in renuka["now"]
    assert reg["counts"]["group_pregnant"] == 8 and reg["counts"]["high_risk"] == 1
    assert len(reg["people_by_group_and_village"]["pregnant"]["Rapthadu"]) == 4
    assert reg["people"][0]["high_risk"] is True and date.fromisoformat(reg["tomorrow"])


def test_broken_json_is_asked_again(monkeypatch):
    replies = iter(['{"answer": "x", "person_ids": [4', '{"answer": "Sunitha.", "person_ids": [4]}'])

    class Client:
        class chat:
            @staticmethod
            def completions(**kw):
                msg = type("M", (), {"content": next(replies)})
                return type("R", (), {"choices": [type("C", (), {"message": msg})]})

    monkeypatch.setattr(ask_llm, "client", lambda: Client)
    assert ask_llm.ask("?", "en", {"today": "x", "people": [{"id": 4}]}) == ("Sunitha.", [4])


def test_medicine_advice_is_never_given(client, monkeypatch):
    monkeypatch.setattr(ask_route, "llm_key_set", lambda: True)
    monkeypatch.setattr(ask_llm, "ask", lambda *a, **k: (_ for _ in ()).throw(AssertionError("LLM called")))
    for q, lang in [("What medicine should I give Lakshmi?", "en"), ("లక్ష్మికి ఏ మందు ఇవ్వాలి?", "te"),
                    ("लक्ष्मी को कौन सी दवा दूं?", "hi")]:
        r = ask(client, q, lang)
        assert r["intent"] == "advice" and "ANM" in r["answer_text"], q


def test_tablet_facts_are_not_advice(client, monkeypatch):
    seen = []
    monkeypatch.setattr(ask_route, "llm_key_set", lambda: True)
    monkeypatch.setattr(ask_llm, "ask", lambda q, *a, **k: seen.append(q) or ("ok", []))
    for q, lang in (("Which mothers did not get iron tablets?", "en"), ("కవితకి ఐరన్ మాత్రలు ఇచ్చారా?", "te"),
                    ("What medicine did Kavitha get?", "en"), ("కవితకి ఏ మందు ఇచ్చారు?", "te"),
                    ("कविता को कौन सी दवा दी?", "hi")):
        assert ask(client, q, lang)["intent"] != "advice", q
    assert len(seen) == 3  # the two naming a medicine never reach the one-step answer (no trusted filters here)


# ---- K. Rule answers without a key (12 Dec) ------------------------------------------

@pytest.mark.parametrize("q,lang,expect", [
    ("who is overdue", "en", "Overdue"),
    ("ఎవరు ఆలస్యం", "te", "ఆలస్యమైనవి"),
    ("who did I visit today", "en", "No visits saved today"),
    ("who is due this week", "en", "This week"),
    ("how many pregnant women", "en", "8 pregnant women"),
    ("कितनी गर्भवती महिलाएं हैं", "hi", "8 गर्भवती"),
    ("who is in 8th month", "en", "In month 8, 1: Lakshmi"),
    ("ఎనిమిదో నెలలో ఎవరు ఉన్నారు", "te", "8వ నెలలో 1 మంది"),
])
def test_rule_answers_without_a_key(client, q, lang, expect):
    r = ask(client, q, lang)
    assert r["answered_by"] == "rules" and expect in r["answer_text"], r["answer_text"]


def test_day_after_tomorrow_is_not_tomorrow(client):
    r = ask(client, "who is due day after tomorrow", "en")
    tomorrow = ask(client, "who is due tomorrow", "en")
    assert r["answer_text"] != tomorrow["answer_text"] and r["date"] != tomorrow["date"]
