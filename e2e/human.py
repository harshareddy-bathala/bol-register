"""Pass the human check (ALTCHA) the way a person does: landing → button → check.

Used by every e2e script before it opens the app. The proof-of-work runs in the
real widget, so this also tests the check end to end.
"""
import re

from playwright.sync_api import Page, expect


def _arrived(base: str, next_path: str):
    # A first run of the ASHA app goes on to onboarding (/app/welcome).
    return re.compile(re.escape(f"{base}{next_path}") + r"(/welcome)?$")


def pass_human_check(page: Page, base: str, next_path: str = "/app") -> None:
    page.goto(f"{base}/?next={next_path}#verify")
    sheet = page.get_by_test_id("human-check")
    try:
        expect(sheet).to_be_visible(timeout=4000)
    except AssertionError:
        # Already verified in this browser context (or HUMAN_CHECK=off): went straight in.
        expect(page).to_have_url(_arrived(base, next_path), timeout=8000)
        return
    page.get_by_test_id("human-check-button").click()
    expect(page).to_have_url(_arrived(base, next_path), timeout=30000)


def launch(p, **kw):
    """Installed Chrome (has speech voices and codecs) if present, else Playwright's Chromium."""
    kw.setdefault("headless", True)
    try:
        return p.chromium.launch(channel="chrome", **kw)
    except Exception:  # noqa: BLE001 - no Chrome on this machine
        return p.chromium.launch(**kw)


_cookie: dict[str, str] = {}
# DEMO_SANDBOX (live demo): the browser's own copy of the sample data. Scripts
# that call the API directly adopt it, so they read what the page wrote.
_ws: dict[str, str] = {}


def adopt_ws(page: Page, base: str) -> None:
    """Reuse the page's sandbox cookie. A copy is made on the first API call after the
    human check (onboarding may not make one), so ask for one if needed."""
    if not any(c["name"] == "bol_ws" for c in page.context.cookies(base)):
        page.evaluate("fetch('/api/today').then(() => null, () => null)")
    for _ in range(30):
        for c in page.context.cookies(base):
            if c["name"] == "bol_ws":
                _ws[base] = f"bol_ws={c['value']}"
                return
        page.wait_for_timeout(100)


def ws_cookie(base: str) -> str:
    return _ws.get(base, "")


def api_cookie(base: str) -> str:
    """A human-check cookie for direct API calls from a script (solves the puzzle in Python).

    Needs the `altcha` package: uv run --with playwright --with altcha python e2e/<script>.py
    """
    if base in _cookie:
        return _cookie[base]
    import json
    import urllib.request

    import altcha

    with urllib.request.urlopen(f"{base}/api/human/challenge") as r:
        challenge = altcha.v2.Challenge.from_dict(json.load(r))
    payload = altcha.Payload(challenge, altcha.solve_challenge(challenge)).to_base64()
    req = urllib.request.Request(f"{base}/api/human/verify", data=json.dumps({"payload": payload}).encode(),
                                 method="POST", headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req) as r:
        cookie = r.headers["Set-Cookie"].split(";")[0]
    _cookie[base] = cookie
    return cookie


def api_write(base: str, path: str, method: str = "POST", body: dict | None = None) -> bytes:
    """POST/PUT to the API with a human-check cookie."""
    import json
    import urllib.request

    req = urllib.request.Request(f"{base}{path}", data=json.dumps(body or {}).encode(), method=method,
                                 headers={"Content-Type": "application/json",
                                          "Cookie": "; ".join(x for x in (api_cookie(base), ws_cookie(base)) if x)})
    with urllib.request.urlopen(req) as r:
        return r.read()
