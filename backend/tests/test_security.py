"""Security review fixes (12 Dec): sandbox creation, size limits, field caps, budgets, headers."""

import pytest
from fastapi.testclient import TestClient

from app import demo, human, sandbox
from app.providers import sarvam
from app.routes.anm import _safe


@pytest.fixture()
def guarded_sandbox(monkeypatch, tmp_path):
    for key in ("SARVAM_API_KEY", "DATABASE_URL"):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("HUMAN_CHECK", "on")
    monkeypatch.setenv("HUMAN_CHECK_SECRET", "test-secret-for-the-human-check-0123456789")
    monkeypatch.setenv("DEMO_SANDBOX", "on")
    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "main.db"))
    human.reset_for_tests()
    from app import db
    db.set_engine(None)
    demo.forget()
    sandbox._created.clear()
    from app.main import create_app

    with TestClient(create_app()) as c:
        yield c, tmp_path
    for eng in list(sandbox._engines.values()):
        eng.dispose()
    sandbox._engines.clear()
    db.set_engine(None)
    human.reset_for_tests()


def _files(tmp_path):
    return list((tmp_path / "ws").glob("*.db")) if (tmp_path / "ws").exists() else []


def test_no_copy_without_the_human_check(guarded_sandbox):
    c, tmp = guarded_sandbox
    for _ in range(40):
        c.cookies.clear()
        c.get("/api/today")
        c.get("/api/zzz")
        c.cookies.set(sandbox.COOKIE, sandbox.new_id())  # a made-up id does not create one either
        c.get("/api/beneficiaries")
    assert _files(tmp) == []
    assert sandbox.COOKIE not in c.cookies or not sandbox.exists(c.cookies.get(sandbox.COOKIE))


def test_a_person_gets_a_copy(guarded_sandbox):
    c, tmp = guarded_sandbox
    c.cookies.set(human.COOKIE, human.make_cookie())
    assert c.get("/api/today").status_code == 200
    assert sandbox.valid(c.cookies.get(sandbox.COOKIE)) and len(_files(tmp)) == 1


def test_new_copies_are_rate_limited(guarded_sandbox, monkeypatch):
    c, tmp = guarded_sandbox
    monkeypatch.setattr(sandbox, "NEW_PER_MIN", 3)
    for _ in range(6):
        c.cookies.clear()
        c.cookies.set(human.COOKIE, human.make_cookie())
        c.get("/api/today")
    assert len(_files(tmp)) == 3
    # A write past the limit is refused (kept and retried by the app), never sent to the shared copy.
    c.cookies.clear()
    c.cookies.set(human.COOKIE, human.make_cookie())
    assert c.post("/api/parse", json={"transcript": "x"}).status_code == 503


def test_recent_copies_are_never_pruned(guarded_sandbox, monkeypatch):
    c, tmp = guarded_sandbox
    monkeypatch.setattr(sandbox, "MAX_FILES", 2)
    ids = []
    for _ in range(4):
        c.cookies.clear()
        c.cookies.set(human.COOKIE, human.make_cookie())
        c.get("/api/today")
        ids.append(c.cookies.get(sandbox.COOKIE))
    assert {p.stem for p in _files(tmp)} == set(ids)  # all used just now: all kept


def test_big_bodies_are_refused(client):
    big = {"transcript": "a" * 70_000}
    assert client.post("/api/parse", json=big).status_code == 413
    r = client.post("/api/parse", content=b"x" * 70_000, headers={"Content-Type": "application/json", "Content-Length": "10"})
    assert r.status_code in (400, 413, 422)
    assert client.post("/api/stt", files={"audio": ("a.webm", b"0" * (3 * 1024 * 1024 + 10), "audio/webm")}).status_code == 413


def _bid(client):
    return client.get("/api/beneficiaries").json()[0]["id"]


