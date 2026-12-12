"""A private copy of the sample register per browser (DEMO_SANDBOX=on).

Why: at the finale many people use the same live link at once. Without this,
one visitor's test visits, new people and "Reset demo data" reach everyone,
including the stage demo. With it, the `bol_ws` cookie names a small SQLite
file of its own, seeded on first use. `db.get_engine()` reads the current
workspace from a context variable set by the middleware in main.py.

Pairing: the ANM page asks for a one-time code (`POST /api/pair`) and shows it
as a QR code. Opening `/api/pair/<code>` on a phone puts that phone in the same
workspace, so the phone + laptop story works for anyone.
Fake sample data only; real use runs with this off.
"""

from __future__ import annotations

import re
import secrets
import threading
import time
from collections import OrderedDict
from contextvars import ContextVar
from pathlib import Path

from sqlalchemy.engine import Engine
from sqlmodel import Session, SQLModel, create_engine

from . import config

COOKIE = "bol_ws"
MAX_AGE = 7 * 24 * 3600
_ID = re.compile(r"^[a-f0-9]{24}$")
MAX_FILES = 400          # oldest files beyond this are removed
MAX_OPEN = 48            # engines kept open at once
PAIR_TTL = 10 * 60       # a pairing code lasts 10 minutes, and works once

current: ContextVar[str | None] = ContextVar("bol_ws", default=None)
_engines: OrderedDict[str, Engine] = OrderedDict()
_lock = threading.Lock()
_codes: dict[str, tuple[str, float]] = {}


def enabled() -> bool:
    return config.demo_sandbox()


def new_id() -> str:
    return secrets.token_hex(12)


def valid(ws: str | None) -> bool:
    return bool(ws and _ID.match(ws))


def folder() -> Path:
    return config.database_path().parent / "ws"


def _path(ws: str) -> Path:
    return folder() / f"{ws}.db"


def engine_for(ws: str) -> Engine:
    with _lock:
        eng = _engines.get(ws)
        if eng is not None:
            _engines.move_to_end(ws)
            return eng
        path = _path(ws)
        fresh = not path.exists()
        path.parent.mkdir(parents=True, exist_ok=True)
        eng = create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})
        if fresh:
            _prune()
            _init(eng)
        else:
            path.touch()  # mtime = last use, for pruning
        _engines[ws] = eng
        while len(_engines) > MAX_OPEN:
            _, old = _engines.popitem(last=False)
            old.dispose()
        return eng


def _init(eng: Engine) -> None:
    from . import demo
    from .db import add_missing_columns
    from .seed import seed_if_empty

    SQLModel.metadata.create_all(eng)
    add_missing_columns(eng)
    with Session(eng) as session:
        seed_if_empty(session)
        demo.ensure_current(session)


def _prune() -> None:
    files = sorted(folder().glob("*.db"), key=lambda p: p.stat().st_mtime)
    for p in files[: max(0, len(files) - MAX_FILES + 1)]:
        ws = p.stem
        eng = _engines.pop(ws, None)
        if eng is not None:
            eng.dispose()
        p.unlink(missing_ok=True)


# ---- pairing ---------------------------------------------------------------

def make_code(ws: str) -> str:
    now = time.time()
    for code, (_, exp) in list(_codes.items()):
        if exp < now:
            _codes.pop(code, None)
    code = f"{secrets.randbelow(900000) + 100000}"
    _codes[code] = (ws, now + PAIR_TTL)
    return code


def claim(code: str) -> str | None:
    """The workspace for a pairing code, once; None if unknown or expired."""
    item = _codes.pop(code.strip(), None)
    if item is None or item[1] < time.time():
        return None
    return item[0]


def set_cookie(response, ws: str, request) -> None:
    secure = request.headers.get("x-forwarded-proto", request.url.scheme) == "https"
    response.set_cookie(COOKIE, ws, max_age=MAX_AGE, httponly=True, samesite="lax", secure=secure, path="/")
