"""Off-script talk into the main orb (typed, same flow as speech), 12 Dec:
a question goes to Ask, "what can you do" gets help, a name alone asks what was
checked (no empty card), "no, it's Sunitha" changes only the person.

    uv run --with playwright --with altcha python e2e/offscript.py <outdir> [base]
"""

import re
import sys

from playwright.sync_api import expect, sync_playwright

from human import adopt_ws, api_write, pass_human_check

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:8000"
fails = []


def ok(step, passed, detail):
    print(("PASS " if passed else "FAIL ") + f" {step}: {detail}")
    if not passed:
        fails.append(step)


with sync_playwright() as p:
    try:
        browser = p.chromium.launch(channel="chrome", headless=True)
    except Exception:
        browser = p.chromium.launch(headless=True)
    page = browser.new_context(viewport={"width": 360, "height": 780}).new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    pass_human_check(page, BASE)
    adopt_ws(page, BASE)
    api_write(BASE, "/api/demo/reset")
    page.reload()
    page.get_by_test_id("ob-start").click()
    page.get_by_test_id("ob-skip").click()
    sheet = page.get_by_test_id("samples-sheet")  # it opens by itself after skip
    expect(sheet).to_be_visible(timeout=10000)
    page.keyboard.press("Escape")
    expect(sheet).to_be_hidden(timeout=5000)

    def say(text):
        card = page.get_by_test_id("confirm-card")
        if card.count() and card.is_visible():  # a card is open: answer on the card
            box = card.get_by_test_id("type-input")
            if not box.is_visible():
                card.locator("button", has_text=re.compile("Type|టైప్|टाइप")).first.click()
            box.fill(text)
            box.press("Enter")
            return
        box = page.get_by_test_id("type-input").first
        if not box.is_visible():
            page.get_by_text("Type instead (testing)").first.click()
        box.fill(text)
        box.press("Enter")

    # 1. A question into the main orb is answered by Ask.
    say("who is high risk")
    answer = page.get_by_test_id("ask-answer")
    expect(answer).to_be_visible(timeout=10000)
    ok("question", any(w in answer.inner_text() for w in ("Lakshmi", "లక్ష్మి")), answer.inner_text().splitlines()[0])
    answer.get_by_role("button").first.click()

    # 2. "what can you do" -> one-line help with an example.
    say("what can you do")
    msg = page.get_by_test_id("flow-message")
    expect(msg).to_be_visible(timeout=10000)
    ok("help", any(w in msg.inner_text() for w in ("Lakshmi", "లక్ష్మి")), msg.inner_text().splitlines()[0][:90])
    msg.get_by_role("button").last.click()

    # 3. A name alone: no empty card to say yes to; it asks what was checked.
    say("Padma")
    page.wait_for_timeout(1500)
    body = page.inner_text("body")
    yes = page.get_by_test_id("confirm-yes")
    asked = any(w in body for w in ("What did you check", "ఏమి చూశారు"))
    ok("name only", asked and not (yes.count() and yes.is_enabled()), "asked what was checked" if asked else body[:120])
    say("BP 120 by 80, iron given")
    expect(page.get_by_test_id("confirm-yes")).to_be_enabled(timeout=10000)
    card = page.get_by_test_id("confirm-card").inner_text()
    ok("answer fills the card", "120/80" in card and any(w in card for w in ("Padma", "పద్మ")), card.replace("\n", " / ")[:120])

    # 4. "no, it's Sunitha": only the person changes.
    say("no, it's Sunitha")
    page.wait_for_timeout(1500)
    card = page.get_by_test_id("confirm-card").inner_text()
    ok("change person", any(w in card for w in ("Sunitha", "సునీత")) and "120/80" in card, card.replace("\n", " / ")[:120])
    page.screenshot(path=f"{OUT}/offscript-person.png")

    ok("no page errors", not errors, "; ".join(errors)[:200] or "none")
    browser.close()

sys.exit(1 if fails else 0)
