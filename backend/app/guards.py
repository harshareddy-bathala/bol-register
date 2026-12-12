"""Request size limits and security headers (added 12 Dec after a security review).

- BodyLimit: an API write can carry at most 64 KB of JSON (a visit is ~2 KB), and
  /api/stt at most 3 MB of audio. Checked on Content-Length and again while the
  body streams in, so a large upload is refused before it is spooled anywhere.
- security_headers: a Content-Security-Policy (only our own scripts, plus the
  hash of the one inline theme script in index.html), no framing, no sniffing,
  a strict referrer, the microphone for this site only, HSTS behind HTTPS.
"""

from __future__ import annotations

import base64
import hashlib
import json
import re
from pathlib import Path

from fastapi import FastAPI, Request

JSON_LIMIT = 64 * 1024
AUDIO_LIMIT = 3 * 1024 * 1024
WRITE_METHODS = {b"POST", b"PUT", b"PATCH", "POST", "PUT", "PATCH"}


class _TooLarge(Exception):
    pass


class BodyLimit:
    """Pure ASGI middleware: 413 {"error": "too_large"} for oversized API bodies."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in WRITE_METHODS or not scope["path"].startswith("/api/"):
            return await self.app(scope, receive, send)
        limit = AUDIO_LIMIT if scope["path"] == "/api/stt" else JSON_LIMIT
        for name, value in scope.get("headers", []):
            if name == b"content-length":
                try:
                    if int(value) > limit:
                        return await _refuse(send)
                except ValueError:
                    return await _refuse(send, 400, "bad_length")
        seen = 0
        started = False

        async def counted():
            nonlocal seen
            message = await receive()
            if message["type"] == "http.request":
                seen += len(message.get("body", b""))
                if seen > limit:
                    raise _TooLarge()
            return message

        async def tracked(message):
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, counted, tracked)
        except _TooLarge:
            if not started:
                await _refuse(send)


async def _refuse(send, status: int = 413, code: str = "too_large") -> None:
    body = json.dumps({"error": code}).encode()
    await send({"type": "http.response.start", "status": status,
                "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())]})
    await send({"type": "http.response.body", "body": body})


def _inline_script_hashes(index: Path) -> list[str]:
    """sha256 of every inline <script> in the built index.html (the theme script)."""
    try:
        html = index.read_text(encoding="utf-8")
    except OSError:
        return []
    out = []
    for m in re.finditer(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", html, re.S):
        digest = hashlib.sha256(m.group(1).encode("utf-8")).digest()
        out.append(f"'sha256-{base64.b64encode(digest).decode()}'")
    return out


def csp(index: Path) -> str:
    scripts = " ".join(["'self'", *_inline_script_hashes(index)])
    return "; ".join([
        "default-src 'self'",
        f"script-src {scripts}",
        # The ALTCHA widget solves its puzzle in workers made from data:/blob: URLs.
        "worker-src 'self' blob: data:",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "media-src 'self' blob: data:",
        "connect-src 'self'",
        "manifest-src 'self'",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
    ])


def security_headers(app: FastAPI, index: Path) -> None:
    policy = csp(index)

    @app.middleware("http")
    async def headers(request: Request, call_next):
        response = await call_next(request)
        h = response.headers
        h.setdefault("Content-Security-Policy", policy)
        h.setdefault("X-Content-Type-Options", "nosniff")
        h.setdefault("X-Frame-Options", "DENY")
        h.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        h.setdefault("Permissions-Policy", "microphone=(self), camera=(), geolocation=(), payment=()")
        if request.headers.get("x-forwarded-proto", request.url.scheme).split(",")[0].strip() == "https":
            h.setdefault("Strict-Transport-Security", "max-age=31536000")
        return response
