"""POST /api/demo/parse: the landing page's "say it yourself" demo.

Same input and output as /api/parse, but safe to leave open to anyone:
- no human check (exempted in app/main.py), so a visitor can try one sentence;
- rules only: never calls Sarvam or the LLM, even when a key is set (no cost);
- writes nothing; transcripts are never logged or stored;
- a small per-IP rate limit, kept in memory (one container, prototype).
"""

from __future__ import annotations

import time
from collections import deque
from threading import Lock
from typing import Optional

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlmodel import Session

from ..db import get_session
from ..parser.parse import Context, parse
from ..timeutil import today as ist_today
from .parse import ParseContext, people_from_db

router = APIRouter(prefix="/api/demo", tags=["demo"])

LIMIT = 20  # requests
WINDOW = 60.0  # seconds
_hits: dict[str, deque[float]] = {}
_lock = Lock()


class DemoParseIn(BaseModel):
    transcript: str = Field(default="", max_length=300)
    language: str = "te"
    languages: list[str] = Field(default_factory=list, max_length=5)
    context: Optional[ParseContext] = None


def client_ip(request: Request) -> str:
    """The visitor's address; behind Fly/Render the proxy puts it in a header."""
    for header in ("fly-client-ip", "x-forwarded-for"):
        value = request.headers.get(header, "").split(",")[0].strip()
        if value:
            return value
    return request.client.host if request.client else "unknown"


def allow(ip: str, now: float | None = None) -> bool:
    """Sliding window: at most LIMIT calls per WINDOW seconds per address."""
    now = time.monotonic() if now is None else now
    with _lock:
        if len(_hits) > 10_000:  # forget idle addresses so memory stays small
            for key in [k for k, q in _hits.items() if not q or now - q[-1] > WINDOW]:
                del _hits[key]
        q = _hits.setdefault(ip, deque())
        while q and now - q[0] > WINDOW:
            q.popleft()
        if len(q) >= LIMIT:
            return False
        q.append(now)
        return True


def reset_for_tests() -> None:
    with _lock:
        _hits.clear()


@router.post("/parse")
def demo_parse(body: DemoParseIn, request: Request, session: Session = Depends(get_session)):
    if not allow(client_ip(request)):
        return JSONResponse({"error": "rate_limited"}, status_code=429, headers={"Retry-After": str(int(WINDOW))})
    ctx = Context(**body.context.model_dump()) if body.context else None
    result = parse(body.transcript, body.language, people_from_db(session), ist_today(),
                   languages=body.languages, context=ctx)  # the rule-based parser only
    return result.to_dict()
