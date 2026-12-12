"""Laptop speaking: hold Space anywhere to talk; a click listens with a Stop button.

    uv run --with playwright --with altcha python e2e/space.py OUT_DIR [BASE_URL]

Speech recognition is faked (a headless browser has no microphone): it "hears" a
fixed visit sentence, so the test checks our controls, not Chrome's recogniser.
"""
import os
import sys

from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from human import launch, pass_human_check  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:8000"
SAID = "Rekha five months BP 120 by 80 calcium given"

FAKE = """
(() => {
  class FakeRec {
    constructor() { this.lang = 'en-IN'; this.continuous = false; this.interimResults = false; window.__rec = this }
    start() {
      window.__starts = (window.__starts || 0) + 1
      setTimeout(() => this.onstart && this.onstart(), 10)
      this._t = setTimeout(() => this._emit(true), 300)
    }
    _emit(interim) {
      const alt = { transcript: '%s', confidence: 0.9 }
      const res = [alt]; res.isFinal = !interim
      this.onresult && this.onresult({ resultIndex: 0, results: [res] })
    }
    stop() { clearTimeout(this._t); this._emit(false); setTimeout(() => this.onend && this.onend(), 20) }
    abort() { clearTimeout(this._t); setTimeout(() => this.onend && this.onend(), 5) }
  }
  window.SpeechRecognition = FakeRec; window.webkitSpeechRecognition = FakeRec
})()
""" % SAID

with sync_playwright() as p:
    # No fake microphone: with a Sarvam key the app would send the fake device's beep
    # to Sarvam; without a device it uses the (faked) browser transcript, keyed or not.
    browser = launch(p)
    ctx = browser.new_context(viewport={"width": 1366, "height": 768})
    ctx.add_init_script(FAKE)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    pass_human_check(page, BASE, "/app")
    if "/welcome" in page.url:
        page.get_by_test_id("ob-start").click()
        page.get_by_test_id("lang-en").click()
        page.get_by_test_id("ob-skip").click()
    page.wait_for_url("**/app")
    page.keyboard.press("Escape")
    expect(page.get_by_test_id("space-hint")).to_be_visible()
    print("1 hint:", page.get_by_test_id("space-hint").inner_text())

    # Hold Space (focus on the page, not a button), let go: the card opens.
    page.locator("body").click(position={"x": 5, "y": 400})
    y0 = page.evaluate("window.scrollY")
    page.keyboard.down("Space")
    expect(page.get_by_test_id("mic-button")).to_have_attribute("aria-pressed", "true")
    page.wait_for_timeout(900)
    scrolled = page.evaluate("window.scrollY") - y0
    assert scrolled == 0, "Space must not scroll the page"
    page.keyboard.up("Space")
    expect(page.get_by_test_id("confirm-yes")).to_be_visible(timeout=10000)
    print("2 held Space -> card; page scrolled:", scrolled)
    page.screenshot(path=os.path.join(OUT, "space-card.png"))
    page.get_by_test_id("confirm-cancel").click()
    page.wait_for_timeout(600)

    # A click listens with a Stop button; Stop ends it and the card opens.
    page.get_by_test_id("mic-button").click()
    expect(page.get_by_test_id("mic-stop")).to_be_visible()
    page.screenshot(path=os.path.join(OUT, "space-click-listen.png"))
    page.get_by_test_id("mic-stop").click()
    expect(page.get_by_test_id("confirm-yes")).to_be_visible(timeout=10000)
    print("3 click -> Stop -> card")
    page.get_by_test_id("confirm-cancel").click()
    page.wait_for_timeout(600)

    # A second click also stops; Esc cancels and saves nothing.
    page.get_by_test_id("mic-button").click()
    expect(page.get_by_test_id("mic-stop")).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.get_by_test_id("mic-stop")).to_have_count(0)
    expect(page.get_by_test_id("mic-button")).to_have_attribute("aria-pressed", "false")
    page.wait_for_timeout(800)
    assert page.get_by_test_id("confirm-yes").count() == 0, "Esc must not open a card"
    print("4 Esc cancels, no card")

    # Space in a text field types a space, never talks.
    page.goto(BASE + "/app/people")
    box = page.get_by_role("searchbox").first
    box.click()
    starts = page.evaluate("window.__starts || 0")
    box.type("a b")
    assert box.input_value() == "a b" and page.evaluate("window.__starts || 0") == starts
    print("5 Space in search types a space")
    print("page errors:", errors or "none")
    browser.close()
