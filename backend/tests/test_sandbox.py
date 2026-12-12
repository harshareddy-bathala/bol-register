"""DEMO_SANDBOX: each browser gets its own copy of the sample register (added 12 Dec)."""

import pytest
from fastapi.testclient import TestClient

from app import demo, sandbox


@pytest.fixture()
def sandboxed(monkeypatch, tmp_path):
    for key in ("SARVAM_API_KEY", "HUMAN_CHECK_SECRET", "DATABASE_URL"):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("HUMAN_CHECK", "off")
    monkeypatch.setenv("DEMO_SANDBOX", "on")
    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "main.db"))
    from app import db
    db.set_engine(None)
    demo.forget()
    from app.main import create_app

    app = create_app()
    with TestClient(app) as a, TestClient(app) as b:
        yield a, b
    for eng in list(sandbox._engines.values()):
        eng.dispose()
    sandbox._engines.clear()
    db.set_engine(None)


def _visit(c, bp=(150, 96)):
    bid = c.get("/api/beneficiaries").json()[0]["id"]
    r = c.post("/api/visits", json={"beneficiary_id": bid, "fields": {"bp": {"value": {"sys": bp[0], "dia": bp[1]}, "source_text": "x", "confidence": 0.9}}})
    assert r.status_code == 201, r.text
    return bid


def test_two_browsers_do_not_share_visits(sandboxed):
    a, b = sandboxed
    before = len(b.get("/api/anm/visits").json())
    _visit(a)
    assert a.cookies.get(sandbox.COOKIE) != b.cookies.get(sandbox.COOKIE)
    assert len(a.get("/api/anm/visits").json()) == before + 1
    assert len(b.get("/api/anm/visits").json()) == before


def test_reset_only_resets_own_copy(sandboxed):
    a, b = sandboxed
    _visit(a)
    _visit(b)
    n_b = len(b.get("/api/anm/visits").json())
    assert a.post("/api/demo/reset").status_code == 200
    assert len(b.get("/api/anm/visits").json()) == n_b


def test_pairing_joins_the_same_copy_once(sandboxed):
    a, b = sandboxed
    _visit(a)
    pair = a.post("/api/pair").json()
    assert pair["code"].isdigit() and "<svg" in pair["qr_svg"]
    r = b.get(f"/api/pair/{pair['code']}", follow_redirects=False)
    assert r.status_code == 303 and r.headers["location"] == "/app"
    joined = r.cookies.get(sandbox.COOKIE)
    b.cookies.clear()
    b.cookies.set(sandbox.COOKIE, joined)
    assert b.cookies.get(sandbox.COOKIE) == a.cookies.get(sandbox.COOKIE)
    assert len(b.get("/api/anm/visits").json()) == len(a.get("/api/anm/visits").json())
    # A code works once.
    again = b.get(f"/api/pair/{pair['code']}", follow_redirects=False)
    assert again.headers["location"] == "/app?pair=expired"


def test_health_never_creates_a_copy(sandboxed, tmp_path):
    a, _ = sandboxed
    assert a.get("/api/health").json()["sandbox"] is True
    assert sandbox.COOKIE not in a.cookies


def test_pair_off_without_sandbox(client):
    assert client.post("/api/pair").status_code == 404