@pytest.mark.parametrize("fields", [
    {"danger_signs": {"value": ["x" * 5000]}},
    {"danger_signs": {"value": ["bleeding"] * 11}},
    {"medicines": {"value": [{"name": "IFA" * 50}]}},
    {"medicines": {"value": [{"name": "IFA"}] * 11}},
])
def test_visit_fields_are_capped(client, fields):
    r = client.post("/api/visits", json={"beneficiary_id": _bid(client), "fields": fields})
    assert r.status_code == 422


def test_visit_labels_are_checked(client):
    bid = _bid(client)
    assert client.post("/api/visits", json={"beneficiary_id": bid, "language": "xx"}).status_code == 422
    assert client.post("/api/visits", json={"beneficiary_id": bid, "language": "t" * 50}).status_code == 422
    r = client.post("/api/visits", json={"beneficiary_id": bid, "extractor": "=cmd|x", "stt_provider": "Bad Value"})
    assert r.status_code == 201
    saved = r.json()["visit"]
    assert saved["extractor"] == "rules" and saved["stt_provider"] == "browser"


def test_register_caps(client, monkeypatch):
    from app.routes import beneficiaries, visits
    monkeypatch.setattr(beneficiaries, "MAX_PEOPLE", 1)
    monkeypatch.setattr(visits, "MAX_VISITS", 1)
    assert client.post("/api/beneficiaries", json={"name_native": "Sujatha"}).json()["detail"]["error"] == "register_full"
    assert client.post("/api/visits", json={"beneficiary_id": _bid(client)}).status_code == 422


def test_sarvam_budget_per_visitor(monkeypatch):
    monkeypatch.setattr(sarvam, "_calls", sarvam.deque())
    monkeypatch.setattr(sarvam, "_by_caller", {})
    token = sarvam.caller.set("one-visitor")
    try:
        assert all(sarvam._within_budget() for _ in range(sarvam.PER_CALLER_PER_MIN))
        assert not sarvam._within_budget()
    finally:
        sarvam.caller.reset(token)
    other = sarvam.caller.set("someone-else")
    try:
        assert sarvam._within_budget()
    finally:
        sarvam.caller.reset(other)


def test_security_headers(client):
    r = client.get("/api/health")
    h = r.headers
    assert "frame-ancestors 'none'" in h["content-security-policy"]
    assert "script-src 'self'" in h["content-security-policy"]
    assert h["x-content-type-options"] == "nosniff"
    assert h["x-frame-options"] == "DENY"
    assert "microphone=(self)" in h["permissions-policy"]
    assert "strict-transport-security" not in h
    assert "strict-transport-security" in client.get("/api/health", headers={"X-Forwarded-Proto": "https"}).headers


def test_csv_guard():
    for bad in ("=1+1", "+1", "-1", "@SUM(A1)", "\t=1", "\r=1"):
        assert _safe(bad).startswith("'")
    assert _safe("Lakshmi") == "Lakshmi"


def test_head_on_app_pages(client):
    assert client.head("/app").status_code in (200, 503)  # 503 = frontend not built here


def test_one_copy_per_human_cookie(guarded_sandbox):
    c, tmp = guarded_sandbox
    cookie = human.make_cookie()
    for _ in range(5):  # parallel first requests, or a script cycling made-up ids
        c.cookies.clear()
        c.cookies.set(human.COOKIE, cookie)
        c.cookies.set(sandbox.COOKIE, sandbox.new_id())
        c.get("/api/today")
    assert len(_files(tmp)) == 1


def test_short_links_open_the_app(client):
    for path, target in (("/try", "/app"), ("/try/", "/app"), ("/try/anm", "/anm")):
        r = client.get(path, follow_redirects=False)
        assert r.status_code == 307 and r.headers["location"] == target


def test_sandbox_cookie_secure_behind_two_proxies():
    from types import SimpleNamespace

    from starlette.responses import Response

    from app import sandbox

    for proto, secure in (("https,http", True), ("https", True), ("http", False)):
        req = SimpleNamespace(headers={"x-forwarded-proto": proto}, url=SimpleNamespace(scheme="http"))
        res = Response()
        sandbox.set_cookie(res, "ws", req)
        assert ("secure" in res.headers["set-cookie"].lower()) is secure, proto
