"""Free questions about medicines, danger signs and other filters (12 Dec).

With a key: the LLM turns the question into filters, ask_select finds exactly who matches, the LLM only
phrases the answer. Without a key: plain one-item questions get exact rule answers; anything narrower is
not answered by a rule that would ignore half of it.
"""

from datetime import date

import pytest

from app import ask_select
from app.db import get_engine
from app.providers import ask_llm, ask_plan
from app.timeutil import today
from sqlmodel import Session


def ask(client, text, lang="en"):
    return client.post("/api/ask", json={"transcript": text, "language": lang, "languages": [lang, "en"]}).json()


def visits(client):
    """(name_latin, village, category, visit) for every visit, from the API."""
    out = []
    for b in client.get("/api/beneficiaries?lang=en").json():
        for v in client.get(f"/api/beneficiaries/{b['id']}").json()["visits"]:
            out.append((b["name_latin"], b["village"], b["category"], b["id"], v))
    return out


def gave(v, code, ok=True):
    return any(m["name"] == code and bool(m.get("given", True)) == ok for m in v.get("medicines") or [])


def truth(client, code, med=True):
    return {n for n, _, _, _, v in visits(client) if (gave(v, code) if med else code in (v.get("danger_signs") or []))}


@pytest.fixture
def no_llm(monkeypatch):
    """No key (the default in tests), and the LLM must not be asked."""
    def boom(*a, **k):
        raise AssertionError("LLM called without a key")
    monkeypatch.setattr(ask_llm, "ask", boom)


# ---- without a key: exact rule answers ------------------------------------------------

def test_who_got_calcium_lists_everyone(client, no_llm):
    want = truth(client, "Calcium")
    r = ask(client, "Who got calcium tablets?")
    assert r["answered_by"] == "rules" and r["answer_text"].startswith(f"{len(want)} got calcium tablets: ")
    assert {p["name_latin"] for p in r["people"]} == want


def test_who_had_swelling(client, no_llm):
    r = ask(client, "who had swelling?")
    assert r["answered_by"] == "rules" and {p["name_latin"] for p in r["people"]} == truth(client, "swelling", med=False)


def test_did_person_get_iron(client, no_llm):
    r = ask(client, "Did Padma get iron?")
    assert r["answered_by"] == "rules" and [p["name_latin"] for p in r["people"]] == ["Padma"]
    assert r["answer_text"].startswith("Padma: iron tablets given on ") or r["answer_text"] == "Padma: no iron tablets in the register."


def test_namesakes_both_answered(client, no_llm):
    r = ask(client, "did Lakshmi get calcium?")
    assert r["answered_by"] == "rules" and len(r["people"]) == 2 and r["answer_text"].count("Lakshmi") == 2


def test_telugu_and_hindi(client, no_llm):
    te = ask(client, "ఎవరికి కాల్షియం ఇచ్చాను?", "te")
    assert te["answered_by"] == "rules" and te["answer_text"].startswith("కాల్షియం మాత్రలు ఇచ్చినవారు ")
    hi = ask(client, "किसको सूजन थी?", "hi")
    assert hi["answered_by"] == "rules" and hi["answer_text"].startswith("सूजन — ")


def test_advice_still_wins(client, no_llm):
    assert ask(client, "should I give iron to Padma?")["intent"] == "advice"


def test_narrowed_question_is_not_half_answered(client, no_llm):
    """'which mothers had swelling?' would list a pregnant woman if the rule ignored 'mothers'."""
    for q in ("which mothers had swelling?", "who got iron last week?", "who got calcium in Gonipeta?"):
        r = ask(client, q)
        assert r["intent"] == "unclear", (q, r["answer_text"])


# ---- with a key: every other question goes to the LLM -----------------------------------

