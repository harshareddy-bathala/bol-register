"""POST /api/demo/parse: open to landing-page visitors, rules only, writes nothing, rate limited."""

import pytest
from sqlmodel import Session, func, select

from app import db, human
from app.models import Beneficiary, DueItem, Visit
from app.providers import llm
from app.routes import demo_parse

GOLDEN = "లక్ష్మికి eight months, BP నూట ముప్పై by తొంభై, ఐరన్ టాబ్లెట్స్ ఇచ్చాను, next checkup ఇరవై వ తేదీ"
BODY = {"transcript": GOLDEN, "language": "te", "languages": ["te", "en"]}


@pytest.fixture()
def guarded(client, monkeypatch):
    monkeypatch.setenv("HUMAN_CHECK", "on")
    monkeypatch.setenv("HUMAN_CHECK_SECRET", "test-secret-for-the-human-check-0123456789")
    human.reset_for_tests()
    demo_parse.reset_for_tests()
    yield client
    human.reset_for_tests()
    demo_parse.reset_for_tests()


def _counts():
    with Session(db.get_engine()) as s:
        return tuple(s.exec(select(func.count()).select_from(m)).one() for m in (Visit, Beneficiary, DueItem))


def test_works_without_the_cookie(guarded):
    r = guarded.post("/api/demo/parse", json=BODY)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["intent"] == "visit" and body["extractor"] == "rules"
    assert body["fields"]["bp"]["value"] == {"sys": 130, "dia": 90}
    assert len(body["beneficiary_candidates"]) == 2  # the two Lakshmis
    assert body["readback"]


def test_other_writes_still_need_the_cookie(guarded):
    assert guarded.post("/api/parse", json=BODY).json() == {"error": "human_check_required"}
    assert guarded.post("/api/visits", json={}).status_code == 403
    assert guarded.post("/api/demo/reset").status_code == 403
    assert guarded.post("/api/demo/parse/x", json=BODY).status_code == 403  # only the exact path is open


def test_never_calls_the_llm_even_with_a_key(guarded, monkeypatch):
    monkeypatch.setenv("SARVAM_API_KEY", "test-key")
    monkeypatch.setattr(llm, "extract_raw", lambda t, d: pytest.fail("demo parse called the LLM"))
    r = guarded.post("/api/demo/parse", json=BODY)
    assert r.status_code == 200 and r.json()["extractor"] == "rules"


def test_writes_nothing(guarded):
    before = _counts()
    for text in (GOLDEN, "కొత్త పేరు, సుజాత, రాజు భార్య", "అవును"):
        assert guarded.post("/api/demo/parse", json={**BODY, "transcript": text}).status_code == 200
    assert _counts() == before


def test_transcript_limit(guarded):
    assert guarded.post("/api/demo/parse", json={**BODY, "transcript": "a" * 301}).status_code == 422
    assert guarded.post("/api/demo/parse", json={**BODY, "transcript": "a" * 300}).status_code == 200


def test_rate_limited_per_ip(guarded):
    one = {"X-Forwarded-For": "203.0.113.7, 10.0.0.1"}
    for _ in range(demo_parse.LIMIT):
        assert guarded.post("/api/demo/parse", json=BODY, headers=one).status_code == 200
    r = guarded.post("/api/demo/parse", json=BODY, headers=one)
    assert r.status_code == 429 and r.json() == {"error": "rate_limited"}
    # Another visitor is not affected; Fly-Client-IP wins over X-Forwarded-For.
    assert guarded.post("/api/demo/parse", json=BODY, headers={"X-Forwarded-For": "198.51.100.2"}).status_code == 200
    assert guarded.post("/api/demo/parse", json=BODY,
                        headers={**one, "Fly-Client-IP": "198.51.100.9"}).status_code == 200


def test_window_slides():
    demo_parse.reset_for_tests()
    for k in range(demo_parse.LIMIT):
        assert demo_parse.allow("ip", now=k)
    assert not demo_parse.allow("ip", now=30)
    assert demo_parse.allow("ip", now=demo_parse.WINDOW + 1)  # the first call has left the window
    demo_parse.reset_for_tests()


@pytest.mark.parametrize("body", [
    BODY,
    {"transcript": "சுஜாதாவுக்கு ஆறு மாதம்", "language": "ta", "languages": ["ta"]},
    {"transcript": "కాదు, BP నూట నలభై", "language": "te", "languages": ["te"],
     "context": {"fields": {}, "beneficiary_id": 1, "expect": None}},
    {"transcript": "", "language": "hi"},
])
def test_same_shape_as_api_parse(client, body):
    demo_parse.reset_for_tests()
    real = client.post("/api/parse", json=body).json()  # no key set: also the rules
    demo = client.post("/api/demo/parse", json=body).json()
    assert demo == real
