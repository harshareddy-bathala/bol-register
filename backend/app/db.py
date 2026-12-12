"""Database engine and session helpers (SQLModel).

SQLite by default (DATABASE_PATH; the Docker named volume). With DATABASE_URL
set, Postgres via psycopg 3: for a hosted demo with a managed database.
"""

from collections.abc import Iterator

from sqlalchemy import inspect
from sqlalchemy.engine import Engine
from sqlmodel import Session, SQLModel, create_engine

from . import models, sandbox  # noqa: F401  (models registers tables on SQLModel.metadata)
from .config import database_path, database_url

_engine: Engine | None = None


def make_engine(url: str = "") -> Engine:
    if url:
        # pre_ping: managed Postgres closes idle connections; reconnect quietly.
        return create_engine(url, pool_pre_ping=True, pool_size=5, max_overflow=5)
    path = database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    return create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})


def get_engine() -> Engine:
    global _engine
    ws = sandbox.current.get()
    if ws is not None:  # DEMO_SANDBOX: this browser's own copy (app/sandbox.py)
        return sandbox.engine_for(ws)
    if _engine is None:
        _engine = make_engine(database_url())
    return _engine


def set_engine(engine: Engine) -> None:
    """Used by tests to swap in another database."""
    global _engine
    _engine = engine


def backend_name() -> str:
    """'sqlite' or 'postgresql' (shown in /api/health)."""
    return get_engine().dialect.name


def init_db() -> None:
    engine = get_engine()
    SQLModel.metadata.create_all(engine)
    add_missing_columns(engine)


def add_missing_columns(engine: Engine) -> None:
    """Tiny forward-only migration: add nullable columns that newer code
    expects, so an existing demo database keeps working after an update.
    Works on SQLite and Postgres (uses the SQLAlchemy inspector)."""
    insp = inspect(engine)
    with engine.begin() as conn:
        for table in SQLModel.metadata.sorted_tables:
            have = {c["name"] for c in insp.get_columns(table.name)}
            for col in table.columns:
                if col.name not in have and col.nullable:
                    ddl = col.type.compile(dialect=engine.dialect)
                    conn.exec_driver_sql(f'ALTER TABLE "{table.name}" ADD COLUMN "{col.name}" {ddl}')


def get_session() -> Iterator[Session]:
    """FastAPI dependency."""
    with Session(get_engine()) as session:
        yield session