def test_keyed_questions_go_to_the_llm(client, monkeypatch):
    monkeypatch.setattr("app.routes.ask.llm_key_set", lambda: True)
    agreeing = dict(ask_select.EMPTY, overdue=True, village="Rapthadu", got_all=["Calcium"], signs=["swelling"])
    monkeypatch.setattr(ask_plan, "plan", lambda *a, **k: dict(agreeing))
    monkeypatch.setattr(ask_plan, "phrase", lambda s, q, lang, t, p: ("stub", []))
    for q in ("Who got calcium tablets?", "who is overdue?", "who did I visit today?", "which mothers had swelling?",
              "who is high risk in Rapthadu?"):
        r = ask(client, q)
        assert r["answered_by"] == "llm" and r["answer_text"] == "stub", q
    # The fixed cases stay rules: plain today/tomorrow, advice, incentive.
    assert ask(client, "who is due tomorrow")["answered_by"] == "rules"
    assert ask(client, "what medicine should I give Padma?")["intent"] == "advice"


def test_unfiltered_question_uses_the_one_step_answer(client, monkeypatch):
    monkeypatch.setattr("app.routes.ask.llm_key_set", lambda: True)
    monkeypatch.setattr(ask_plan, "plan", lambda *a, **k: dict(ask_select.EMPTY))
    monkeypatch.setattr(ask_llm, "ask", lambda *a, **k: ("whole register", []))
    assert ask(client, "how many visits did I do this month?")["answer_text"] == "whole register"


def test_llm_failure_falls_back_to_rules(client, monkeypatch):
    from app.providers.sarvam import ProviderError

    def down(*a, **k):
        raise ProviderError("down")
    monkeypatch.setattr("app.routes.ask.llm_key_set", lambda: True)
    monkeypatch.setattr(ask_plan, "plan", down)
    monkeypatch.setattr(ask_llm, "ask", down)
    r = ask(client, "Who got calcium tablets?")
    assert r["answered_by"] == "rules" and {p["name_latin"] for p in r["people"]} == truth(client, "Calcium")


def test_namesakes_and_named_person_override_the_model(client, monkeypatch):
    """The name matcher decides who she named; the model cannot swap in someone else."""
    seen = {}
    monkeypatch.setattr("app.routes.ask.llm_key_set", lambda: True)
    monkeypatch.setattr(ask_plan, "_call", lambda *a, **k: dict(ask_select.EMPTY, person_ids=[3], got_all=["IFA"]))
    monkeypatch.setattr(ask_plan, "phrase", lambda s, q, lang, t, p: seen.update(p=p) or ("ok", []))
    ask(client, "did Padma get iron?")
    padma = next(b["id"] for b in client.get("/api/beneficiaries?lang=en").json() if b["name_latin"] == "Padma")
    assert seen["p"]["person_ids"] == [padma]
    ask(client, "did Lakshmi get iron?")
    lakshmis = {b["id"] for b in client.get("/api/beneficiaries?lang=en").json() if b["name_latin"] == "Lakshmi"}
    assert set(seen["p"]["person_ids"]) <= lakshmis and seen["p"]["person_ids"]


# ---- the exact selection (what decides who is in a keyed answer) ---------------------------

def found(client, **filters):
    """Ids of the people the exact selection finds for these filters."""
    people = client.get("/api/beneficiaries?lang=en").json()
    p = ask_select.clean(dict(ask_select.EMPTY, **filters), {b["village"] for b in people}, {b["id"] for b in people})
    with Session(get_engine()) as s:
        return {b.id for b in ask_select.run(s, p, today())}


def test_select_this_month_iron(client):
    first = today().replace(day=1)
    want = {i for _, _, _, i, v in visits(client) if gave(v, "IFA") and first <= date.fromisoformat(v["visit_date"]) <= today()}
    assert found(client, got_all=["IFA"], visit_from=first.isoformat(), visit_to=today().isoformat()) == want


