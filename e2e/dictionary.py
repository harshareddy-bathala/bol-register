"""Personal dictionary: a name the app did not know -> she says who she meant ->
saved -> the same name is understood straight away next time, and listed under
"Names I learned" in the Me sheet.

    uv run --with playwright --with altcha python e2e/dictionary.py [shots] [base_url]
"""
import sys

from playwright.sync_api import expect, sync_playwright

from human import api_write, pass_human_check

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:8000"
SAID = "సుమలతకి ఆరు నెలలు, బీపీ నూట పది బై డెబ్బై"
log = []

with sync_playwright() as p:
    api_write(BASE, "/api/demo/reset")
    browser = p.chromium.launch(channel="chrome", headless=True)
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.add_init_script("localStorage.setItem('bol-register.onboarded', '1'); localStorage.setItem('bol-register.skipped', '1')")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    pass_human_check(page, BASE)
    expect(page.get_by_test_id("due-card").first).to_be_visible()
    card = page.get_by_test_id("confirm-card")
    yes = page.get_by_test_id("confirm-yes")

    def type_on_today(words):
        if not page.get_by_test_id("type-input").first.is_visible():
            page.get_by_text("టైప్ చేయండి (పరీక్ష కోసం)").first.click()
        page.get_by_test_id("type-input").first.fill(words)
        page.get_by_test_id("type-input").first.press("Enter")

    def type_in_card(words):
        if not card.get_by_test_id("type-input").is_visible():
            card.get_by_text("టైప్ చేయండి (పరీక్ష కోసం)").click()
        card.get_by_test_id("type-input").fill(words)
        card.get_by_test_id("type-input").press("Enter")

    # 1. Unknown -> "no, another name" -> Padma -> yes -> learned
    type_on_today(SAID)
    expect(page.get_by_test_id("not-new")).to_be_visible(timeout=10000)
    page.get_by_test_id("not-new").click()
    type_in_card("పద్మ")
    expect(card.get_by_test_id("person-row")).to_contain_text("పద్మ", timeout=10000)
    expect(yes).to_be_enabled()
    yes.click()
    learned = page.get_by_test_id("learned")
    expect(learned).to_be_visible(timeout=10000)
    log.append("saved sheet: " + learned.inner_text())
    page.wait_for_timeout(700)
    page.screenshot(path=f"{OUT}/dict-1-learned.png")
    expect(card).to_be_hidden(timeout=20000)

    # 2. Same words again -> Padma straight away (no "someone new?")
    page.wait_for_timeout(500)
    type_on_today(SAID)
    expect(card).to_be_visible(timeout=10000)
    expect(card.get_by_test_id("person-row")).to_contain_text("పద్మ", timeout=10000)
    assert not page.get_by_test_id("not-new").is_visible()
    log.append("second time: " + card.get_by_test_id("person-row").inner_text().replace("\n", " "))
    card.get_by_text("రద్దు").click()
    expect(card).to_be_hidden(timeout=10000)

    # 3. Me sheet lists it
    page.get_by_test_id("tab-me").click()
    words = page.get_by_test_id("dictionary")
    expect(words).to_be_visible(timeout=10000)
    log.append("me sheet: " + words.inner_text().replace("\n", " "))
    page.wait_for_timeout(700)
    page.screenshot(path=f"{OUT}/dict-2-me.png")

    log.append(f"page errors: {errors or 'none'}")
    assert not errors
    browser.close()

print("\n".join(log))
print("PASS")
