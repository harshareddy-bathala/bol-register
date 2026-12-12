"""Pair a phone with this browser's sandbox (DEMO_SANDBOX only; see app/sandbox.py).

The ANM page asks for a link (POST /api/pair) and shows it as a QR code. The
link carries a long random token and opens /app/join/<token> on the phone, which
asks "join the laptop's sample register?" first. Joining is a POST (behind the
human check), works once and within 10 minutes. The phone's own copy is kept in
`bol_ws_prev`, so it can go back (POST /api/pair/leave).
"""

import segno
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse, RedirectResponse

from .. import sandbox

router = APIRouter(prefix="/api")


def _base(request: Request) -> str:
    proto = request.headers.get("x-forwarded-proto", request.url.scheme).split(",")[0].strip()
    return f"{proto}://{request.url.netloc}"


@router.post("/pair")
def make_pair(request: Request) -> dict:
    ws = sandbox.current.get()
    if not sandbox.enabled() or ws is None:
        raise HTTPException(status_code=404, detail="sandbox_off")
    code = sandbox.make_code(ws)
    url = f"{_base(request)}/app/join/{code}"
    svg = segno.make(url, error="m").svg_inline(scale=6, border=2, dark="#111", light="#fff")
    return {"code": code, "url": url, "qr_svg": svg, "expires_in": sandbox.PAIR_TTL}


@router.get("/pair/{code}/status")
def pair_status(code: str) -> dict:
    """Is this link still good? (Read only: the phone shows "join?" or "expired".)"""
    return {"valid": sandbox.enabled() and sandbox.peek(code)}


@router.post("/pair/{code}/join")
def join_pair(code: str, request: Request):
    ws = sandbox.claim(code) if sandbox.enabled() else None
    if not ws:
        return JSONResponse({"joined": False, "error": "expired"}, status_code=410)
    resp = JSONResponse({"joined": True})
    mine = request.cookies.get(sandbox.COOKIE)
    if sandbox.valid(mine) and mine != ws:
        sandbox.set_cookie(resp, mine, request, name=sandbox.PREV_COOKIE)
    sandbox.set_cookie(resp, ws, request)
    return resp


@router.post("/pair/leave")
def leave_pair(request: Request):
    """Back to the copy this browser had before it joined another."""
    prev = request.cookies.get(sandbox.PREV_COOKIE)
    if not sandbox.valid(prev):
        return JSONResponse({"left": False}, status_code=409)
    resp = JSONResponse({"left": True})
    sandbox.set_cookie(resp, prev, request)
    resp.delete_cookie(sandbox.PREV_COOKIE, path="/")
    return resp


@router.get("/pair/{code}", include_in_schema=False)
def old_link(code: str):
    """Links made before 12 Dec pointed here: send them to the asking page (no side effect)."""
    return RedirectResponse(f"/app/join/{code}", status_code=303)