def test_select_did_not_get_iron(client):
    got = {i for _, _, _, i, v in visits(client) if gave(v, "IFA")}
    people = client.get("/api/beneficiaries?lang=en").json()
    padma = next(b["id"] for b in people if b["name_latin"] == "Padma")
    assert found(client, got_none=["IFA"]) == {b["id"] for b in people} - got and padma not in got


def test_select_pregnant_in_village_with_calcium(client):
    want = {i for _, vil, cat, i, v in visits(client) if vil == "Rapthadu" and cat == "pregnant" and gave(v, "Calcium")}
    assert want and found(client, village="rapthadu", group="pregnant", got_all=["Calcium"]) == want


def test_select_both_medicines_and_signs(client):
    rows = visits(client)
    ids = {i for *_, i, _ in rows}
    both = {i for i in ids if any(gave(v, "IFA") for *_, j, v in rows if j == i) and any(gave(v, "Calcium") for *_, j, v in rows if j == i)}
    assert found(client, got_all=["IFA", "Calcium"]) == both
    assert found(client, signs=["swelling"]) == {i for *_, i, v in rows if "swelling" in (v.get("danger_signs") or [])}


def test_select_overdue_and_due_day(client):
    people = client.get("/api/beneficiaries?lang=en").json()
    assert found(client, overdue=True) == {b["id"] for b in people if b["name_latin"] == "Anitha"}
    t = date.fromordinal(today().toordinal() + 1).isoformat()
    due = {i["beneficiary_id"] for i in client.get(f"/api/due?date={t}").json()["items"] if i["due_date"] == t}
    assert due and found(client, due_from=t, due_to=t) == due


def test_clean_drops_what_it_cannot_trust(client):
    p = ask_select.clean({"village": "Atlantis", "group": "aliens", "got_all": ["IFA", "vitamin"], "pregnancy_month": 42,
                          "visit_from": "not a date", "person_ids": [999, "x"]}, {"Rapthadu"}, {1, 2})
    assert p == dict(ask_select.EMPTY, got_all=["IFA"])
    assert not ask_select.is_filtered(ask_select.clean({}, set(), set()))


def test_filters_that_miss_what_she_said_are_repaired(client, monkeypatch):
    """She asked about calcium in Gonipeta; the model's filters said iron (twice): the parser adds what it heard."""
    calls, seen = [], {}
    monkeypatch.setattr("app.routes.ask.llm_key_set", lambda: True)
    monkeypatch.setattr(ask_plan, "plan", lambda *a, **k: calls.append(1) or dict(ask_select.EMPTY, got_all=["IFA"]))
    monkeypatch.setattr(ask_plan, "phrase", lambda s, q, lang, t, p: seen.update(p=p) or ("ok", []))
    monkeypatch.setattr(ask_llm, "ask", lambda *a, **k: ("one-step guess", []))
    assert ask(client, "who got calcium in Gonipeta?")["answer_text"] == "ok" and len(calls) == 2
    assert seen["p"]["got_all"] == ["IFA", "Calcium"] and seen["p"]["village"] == "Gonipeta"
    ask(client, "who did not get calcium?")
    assert seen["p"]["got_none"] == ["Calcium"]


def test_wording_failure_reads_the_exact_list(client, monkeypatch):
    from app.providers.sarvam import ProviderError

    def down(*a, **k):
        raise ProviderError("down")
    monkeypatch.setattr("app.routes.ask.llm_key_set", lambda: True)
    monkeypatch.setattr(ask_plan, "plan", lambda *a, **k: dict(ask_select.EMPTY, got_all=["Calcium"]))
    monkeypatch.setattr(ask_plan, "phrase", down)
    r = ask(client, "Who got calcium tablets?")
    want = truth(client, "Calcium")
    assert r["answer_text"].startswith(f"{len(want)}: ") and {p["name_latin"] for p in r["people"]} <= want


def test_a_date_range_alone_is_not_a_search():
    assert not ask_select.is_filtered(dict(ask_select.EMPTY, visit_from="2026-12-01", visit_to="2026-12-12"))
    assert ask_select.is_filtered(dict(ask_select.EMPTY, visited_in_range=True, visit_from="2026-12-01"))


