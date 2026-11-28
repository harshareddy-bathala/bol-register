"""The ALTCHA human check: puzzle -> solution -> cookie -> API writes allowed."""

import time

import altcha
import pytest

from app import human


@pytest.fixture()
def guarded(client, monkeypatch):
    monkeypatch.setenv("HUMAN_CHECK", "on")
    monkeypatch.setenv("HUMAN_CHECK_SECRET", "test-secret-for-the-human-check-0123456789")
    human.reset_for_tests()
    yield client
    human.reset_for_tests()


def _solved_payload(client) -> str:
    ch = client.get("/api/human/challenge").json()
    challenge = altcha.v2.Challenge.from_dict(ch)
    solution = altcha.solve_challenge(challenge)
    assert solution is not None
    return altcha.Payload(challenge, solution).to_base64()


PARSE = {"transcript": "Lakshmi BP 130 by 90", "language": "en", "languages": ["en"]}


def test_health_reports_human_check(guarded):
    assert guarded.get("/api/health").json()["human_check"] is True


def test_health_human_check_off(client):
    assert client.get("/api/health").json()["human_check"] is False


def test_writes_need_the_cookie(guarded):
    r = guarded.post("/api/parse", json=PARSE)
    assert r.status_code == 403
    assert r.json() == {"error": "human_check_required"}
    assert guarded.post("/api/demo/reset").status_code == 403
    assert guarded.put("/api/profile", json={"name": "x", "languages": ["te"], "village": "y"}).status_code == 403


def test_reads_stay_open(guarded):
    assert guarded.get("/api/today").status_code == 200
    assert guarded.get("/api/anm/visits").status_code == 200
    assert guarded.get("/api/human/status").json() == {"required": True, "verified": False}


def test_challenge_shape(guarded):
    ch = guarded.get("/api/human/challenge")
    assert ch.headers["cache-control"] == "no-store"
    body = ch.json()
    assert body["parameters"]["algorithm"] == "PBKDF2/SHA-256"
    assert body["parameters"]["expiresAt"] > time.time()
    assert body["signature"]


def test_solve_verify_then_write(guarded):
    r = guarded.post("/api/human/verify", json={"payload": _solved_payload(guarded)})
    assert r.status_code == 200 and r.json() == {"verified": True}
    assert human.COOKIE in r.cookies
    # A browser-session cookie: no Max-Age or Expires, HttpOnly, SameSite=Lax.
    header = r.headers["set-cookie"].lower()
    assert "max-age" not in header and "expires" not in header
    assert "httponly" in header and "samesite=lax" in header
    assert guarded.get("/api/human/status").json()["verified"] is True
    assert guarded.post("/api/parse", json=PARSE).status_code == 200


def test_replay_is_refused(guarded):
    payload = _solved_payload(guarded)
    assert guarded.post("/api/human/verify", json={"payload": payload}).status_code == 200
    guarded.cookies.clear()
    assert guarded.post("/api/human/verify", json={"payload": payload}).status_code == 400


def test_bad_payloads(guarded):
    for p in ("", "not base64", "eyJ4IjogMX0=", "x" * 9000):
        r = guarded.post("/api/human/verify", json={"payload": p})
        assert r.status_code == 400 and r.json()["verified"] is False


def test_tampered_challenge_is_refused(guarded):
    ch = altcha.v2.Challenge.from_dict(guarded.get("/api/human/challenge").json())
    ch.parameters.cost = 1  # cheaper puzzle -> signature no longer matches
    solution = altcha.solve_challenge(ch)
    payload = altcha.Payload(ch, solution).to_base64()
    assert guarded.post("/api/human/verify", json={"payload": payload}).status_code == 400


def test_challenge_from_another_secret_is_refused(guarded):
    other = altcha.create_challenge(algorithm="PBKDF2/SHA-256", cost=100, hmac_secret="someone-else")
    payload = altcha.Payload(other, altcha.solve_challenge(other)).to_base64()
    assert guarded.post("/api/human/verify", json={"payload": payload}).status_code == 400


def test_cookie_expiry_and_forgery(guarded):
    now = time.time()
    good = human.make_cookie(now)
    assert human.cookie_valid(good, now)
    assert human.cookie_valid(good, now + human.COOKIE_HOURS * 3600 - 5)
    assert not human.cookie_valid(good, now + human.COOKIE_HOURS * 3600 + 1)
    assert not human.cookie_valid("forged")
    assert not human.cookie_valid(good[:-4] + "AAAA")
    guarded.cookies.set(human.COOKIE, "forged")
    assert guarded.post("/api/parse", json=PARSE).status_code == 403


def test_check_off_allows_writes(client):
    assert client.post("/api/parse", json=PARSE).status_code == 200
    assert client.get("/api/human/status").json() == {"required": False, "verified": True}
