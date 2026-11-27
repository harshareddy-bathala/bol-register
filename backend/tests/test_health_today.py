"""M0 smoke tests: health, profile, seeded due list."""

from datetime import timedelta

from app.parser.names import phonetic_key
from app.timeutil import today


def test_health_no_keys(client):
    body = client.get("/api/health").json()
    assert body["status"] == "ok"
    assert body["keys"] == {"sarvam": False, "llm": False}
    assert body["providers"] == {"stt": "browser", "tts": "browser", "extractor": "rules"}


def test_health_with_keys(client, monkeypatch):
    monkeypatch.setenv("SARVAM_API_KEY", "x")  # one key covers STT, TTS and the LLM
    body = client.get("/api/health").json()
    assert body["keys"] == {"sarvam": True, "llm": True}
    # Keyed providers only become active once their integration exists (M5).
    from app.providers.status import IMPLEMENTED

    expected = "llm" if IMPLEMENTED["llm"] else "rules"
    assert body["providers"]["extractor"] == expected


def test_blank_key_counts_as_unset(client, monkeypatch):
    monkeypatch.setenv("SARVAM_API_KEY", "   ")
    assert client.get("/api/health").json()["keys"]["sarvam"] is False


def test_profile_seeded(client):
    p = client.get("/api/profile").json()
    assert p["languages"] == ["te", "hi", "en"]


def test_profile_update(client):
    r = client.put("/api/profile", json={"name": "Asha", "languages": ["hi", "en"], "village": "X"})
    assert r.status_code == 200
    assert client.get("/api/profile").json()["languages"] == ["hi", "en"]


def test_profile_languages_validated(client):
    ok = client.put("/api/profile", json={"name": "Asha", "languages": ["ta", "kn", "ml"], "village": "X"})
    assert ok.status_code == 200 and ok.json()["languages"] == ["ta", "kn", "ml"]
    for bad in (["te", "te"], ["xx"], [], ["te", "hi", "en", "ta"]):
        r = client.put("/api/profile", json={"name": "Asha", "languages": bad, "village": "X"})
        assert r.status_code == 422, bad


def test_today_counts_and_order(client):
    items = client.get("/api/today").json()["items"]
    # 4 due today + 1 overdue; tomorrow's are not included.
    assert len(items) == 5
    assert items[0]["high_risk"] is True
    assert items[0]["name_latin"] == "Lakshmi" and items[0]["relation_name"] == "Suresh"
    assert "bp_high" in items[0]["risk_reasons"]
    # Overdue comes right after high risk.
    assert items[1]["overdue"] is True and items[1]["days_overdue"] == 3
    assert sum(i["overdue"] for i in items) == 1


def test_tomorrow_has_four_new(client):
    t = today()
    tomorrow = client.get(f"/api/today?date={(t + timedelta(days=1)).isoformat()}").json()
    new = [i for i in tomorrow["items"] if i["due_date"] == (t + timedelta(days=1)).isoformat()]
    assert len(new) == 4


def test_due_alias(client):
    assert client.get("/api/due").json() == client.get("/api/today").json()


def test_two_lakshmis_seeded(client):
    items = client.get(f"/api/today?date={(today() + timedelta(days=1)).isoformat()}").json()["items"]
    husbands = {i["relation_name"] for i in items if i["name_latin"] == "Lakshmi"}
    assert husbands == {"Ramesh", "Suresh"}


def test_unknown_api_path_is_404(client):
    assert client.get("/api/nope").status_code == 404


def test_phonetic_key_lakshmi_variants():
    keys = {phonetic_key(n) for n in ("Lakshmi", "Laxmi", "Lakshmee", "లక్ష్మి", "लक्ष्मी")}
    assert len(keys) == 1, keys


def test_health_reports_database(client):
    from tests.conftest import PG_URL
    assert client.get("/api/health").json()["database"] == ("postgresql" if PG_URL else "sqlite")


def test_database_url_normalised(monkeypatch):
    from app.config import database_url
    for raw in ("postgres://u:p@h:5432/d?sslmode=require", "postgresql://u:p@h:5432/d?sslmode=require"):
        monkeypatch.setenv("DATABASE_URL", raw)
        assert database_url() == "postgresql+psycopg://u:p@h:5432/d?sslmode=require"
    monkeypatch.setenv("DATABASE_URL", "  ")
    assert database_url() == ""
