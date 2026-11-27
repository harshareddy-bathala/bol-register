import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import create_engine

from app import db


@pytest.fixture()
def client(monkeypatch):
    # Fresh in-memory DB per test; no keys set.
    for key in ("SARVAM_API_KEY", "LLM_API_KEY", "LLM_BASE_URL", "LLM_MODEL"):
        monkeypatch.delenv(key, raising=False)
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    db.set_engine(engine)
    from app.main import create_app

    with TestClient(create_app()) as c:  # runs lifespan -> init + seed
        yield c
