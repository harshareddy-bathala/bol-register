"""Said once -> filled in N registers, and the monthly incentive claim (sample rates).

Golden sample -> Ramesh's Lakshmi -> Yes: the saved sheet lists the registers this
one visit filled; the claim grows; asking "ఈ నెల నా incentive ఎంత?" answers with
the claim card; the Me sheet shows it; /anm shows the claim and the register tabs.

    uv run --with playwright --with altcha python e2e/claim.py [shots] [base_url]
"""
import json
import sys
import urllib.request

from playwright.sync_api import expect, sync_playwright

from human import api_write, launch, pass_human_check

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:8000"
log = []


PAGE = None  # the test page: read the claim in its own register (DEMO_SANDBOX)


def claim_total():
    if PAGE is not None:
        return PAGE.evaluate("fetch('/api/incentive').then(r => r.json()).then(j => j.total)")
    with urllib.request.urlopen(BASE + "/api/incentive") as r:
        return json.load(r)["total"]


def open_samples(page):
    page.get_by_text("Try a sample").or_(page.get_by_text("ఉదాహరణ ప్రయత్నించండి")).first.click()


with sync_playwright() as p:
    api_write(BASE, "/api/demo/reset")
    browser = launch(p, headless=True)
    page = browser.new_context(viewport={"width": 390, "height": 844}).new_page()
    page.add_init_script("localStorage.setItem('bol-register.onboarded', '1'); localStorage.setItem('bol-register.skipped', '1')")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    pass_human_check(page, BASE)
    expect(page.get_by_test_id("due-card").first).to_be_visible()
    PAGE = page
    before = claim_total()

    # 1. Golden visit -> saved sheet lists the registers
    open_samples(page)
    page.get_by_test_id("sample-golden-te").click()
    expect(page.get_by_test_id("candidate-1")).to_be_visible(timeout=10000)
    page.get_by_test_id("candidate-1").click()
    expect(page.get_by_test_id("confirm-yes")).to_be_enabled(timeout=10000)
    page.get_by_test_id("confirm-yes").click()
    regs = page.get_by_test_id("registers-updated")
    expect(regs).to_be_visible(timeout=10000)
    page.wait_for_timeout(900)
    page.screenshot(path=f"{OUT}/claim-1-registers.png")
    items = regs.locator("li").all_inner_texts()
    log.append(f"registers ({len(items)}): " + " | ".join(items))
    assert len(items) >= 5, items
    expect(page.get_by_test_id("confirm-card")).to_be_hidden(timeout=20000)

    after = claim_total()
    log.append(f"claim {before} -> {after}")
    assert after > before

    # 2. Ask the claim from Today (same path as speaking it)
    page.get_by_test_id("ask-incentive").click()
    answer = page.get_by_test_id("ask-answer")
    expect(answer).to_be_visible(timeout=10000)
    expect(answer.get_by_test_id("claim-card")).to_be_visible()
    text = answer.inner_text().replace("\n", " / ")
    log.append("ask: " + text[:200])
    assert str(after) in text.replace(",", "")
    page.wait_for_timeout(900)
    page.screenshot(path=f"{OUT}/claim-2-ask.png", full_page=False)

    # 3. Me sheet shows the claim
    page.get_by_test_id("tab-me").click()
    sheet = page.get_by_test_id("profile-sheet")
    expect(sheet.get_by_test_id("claim-total")).to_be_visible(timeout=10000)
    log.append("me sheet: " + sheet.get_by_test_id("claim-total").inner_text())
    page.wait_for_timeout(900)
    page.screenshot(path=f"{OUT}/claim-3-me.png")

    # 4. ANM: claim per ASHA and register tabs
    dash = page.context.new_page()  # same register as the phone page
    dash.set_viewport_size({"width": 1440, "height": 1000})
    dash.on("pageerror", lambda e: errors.append(str(e)))
    pass_human_check(dash, BASE, "/anm")
    expect(dash.get_by_test_id("asha-claim").first).to_be_visible(timeout=10000)
    log.append("anm claim: " + dash.get_by_test_id("asha-claim").first.inner_text())
    tabs = dash.get_by_test_id("register-tabs")
    counts = {}
    for name in ("All visits", "ANC register", "Immunisation"):
        tabs.get_by_text(name, exact=True).click()
        dash.wait_for_timeout(200)
        counts[name] = dash.get_by_test_id("visit-row").count()
    log.append(f"register rows: {counts}")
    assert counts["All visits"] > counts["ANC register"] > counts["Immunisation"] > 0
    dash.screenshot(path=f"{OUT}/claim-4-anm.png", full_page=False)

    log.append(f"page errors: {errors or 'none'}")
    assert not errors
    browser.close()

print("\n".join(log))
print("PASS")
