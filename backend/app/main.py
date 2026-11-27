"""Bol-Register FastAPI app: JSON API under /api plus the built React app.

Privacy: we never log request bodies, transcripts or health data.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from sqlmodel import Session

from .config import static_dir
from .db import get_engine, init_db
from .routes import anm, ask, beneficiaries, health, parse, profile, today, visits, voice
from .seed import seed_if_empty


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    with Session(get_engine()) as session:
        seed_if_empty(session)
    yield


def create_app() -> FastAPI:
    app = FastAPI(title="Bol-Register", version="0.1.0", lifespan=lifespan)
    for r in (
        health.router, profile.router, today.router, parse.router, visits.router, beneficiaries.router,
        ask.router, anm.router, voice.router,
    ):
        app.include_router(r)
    _mount_frontend(app)
    return app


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
