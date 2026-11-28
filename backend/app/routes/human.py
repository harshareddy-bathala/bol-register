"""Human check endpoints: get a puzzle, send the solution, ask whether verified."""

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from .. import human

router = APIRouter(prefix="/api/human", tags=["human"])


class VerifyBody(BaseModel):
    payload: str


def _secure(request: Request) -> bool:
    # Behind Fly/Render the TLS ends at the proxy, which sets X-Forwarded-Proto.
    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    return proto.split(",")[0].strip() == "https"


@router.get("/challenge")
def challenge() -> JSONResponse:
    return JSONResponse(human.new_challenge(), headers={"Cache-Control": "no-store"})


@router.post("/verify")
def verify(body: VerifyBody, request: Request, response: Response) -> dict:
    if not human.verify_payload(body.payload):
        response.status_code = 400
        return {"verified": False, "error": "not_verified"}
    response.set_cookie(
        human.COOKIE,
        human.make_cookie(),  # no max_age/expires: gone when the browser session ends
        httponly=True,
        samesite="lax",
        secure=_secure(request),
        path="/",
    )
    response.headers["Cache-Control"] = "no-store"
    return {"verified": True}


@router.get("/status")
def status(request: Request, response: Response) -> dict:
    response.headers["Cache-Control"] = "no-store"
    required = human.enabled()
    verified = (not required) or human.cookie_valid(request.cookies.get(human.COOKIE))
    return {"required": required, "verified": verified}
