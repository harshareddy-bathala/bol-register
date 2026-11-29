"""Ask screen: free typed questions, people cards, the LLM note, and the text
field's focus (an ink border, never a square outline inside the pill).

    uv run --with playwright --with altcha python e2e/ask.py <shots> <base_url> [keyed|nokey]

keyed: the server has SARVAM_API_KEY, so free questions must be answered by the LLM.
"""
import sys

from playwright.sync_api import expect, sync_playwright

from human import pass_human_check

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:8000"
KEYED = (sys.argv[3] if len(sys.argv) > 3 else "nokey") == "keyed"

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    pass_human_check(page, BASE)
    page.get_by_test_id("ob-start").click()
    page.get_by_test_id("lang-te").click()
    page.get_by_test_id("ob-skip").click()
    expect(page.get_by_test_id("due-card").first).to_be_visible(timeout=15000)
    page.goto(f"{BASE}/app/ask")
    history = page.get_by_test_id("ask-history").locator(":scope > li")

    def ask_typed(text: str) -> str:
        n = history.count()
        page.get_by_test_id("type-input").fill(text)
        page.get_by_test_id("type-input").press("Enter")
        expect(history).to_have_count(n + 1, timeout=20000)
        return history.last.inner_text()

    # The typed-question field: focused by a click, it shows the pill's ink border, no outline box.
    page.get_by_text("టైప్ చేయండి (పరీక్ష కోసం)").click()
    field = page.get_by_test_id("type-input")
    field.click()
    style = field.evaluate("e => getComputedStyle(e).outlineStyle")
    border = field.evaluate("e => getComputedStyle(e.closest('form')).borderTopColor")
    assert style == "none", f"text field outline is {style}"
    print("focus: outline", style, "| pill border", border)
    page.screenshot(path=f"{OUT}-focus.png")

    # Keyboard focus on a button still shows the ring (accessibility kept).
    page.keyboard.press("Tab")
    ring = page.evaluate("getComputedStyle(document.activeElement).outlineStyle")
    assert ring == "solid", f"button focus ring is {ring}"
    print("keyboard focus ring on buttons:", ring)

    # Free questions.
    a = ask_typed("What was Lakshmi's last BP?")
    people = history.last.get_by_test_id("ask-person")
    expect(people).to_have_count(2)
    print("Lakshmi BP ->", a.replace("\n", " / ")[:220])
    assert "150/96" in a and "120/80" in a, "both Lakshmis' BP expected"
    llm = history.last.get_by_test_id("answered-by-llm").count() == 1
    assert llm == KEYED, f"answered by LLM: {llm}, keyed server: {KEYED}"

    a = ask_typed("ఎంత మంది గర్భిణీలు ఉన్నారు?" if KEYED else "హై రిస్క్ ఎవరు?")
    print("second ->", a.replace("\n", " / ")[:220])
    assert ("8" in a) if KEYED else ("లక్ష్మి" in a)

    # The quick chips still answer from the rules (due list cards).
    page.get_by_test_id("ask_tomorrow_q").click()
    expect(history).to_have_count(3, timeout=15000)
    expect(history.last.get_by_test_id("due-card").first).to_be_visible()
    print("tomorrow chip ->", history.last.inner_text().splitlines()[1][:120])

    # A person card opens her page.
    history.first.get_by_test_id("ask-person").first.click()
    expect(page.get_by_test_id("timeline")).to_be_visible(timeout=10000)
    page.screenshot(path=f"{OUT}-person.png")
    print("page errors:", errors or "none")
    assert not errors
    print("PASS")
    browser.close()
