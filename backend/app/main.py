"""Bol-Register FastAPI app: JSON API under /api plus the built React app.

Privacy: we never log request bodies, transcripts or health data.
"""

import re
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from sqlmodel import Session

from . import demo, guards, human, sandbox
from .config import static_dir
from .db import get_engine, init_db
from .routes import anm, ask, beneficiaries, due, health, incentive, pair, parse, profile, referrals, today, visits, voice
from .routes import human as human_routes
from .providers.sarvam import caller as sarvam_caller
from .seed import seed_if_empty


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    with Session(get_engine()) as session:
        seed_if_empty(session)
        demo.ensure_current(session)
    yield


def create_app() -> FastAPI:
    app = FastAPI(title="Bol-Register", version="0.1.0", lifespan=lifespan)
    for r in (
        health.router, profile.router, today.router, parse.router, visits.router, beneficiaries.router,
        ask.router, anm.router, voice.router, human_routes.router, incentive.router, pair.router,
        referrals.router,
        due.router,
    ):
        app.include_router(r)
    _bad_numbers(app)
    _guard_writes(app)
    _keep_demo_current(app)
    _sandbox(app)  # after (= outside) the demo roll, so the roll uses this browser's copy
    _cache_headers(app)
    guards.security_headers(app, static_dir() / "index.html")
    _mount_frontend(app)
    app.add_middleware(guards.BodyLimit)  # before the body is read by anything
    # Added last = outermost: JS, CSS, JSON and HTML go out gzipped (the main
    # bundle shrinks ~450 KB → ~140 KB, which matters on a weak rural signal).
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    return app


def _bad_numbers(app: FastAPI) -> None:
    """An id too large for the database (e.g. 10**30) is the client's mistake: 422, not a 500."""

    @app.exception_handler(OverflowError)
    async def overflow(_: Request, __: OverflowError):
        return JSONResponse({"error": "bad_type"}, status_code=422)


SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
# The only writes open without the human check: the check itself.
OPEN_PREFIX = "/api/human/"


def _guard_writes(app: FastAPI) -> None:
    """Every API write needs the human-check cookie (see app/human.py). Reads stay open."""

    @app.middleware("http")
    async def require_human(request: Request, call_next):
        path = request.url.path
        if (
            request.method not in SAFE_METHODS
            and path.startswith("/api/")
            and not path.startswith(OPEN_PREFIX)
            and human.enabled()
            and not human.cookie_valid(request.cookies.get(human.COOKIE))
        ):
            return JSONResponse({"error": "human_check_required"}, status_code=403)
        # Sarvam calls are budgeted per visitor (one solved check), not only in total.
        token = sarvam_caller.set(human.cookie_nonce(request.cookies.get(human.COOKIE)))
        try:
            return await call_next(request)
        finally:
            sarvam_caller.reset(token)


def _roll_demo() -> None:
    with Session(get_engine()) as session:
        demo.ensure_current(session)


def _keep_demo_current(app: FastAPI) -> None:
    """Sample data follows the calendar (app/demo.py): checked once per IST day."""

    @app.middleware("http")
    async def roll_demo(request: Request, call_next):
        path = request.url.path
        if path.startswith("/api/") and not path.startswith(("/api/human/", "/api/health")):
            await run_in_threadpool(_roll_demo)
        return await call_next(request)


def _sandbox(app: FastAPI) -> None:
    """DEMO_SANDBOX=on: every browser works in its own copy of the sample data
    (app/sandbox.py). Health checks and the human check never create one."""

    @app.middleware("http")
    async def workspace(request: Request, call_next):
        path = request.url.path
        if not sandbox.enabled() or not path.startswith("/api/") or path.startswith(("/api/health", "/api/human/")):
            return await call_next(request)
        ws = request.cookies.get(sandbox.COOKIE)
        fresh = False
        if not sandbox.exists(ws):
            # A copy is only made for a person (human check passed), and only a few a
            # minute; anyone else reads the shared sample register and creates nothing.
            nonce = human.cookie_nonce(request.cookies.get(human.COOKIE))
            is_human = not human.enabled() or nonce is not None
            mine = sandbox.for_human(nonce)
            if mine is not None and mine != ws:
                ws, fresh = mine, True  # this person's copy (made by a request moments ago)
            elif is_human and sandbox.may_create():
                # A pruned copy comes back under its old id; otherwise a new one.
                ws = sandbox.remember_human(nonce, ws if sandbox.valid(ws) else sandbox.new_id())
                fresh = True
            else:
                if is_human and request.method not in SAFE_METHODS:
                    # Never write into the shared copy: the app keeps the visit and retries.
                    return JSONResponse({"error": "busy"}, status_code=503, headers={"Retry-After": "30"})
                ws = None
        if ws is not None:
            sandbox.mark_used(ws)
        token = sandbox.current.set(ws)
        try:
            response = await call_next(request)
        finally:
            sandbox.current.reset(token)
        already = any(v.startswith(f"{sandbox.COOKIE}=") for v in response.headers.getlist("set-cookie"))
        if fresh and not already:
            sandbox.set_cookie(response, ws, request)
        return response


def _cache_headers(app: FastAPI) -> None:
    """Hashed build files are cached for a year; the page and service worker are
    always revalidated, so a deploy shows up on the next load. The API sets its own."""

    @app.middleware("http")
    async def cache(request: Request, call_next):
        response = await call_next(request)
        path = request.url.path
        if path.startswith("/api/") or "cache-control" in response.headers:
            return response
        if path.startswith("/assets/") and response.status_code == 200:
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        else:
            response.headers["Cache-Control"] = "no-cache"
        return response


MISSING_FILE = re.compile(r"\.[A-Za-z0-9]{1,8}$")


def _mount_frontend(app: FastAPI) -> None:
    """Serve the Vite build; any non-API path falls back to index.html (SPA)."""
    root = static_dir()
    index = root / "index.html"
    if (root / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=root / "assets"), name="assets")

    # Short links printed on posters and QR codes: straight into the app (after the human check).
    short = {"try": "/app", "try/app": "/app", "try/anm": "/anm"}

    @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def spa(path: str):
        if path.rstrip("/") in short:
            return RedirectResponse(short[path.rstrip("/")], status_code=307)
        if path.startswith("api/") or path == "api":
            raise HTTPException(status_code=404, detail="not_found")
        candidate = (root / path).resolve()
        # Real files at the root of the build (favicon etc.), never outside it.
        if path and candidate.is_file() and root.resolve() in candidate.parents:
            return FileResponse(candidate)
        # A missing *file* (llms.txt, sitemap.xml, .well-known/…json) is a 404, not the app
        # page: tools and crawlers would read our HTML as that file. App routes have no dot.
        if MISSING_FILE.search(path):
            return PlainTextResponse("Not found", status_code=404)
        if index.is_file():
            return FileResponse(index)
        return PlainTextResponse(
            "Frontend not built. Run `npm run build` in frontend/ or use docker compose.",
            status_code=503,
        )


app = create_app()
