"""Bol-Register FastAPI app: JSON API under /api plus the built React app.

Privacy: we never log request bodies, transcripts or health data.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from sqlmodel import Session

from . import demo, human
from .config import static_dir
from .db import get_engine, init_db
from .routes import anm, ask, beneficiaries, demo_parse, health, incentive, parse, profile, today, visits, voice
from .routes import human as human_routes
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
        ask.router, anm.router, voice.router, human_routes.router, incentive.router, demo_parse.router,
    ):
        app.include_router(r)
    _guard_writes(app)
    _keep_demo_current(app)
    _mount_frontend(app)
    return app


SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
# Writes that are open without the human check: the check itself, and the landing
# page's rules-only demo parse (writes nothing, rate limited; routes/demo_parse.py).
OPEN_PREFIX = "/api/human/"
OPEN_PATHS = {"/api/demo/parse"}


def _guard_writes(app: FastAPI) -> None:
    """Every API write needs the human-check cookie (see app/human.py). Reads stay open."""

    @app.middleware("http")
    async def require_human(request: Request, call_next):
        path = request.url.path
        if (
            request.method not in SAFE_METHODS
            and path.startswith("/api/")
            and not path.startswith(OPEN_PREFIX)
            and path not in OPEN_PATHS
            and human.enabled()
            and not human.cookie_valid(request.cookies.get(human.COOKIE))
        ):
            return JSONResponse({"error": "human_check_required"}, status_code=403)
        return await call_next(request)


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


def _mount_frontend(app: FastAPI) -> None:
    """Serve the Vite build; any non-API path falls back to index.html (SPA)."""
    root = static_dir()
    index = root / "index.html"
    if (root / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=root / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path.startswith("api/") or path == "api":
            raise HTTPException(status_code=404, detail="not_found")
        candidate = (root / path).resolve()
        # Real files at the root of the build (favicon etc.), never outside it.
        if path and candidate.is_file() and root.resolve() in candidate.parents:
            return FileResponse(candidate)
        if index.is_file():
            return FileResponse(index)
        return PlainTextResponse(
            "Frontend not built. Run `npm run build` in frontend/ or use docker compose.",
            status_code=503,
        )


app = create_app()
