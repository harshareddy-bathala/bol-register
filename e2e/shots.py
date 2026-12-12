"""Screenshots of every screen for design review (phone 390 px and desktop 1440 px,
light and dark). Read-only: nothing is saved (the confirm card is opened, not confirmed).

    uv run --with playwright --with altcha python e2e/shots.py <out_dir> [base_url] [screens]

screens: comma-separated subset, e.g. "landing,onboarding" (default: all).
"""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

from human import launch, pass_human_check

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "shots")
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:8000"
ONLY = set(sys.argv[3].split(",")) if len(sys.argv) > 3 else None
OUT.mkdir(parents=True, exist_ok=True)
VIEWPORTS = {"m": {"width": 390, "height": 844}, "d": {"width": 1440, "height": 900}}


def want(name: str) -> bool:
    return ONLY is None or name in ONLY


def settle(page, ms=1200):
    """Scroll to the bottom and back so scroll reveals and lazy figures run, then wait."""
    page.wait_for_timeout(ms)
    h = page.evaluate("document.documentElement.scrollHeight")
    for y in range(0, h, 500):
        page.evaluate(f"window.scrollTo(0, {y})")
        page.wait_for_timeout(60)
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(700)


def shot(page, tag, name, full=True):
    page.screenshot(path=str(OUT / f"{tag}-{name}.png"), full_page=full)


def run(p, vp_key, scheme):
    tag = f"{vp_key}-{scheme}"
    browser = launch(p)
    ctx = browser.new_context(viewport=VIEWPORTS[vp_key])
    # Light is the default; dark is the footer toggle's stored choice.
    ctx.add_init_script(f"try {{ localStorage.setItem('bol-register.theme', '{scheme}') }} catch (e) {{}}")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    if want("landing"):
        page.goto(BASE + "/")
        settle(page, 2500)
        shot(page, tag, "landing")
        shot(page, tag, "landing-fold", full=False)
    if want("check"):
        page.goto(BASE + "/?next=/app#verify")
        page.wait_for_timeout(1500)
        shot(page, tag, "check", full=False)
        page.goto(BASE + "/")  # the same #verify link again, in one page, would close the sheet

    pass_human_check(page, BASE, "/app")
    if want("onboarding"):
        page.evaluate("localStorage.removeItem('bol-register.onboarded'); localStorage.removeItem('bol-register.skipped'); localStorage.removeItem('bol-register.profile')")
        page.goto(BASE + "/app/welcome")
        page.wait_for_timeout(1500)
        shot(page, tag, "onboarding-1")
        page.wait_for_timeout(300)
    page.evaluate("localStorage.setItem('bol-register.onboarded','1'); localStorage.setItem('bol-register.skipped','1'); localStorage.setItem('bol-register.coached','1')")

    if want("today"):
        page.goto(BASE + "/app")
        settle(page, 2000)
        shot(page, tag, "today")
        shot(page, tag, "today-fold", full=False)
    if want("confirm"):
        page.goto(BASE + "/app")
        page.wait_for_timeout(1500)
        if not page.get_by_test_id("sample-golden-te").is_visible():
            page.get_by_text("ఉదాహరణ ప్రయత్నించండి").first.click()
        page.get_by_test_id("sample-golden-te").click()
        page.wait_for_timeout(2500)
        shot(page, tag, "choose", full=False)
        cand = page.locator("[data-testid^=candidate-]").first
        if cand.is_visible():
            cand.click()
            page.wait_for_timeout(2500)
            shot(page, tag, "confirm", full=False)
    for name, path in [("people", "/app/people"), ("person", "/app/person/2"), ("ask", "/app/ask"),
                       ("anm", "/anm"), ("register", "/anm/register/2")]:
        if want(name):
            page.goto(BASE + path)
            settle(page, 1800)
            shot(page, tag, name)
    ctx.close()
    browser.close()
    return errors


with sync_playwright() as p:
    for vp in VIEWPORTS:
        for scheme in ("light", "dark"):
            errs = run(p, vp, scheme)
            print(f"{vp}-{scheme}: {'ok' if not errs else errs}")
print("saved to", OUT)
