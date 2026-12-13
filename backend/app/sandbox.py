"""A private copy of the sample register per browser (DEMO_SANDBOX=on).

Why: at the finale many people use the same live link at once. Without this,
one visitor's test visits, new people and "Reset demo data" reach everyone,
including the stage demo. With it, the `bol_ws` cookie names a small SQLite
file of its own, seeded on first use. `db.get_engine()` reads the current
workspace from a context variable set by the middleware in main.py.

A copy is made only for a browser that passed the human check, at most
NEW_PER_MIN a minute; requests without one read the shared sample register and
create nothing (so a script cannot churn away everyone's copy). Copies used in
the last 3 hours are never pruned.

Pairing: the ANM page asks for a one-time link (`POST /api/pair`) and shows it
as a QR code. The phone opens `/app/join/<token>`, says "join?", then
`POST /api/pair/<token>/join` puts it in the same workspace.
Fake sample data only; real use runs with this off.
"""

from __future__ import annotations

import os
import re
import secrets
import threading
import time
from collections import OrderedDict, deque
from contextvars import ContextVar
from pathlib import Path

from sqlalchemy.engine import Engine
from sqlmodel import Session, SQLModel, create_engine

from . import config

COOKIE = "bol_ws"
PREV_COOKIE = "bol_ws_prev"  # the copy a phone had before it joined a laptop's (to go back)
MAX_AGE = 7 * 24 * 3600
_ID = re.compile(r"^[a-f0-9]{24}$")
MAX_FILES = 400          # beyond this, the least recently used idle copies are removed
HARD_MAX_FILES = 1000    # never more than this many (a copy is ~100 KB)
KEEP_RECENT_S = 3 * 3600  # a copy used in the last 3 hours is never removed
MAX_OPEN = 48            # engines kept open at once
PAIR_TTL = 10 * 60       # a pairing link lasts 10 minutes, and works once
# New copies are only made for a browser that passed the human check (see main.py),
# and at most this many a minute in all, so a script cannot churn everyone's copy away.
NEW_PER_MIN = 30
TOUCH_EVERY_S = 300

current: ContextVar[str | None] = ContextVar("bol_ws", default=None)
_engines: OrderedDict[str, Engine] = OrderedDict()
_lock = threading.Lock()
_codes: dict[str, tuple[str, float]] = {}
_last_used: dict[str, float] = {}   # ws -> time.time() of its last request
_touched: dict[str, float] = {}     # ws -> when its file mtime was last refreshed
_created: deque[float] = deque()
# One copy per solved human check: a page's first requests arrive together without a
# cookie yet, and must all land in the same copy (and a script cannot mint many).
_by_human: OrderedDict[str, str] = OrderedDict()


def for_human(nonce: str | None) -> str | None:
    """The copy already made for this human-check cookie, if any."""
    if nonce is None:
        return None
    with _lock:
        ws = _by_human.get(nonce)
        if ws is not None:
            _by_human.move_to_end(nonce)
        return ws


def remember_human(nonce: str | None, ws: str) -> str:
    """Bind a new copy to this cookie; if another request just did, use that one."""
    if nonce is None:
        return ws
    with _lock:
        ws = _by_human.setdefault(nonce, ws)
        while len(_by_human) > 5000:
            _by_human.popitem(last=False)
        return ws


def enabled() -> bool:
    return config.demo_sandbox()


def new_id() -> str:
    return secrets.token_hex(12)


def valid(ws: str | None) -> bool:
    return bool(ws and _ID.fullmatch(ws))


def folder() -> Path:
    return config.database_path().parent / "ws"


def _path(ws: str) -> Path:
    return folder() / f"{ws}.db"


def exists(ws: str) -> bool:
    return valid(ws) and (ws in _engines or _path(ws).is_file())


def may_create() -> bool:
    """Room for one more copy now? (Counts it if so.)"""
    now = time.monotonic()
    with _lock:
        while _created and now - _created[0] > 60:
            _created.popleft()
        if len(_created) >= NEW_PER_MIN:
            return False
        try:
            count = sum(1 for _ in folder().glob("*.db"))
        except OSError:
            count = 0
        if count >= HARD_MAX_FILES and not _prunable():
            return False
        _created.append(now)
        return True


def mark_used(ws: str) -> None:
    """Remember when this copy was last used, so pruning never removes a live one."""
    now = time.time()
    _last_used[ws] = now
    if now - _touched.get(ws, 0) > TOUCH_EVERY_S:
        try:
            os.utime(_path(ws))  # never creates the file: a new copy is seeded by engine_for
            _touched[ws] = now
        except OSError:
            pass


def engine_for(ws: str) -> Engine:
    with _lock:
        eng = _engines.get(ws)
        if eng is not None:
            _engines.move_to_end(ws)
            return eng
        path = _path(ws)
        fresh = not path.exists()
        path.parent.mkdir(parents=True, exist_ok=True)
        if fresh:
            _prune()
        eng = create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})
        if fresh:
            _init(eng)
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


def _last(p: Path) -> float:
    try:
        return max(p.stat().st_mtime, _last_used.get(p.stem, 0))
    except OSError:
        return 0


def _prunable() -> list[Path]:
    """Idle copies, least recently used first (called with the lock held)."""
    cutoff = time.time() - KEEP_RECENT_S
    files = [(p, _last(p)) for p in folder().glob("*.db")]
    return [p for p, t in sorted(files, key=lambda x: x[1]) if t < cutoff]


def _prune() -> None:
    """Called with the lock held, before a new copy is made."""
    try:
        count = sum(1 for _ in folder().glob("*.db"))
    except OSError:
        return
    extra = count - MAX_FILES + 1
    if extra <= 0:
        return
    for p in _prunable()[:extra]:
        ws = p.stem
        eng = _engines.pop(ws, None)
        if eng is not None:
            eng.dispose()
        _last_used.pop(ws, None)
        _touched.pop(ws, None)
        p.unlink(missing_ok=True)


# ---- pairing ---------------------------------------------------------------
# The QR code carries a long random token (not a short code anyone could guess).
# Opening it on a phone shows "join this register?" first; joining is a POST.

def make_code(ws: str) -> str:
    now = time.time()
    with _lock:
        for code, (_, exp) in list(_codes.items()):
            if exp < now:
                _codes.pop(code, None)
        code = secrets.token_urlsafe(16)
        _codes[code] = (ws, now + PAIR_TTL)
    return code


def peek(code: str) -> bool:
    item = _codes.get(code.strip())
    return item is not None and item[1] >= time.time()


def claim(code: str) -> str | None:
    """The workspace for a pairing token, once; None if unknown or expired."""
    with _lock:
        item = _codes.pop(code.strip(), None)
    if item is None or item[1] < time.time():
        return None
    return item[0]


def set_cookie(response, ws: str, request, name: str = COOKIE) -> None:
    # The first value is the client's own scheme ("https,http" behind two proxies).
    proto = request.headers.get("x-forwarded-proto", request.url.scheme).split(",")[0].strip()
    secure = proto == "https"
    response.set_cookie(name, ws, max_age=MAX_AGE, httponly=True, samesite="lax", secure=secure, path="/")
