"""Human check (bot check) in front of the app, using ALTCHA proof-of-work.

No third party and no keys: the server signs a small puzzle, the browser solves
it (about a second on a phone), and the server checks the answer and sets a
signed session cookie. Writes to the API need that cookie, which protects the
live demo's data and any Sarvam credits from scripts. Reads stay open (the data
is fake sample data).

Settings:
- HUMAN_CHECK=off turns the check off (tests, local scripts). Default: on.
- HUMAN_CHECK_SECRET signs challenges and cookies. If unset, a random secret is
  kept in a file next to the SQLite database, so cookies survive restarts.
"""

import base64
import hashlib
import hmac
import secrets
import threading
import time

import altcha

from . import config

COOKIE = "bol_human"
# The cookie is a browser-session cookie (no Max-Age), so a new browser session
# sees the check once; its signed expiry caps how long one cookie is honoured.
COOKIE_HOURS = 12
CHALLENGE_TTL = 10 * 60  # seconds a challenge stays solvable
COST = 5_000  # PBKDF2 iterations per try; ~1 s on a low-cost phone with the widget's workers
ALGORITHM = "PBKDF2/SHA-256"

_lock = threading.Lock()
_secret: bytes | None = None
_used: dict[str, float] = {}  # challenge signature -> expiry, so one solution works once


def enabled() -> bool:
    return config.human_check_enabled()


def _load_secret() -> bytes:
    """The signing secret: env, else a file beside the SQLite DB, else per process."""
    raw = config.human_check_secret()
    if raw:
        return raw.encode()
    path = config.database_path().with_name("human-check.secret")
    try:
        if path.is_file():
            data = path.read_bytes().strip()
            if len(data) >= 32:
                return data
        path.parent.mkdir(parents=True, exist_ok=True)
        data = secrets.token_hex(32).encode()
        path.write_bytes(data)
        path.chmod(0o600)
        return data
    except OSError:
        return secrets.token_hex(32).encode()  # read-only disk (e.g. Postgres-only host)


def secret() -> bytes:
    global _secret
    with _lock:
        if _secret is None:
            _secret = _load_secret()
        return _secret


def reset_for_tests() -> None:
    global _secret
    with _lock:
        _secret = None
        _used.clear()


def new_challenge() -> dict:
    ch = altcha.create_challenge(
        algorithm=ALGORITHM,
        cost=COST,
        expires_at=int(time.time()) + CHALLENGE_TTL,
        hmac_secret=secret(),
    )
    return ch.to_dict()


def _signature_of(payload: str) -> str | None:
    try:
        return altcha.Payload.from_base64(payload).challenge.signature
    except Exception:  # noqa: BLE001 - any malformed payload is just "not verified"
        return None


def verify_payload(payload: str) -> bool:
    """True once per solved challenge; a replayed solution is refused."""
    if not payload or len(payload) > 8_000:
        return False
    sig = _signature_of(payload)
    if not sig:
        return False
    try:
        result = altcha.verify_solution(payload, secret())
    except ValueError:
        return False
    if not result.verified:
        return False
    now = time.time()
    with _lock:
        for k in [k for k, exp in _used.items() if exp < now]:
            del _used[k]
        if sig in _used:
            return False
        _used[sig] = now + CHALLENGE_TTL
    return True


def _mac(text: str) -> str:
    return hmac.new(secret(), f"human:{text}".encode(), hashlib.sha256).hexdigest()


def make_cookie(now: float | None = None) -> str:
    exp = int((now or time.time()) + COOKIE_HOURS * 3600)
    token = f"{exp}.{secrets.token_hex(8)}"
    raw = f"{token}.{_mac(token)}"
    return base64.urlsafe_b64encode(raw.encode()).decode()


def cookie_valid(value: str | None, now: float | None = None) -> bool:
    if not value:
        return False
    try:
        exp, nonce, mac = base64.urlsafe_b64decode(value.encode()).decode().split(".")
        if not hmac.compare_digest(mac, _mac(f"{exp}.{nonce}")):
            return False
        return int(exp) > (now or time.time())
    except (ValueError, UnicodeDecodeError):
        return False


def cookie_nonce(value: str | None) -> str | None:
    """The random part of a valid cookie (one per solved check), else None."""
    if not cookie_valid(value):
        return None
    try:
        return base64.urlsafe_b64decode(value.encode()).decode().split(".")[1]
    except (ValueError, UnicodeDecodeError, IndexError):
        return None
