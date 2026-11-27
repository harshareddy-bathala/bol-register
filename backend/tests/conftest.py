import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import SQLModel, create_engine

from app import db

# Run the API tests against Postgres too:
#   TEST_DATABASE_URL=postgresql://user:pw@localhost:5432/test .venv/bin/python -m pytest -q
PG_URL = os.environ.get("TEST_DATABASE_URL", "").replace("postgresql://", "postgresql+psycopg://", 1)
_pg_engine = None


def _engine():
    global _pg_engine
    if PG_URL:
        if _pg_engine is None:
            _pg_engine = db.make_engine(PG_URL)
        SQLModel.metadata.drop_all(_pg_engine)  # a clean, empty database per test
        return _pg_engine
    # Default: fresh in-memory SQLite per test.
    return create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)


@pytest.fixture()
def client(monkeypatch):
    # No keys set.
    for key in ("SARVAM_API_KEY", "SARVAM_LLM_MODEL", "HUMAN_CHECK_SECRET"):
        monkeypatch.delenv(key, raising=False)
    # The human check has its own tests (test_human.py); the rest test the API itself.
    monkeypatch.setenv("HUMAN_CHECK", "off")
    db.set_engine(_engine())
    from app.main import create_app

    with TestClient(create_app()) as c:  # runs lifespan -> init + seed
        yield c