def test_named_person_keeps_her_facts(client, monkeypatch):
    """'did Padma get iron?' selects Padma only and answers from her visits, never 'nobody'."""
    people = client.get("/api/beneficiaries?lang=en").json()
    padma = next(b["id"] for b in people if b["name_latin"] == "Padma")
    monkeypatch.setattr(ask_plan, "_call", lambda *a, **k: dict(ask_select.EMPTY, person_ids=[padma], got_all=["IFA"]))
    with Session(get_engine()) as s:
        p = ask_plan.plan(s, "did Padma get iron?", today(), [padma], None)
        assert p == dict(ask_select.EMPTY, person_ids=[padma])
        assert [b.id for b in ask_select.run(s, p, today())] == [padma]
        lakshmis = [b["id"] for b in people if b["name_latin"] == "Lakshmi"]
        assert ask_plan.plan(s, "Lakshmi BP?", today(), None, lakshmis)["person_ids"] == lakshmis


def test_placeholder_dates_are_not_filters():
    p = ask_select.clean({"got_all": ["IFA"], "due_from": "0001-01-01", "due_to": "0001-01-01",
                          "visit_from": "2026-12-01"}, set(), set(), date(2026, 12, 12))
    assert p["due_from"] == "" and p["due_to"] == "" and p["visit_from"] == "2026-12-01"


def test_nobody_is_said_from_the_search_not_worded_freely(client, monkeypatch):
    """English empty answers need no model at all, and say what was searched."""
    def no_model(*a, **k):
        raise AssertionError("model asked")
    monkeypatch.setattr(ask_plan, "_call", no_model)
    p = dict(ask_select.EMPTY, refused=["Calcium", "IFA"])
    with Session(get_engine()) as s:
        answer, ids = ask_plan.phrase(s, "did anyone refuse tablets?", "en", today(), p)
    assert answer == "Nobody matches: people who refused or were not given calcium tablets or iron tablets (IFA)." and ids == []
    assert ask_select.describe(dict(ask_select.EMPTY, group="mother", signs=["swelling"])) == "mothers who have delivered with the danger sign swelling"
    assert ask_select.describe(dict(ask_select.EMPTY, group="child")) == "children"


def test_ids_are_never_read_out():
    from app.providers.ask_llm import scrub_ids
    assert scrub_ids("Lakshmi and Saritha got calcium. Their person ids are 1 and 7.") == "Lakshmi and Saritha got calcium."
    assert scrub_ids("Lakshmi is in month 8. Her ID is 1.") == "Lakshmi is in month 8."
    assert scrub_ids("Padma has BP 110/70.") == "Padma has BP 110/70."


def test_a_dropped_name_is_never_spoken(client, monkeypatch):
    """The model said 6 but named 5: one retry, then a plain list of everyone found."""
    calls = []
    monkeypatch.setattr(ask_plan, "_call", lambda *a, **k: calls.append(1) or {"answer": "Anitha and Kavitha.", "person_ids": []})
    p = dict(ask_select.EMPTY, got_all=["IFA", "Calcium"])
    with Session(get_engine()) as s:
        answer, _ = ask_plan.phrase(s, "who got both?", "en", today(), p)
        n = len(ask_select.run(s, p, today()))
    assert len(calls) == 2 and answer.startswith(f"{n}: ") and "Rekha" in answer and "Lakshmi (wife of Ramesh)" in answer
    monkeypatch.setattr(ask_plan, "_call", lambda *a, **k: {"answer": "Anitha, Kavitha, Lakshmi (wife of Ramesh), Rekha, Renuka and Saritha.", "person_ids": []})
    with Session(get_engine()) as s:
        assert ask_plan.phrase(s, "how many got both?", "en", today(), p)[0].startswith(f"{n}: Anitha")


