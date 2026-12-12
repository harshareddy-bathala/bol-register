"""The stage story, end to end (12 Dec). Phone + laptop on one sample register (DEMO_SANDBOX=on): the ANM page makes a
one-time QR code, the phone opens it, a high-risk visit saved on the phone shows
up on the ANM page by itself (5 s refresh) with a "New high-risk visit" notice;
the ANM taps "Bring her to PHC" and the phone shows the reply in Telugu by itself
(8 s refresh), "OK" marks it heard, and the ANM sees "ASHA heard it".

    DEMO_SANDBOX=on docker compose up --build
    uv run --with playwright --with altcha python e2e/pair.py /tmp/shots http://localhost:8000
"""
import re
import sys

from playwright.sync_api import expect, sync_playwright

from human import api_write, pass_human_check

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:8000"

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    laptop = browser.new_context(viewport={"width": 1280, "height": 860}).new_page()
    phone = browser.new_context(viewport={"width": 360, "height": 780}).new_page()
    errors = []
    for pg in (laptop, phone):
        pg.on("pageerror", lambda e: errors.append(str(e)))

    pass_human_check(laptop, BASE, "/anm")
    laptop.get_by_test_id("pair-open").first.click()
    expect(laptop.get_by_test_id("pair-qr")).to_be_visible(timeout=8000)
    url = laptop.get_by_test_id("pair-url").inner_text().strip()
    code = url.rsplit("/", 1)[-1]
    assert "/app/join/" in url and len(code) >= 20, url
    laptop.screenshot(path=f"{OUT}/pair-1-qr.png")
    laptop.keyboard.press("Escape")
    before = laptop.get_by_test_id("high-risk-row").count() if laptop.get_by_test_id("high-risk-row").count() else 0

    # The phone opens what the QR code holds, then passes its own human check.
    pass_human_check(phone, BASE, f"/app/join/{code}")
    # Nothing changes until the phone says yes.
    expect(phone.get_by_test_id("join-yes")).to_be_visible(timeout=8000)
    phone.screenshot(path=f"{OUT}/pair-phone-join.png")
    phone.get_by_test_id("join-yes").click()
    # A new phone (never set up) goes on to onboarding after the full reload.
    expect(phone).to_have_url(re.compile(r"/app/welcome$"), timeout=10000)
    if "/welcome" in phone.url:
        phone.get_by_test_id("ob-start").click()
        phone.get_by_test_id("lang-te").click()
        phone.get_by_test_id("ob-skip").click()
    try:  # Skip lands on Today with the samples already open
        expect(phone.get_by_test_id("sample-golden-te")).to_be_visible(timeout=6000)
    except AssertionError:
        phone.get_by_text("ఉదాహరణ ప్రయత్నించండి").first.click()
    phone.get_by_test_id("sample-golden-te").click()
    phone.get_by_test_id("candidate-1").click()
    expect(phone.get_by_test_id("confirm-yes")).to_be_enabled(timeout=10000)
    phone.get_by_test_id("confirm-yes").click()
    expect(phone.get_by_test_id("confirm-card")).to_be_hidden(timeout=20000)

    # The laptop was never touched: the 5 s refresh brings the new visit in.
    notice = laptop.get_by_text(re.compile("New high-risk visit"))
    expect(notice).to_be_visible(timeout=15000)
    laptop.screenshot(path=f"{OUT}/pair-2-anm.png")

    # The ANM replies with one tap; the phone shows it by itself, in Telugu.
    box = laptop.get_by_test_id("referral-open").first
    expect(box).to_be_visible(timeout=10000)
    box.get_by_test_id("referral-note").fill("Thursday 10 am")
    box.get_by_test_id("referral-come_to_phc").click()
    expect(laptop.get_by_test_id("referral-answered").first).to_be_visible(timeout=10000)
    reply = phone.get_by_test_id("reply-card")
    expect(reply).to_be_visible(timeout=20000)
    text = reply.get_by_test_id("reply-text").inner_text()
    assert "PHC" in text and "Thursday" in text, text
    phone.screenshot(path=f"{OUT}/pair-3-reply.png")
    reply.get_by_test_id("reply-ok").click()
    expect(reply).to_be_hidden(timeout=5000)
    expect(laptop.get_by_text("ASHA heard it").first).to_be_visible(timeout=15000)
    laptop.screenshot(path=f"{OUT}/pair-4-heard.png")
    # A used code does not work twice.
    # A used code does not work twice, and the phone says so (even after first-run onboarding).
    third = browser.new_context(viewport={"width": 390, "height": 844}).new_page()
    pass_human_check(third, BASE, "/app")
    third.goto(f"{BASE}/app/join/{code}")
    third.get_by_test_id("ob-start").click()
    third.get_by_test_id("ob-skip").click()
    expect(third.get_by_test_id("pair-expired")).to_be_visible(timeout=10000)
    assert not errors, errors
    print("PASS  pair: QR code, phone joined, high-risk visit appeared on the ANM page by itself")
    print(f"PASS  referral: ANM replied, the phone showed it ({text[:60]}), heard")
    browser.close()
