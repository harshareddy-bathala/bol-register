"""Pair a phone with this browser's sandbox (DEMO_SANDBOX only; see app/sandbox.py).

The ANM page asks for a code and shows it as a QR code. Scanning it opens
GET /api/pair/<code> on the phone, which joins the same sample register and
lands on the ASHA app. Codes work once and expire after 10 minutes.
"""

import segno
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import RedirectResponse

from .. import sandbox

router = APIRouter(prefix="/api")


def _base(request: Request) -> str:
    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    return f"{proto}://{request.url.netloc}"


@router.post("/pair")
def make_pair(request: Request) -> dict:
    ws = sandbox.current.get()
    if not sandbox.enabled() or ws is None:
        raise HTTPException(status_code=404, detail="sandbox_off")
    code = sandbox.make_code(ws)
    url = f"{_base(request)}/api/pair/{code}"
    svg = segno.make(url, error="m").svg_inline(scale=6, border=2, dark="#111", light="#fff")
    return {"code": code, "url": url, "qr_svg": svg, "expires_in": sandbox.PAIR_TTL}


@router.get("/pair/{code}", include_in_schema=False)
def join_pair(code: str, request: Request):
    ws = sandbox.claim(code) if sandbox.enabled() else None
    resp = RedirectResponse("/app" if ws else "/app?pair=expired", status_code=303)
    if ws:
        sandbox.set_cookie(resp, ws, request)
    return resp