def test_field_names_are_retried_away(monkeypatch):
    calls = []
    monkeypatch.setattr(ask_plan, "_call", lambda *a, **k: calls.append(1) or {"answer": "Kavitha in_short got calcium.", "person_ids": []})
    p = dict(ask_select.EMPTY, got_all=["Calcium"], village="Gonipeta")
    with Session(get_engine()) as s:
        answer, _ = ask_plan.phrase(s, "who got calcium in Gonipeta?", "en", today(), p)
    assert len(calls) == 2 and "_" not in answer
    from app.models import Visit
    v = Visit(beneficiary_id=1, visit_date=today(), medicines=[{"name": "IFA", "given": True}, {"name": "Calcium", "given": False}],
              danger_signs=["severe_headache"])
    assert ask_select.summary([v]) == "Given: iron tablets (IFA). Not given: calcium tablets. Danger signs: severe headache."


# ---- 13 Dec: negated signs, BP and month thresholds, a name not in the register -----------

def test_select_no_signs_bp_and_month(client):
    rows = visits(client)
    people = client.get("/api/beneficiaries?lang=en").json()
    swollen = {i for *_, i, v in rows if "swelling" in (v.get("danger_signs") or [])}
    assert swollen and found(client, no_signs=["swelling"]) == {b["id"] for b in people} - swollen
    last = {}
    for *_, i, v in sorted(rows, key=lambda r: r[4]["visit_date"]):
        if v.get("bp_sys") and v.get("bp_dia"):
            last[i] = (v["bp_sys"], v["bp_dia"])
    assert found(client, bp_sys_min=140) == {i for i, (s, d) in last.items() if s >= 140}
    assert found(client, bp_sys_min=140, bp_dia_min=90) == {i for i, (s, d) in last.items() if s >= 140 or d >= 90}
    late = found(client, month_min=7)
    assert late == {b["id"] for b in people if b["category"] == "pregnant" and (b["pregnancy_month"] or 0) >= 7}


def test_clean_new_fields():
    p = ask_select.clean({"no_signs": ["swelling", "x"], "bp_sys_min": 999, "bp_dia_min": 90, "month_min": 8,
                          "unknown_name": "  Meena "}, set(), set(), date(2026, 12, 12))
    assert (p["no_signs"], p["bp_sys_min"], p["bp_dia_min"], p["month_min"], p["unknown_name"]) == (["swelling"], 0, 90, 8, "Meena")
    assert not ask_select.is_filtered(dict(ask_select.EMPTY, unknown_name="Meena"))


def test_name_not_in_register_is_said_not_swapped(client, monkeypatch):
    monkeypatch.setattr("app.routes.ask.llm_key_set", lambda: True)
    monkeypatch.setattr(ask_plan, "_call", lambda *a, **k: dict(ask_select.EMPTY, unknown_name="Meena", got_all=["IFA"]))
    monkeypatch.setattr(ask_plan, "phrase", lambda *a, **k: ("a list", []))
    r = ask(client, "did Meena get iron?")
    assert r["answer_text"] == "Meena is not in the register." and r["answered_by"] == "llm"
    # Our matcher found Padma: the model's "unknown" is ignored.
    r = ask(client, "did Padma get iron?")
    assert r["answer_text"] == "a list"


def test_negated_sign_is_repaired_as_without(client, monkeypatch):
    seen = {}
    monkeypatch.setattr("app.routes.ask.llm_key_set", lambda: True)
    monkeypatch.setattr(ask_plan, "plan", lambda *a, **k: dict(ask_select.EMPTY))
    monkeypatch.setattr(ask_plan, "phrase", lambda s, q, lang, t, p: seen.update(p=p) or ("ok", []))
    ask(client, "who did not have swelling?")
    assert seen["p"]["no_signs"] == ["swelling"] and seen["p"]["signs"] == []


def test_any_is_not_a_name(client):
    r = ask(client, "any bleeding cases?")
    assert "Anitha" not in r["answer_text"]
