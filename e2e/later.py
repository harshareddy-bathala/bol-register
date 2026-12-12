"""S5 (12 Dec): an amber (not confirmed) visit can be heard again and confirmed later;
a due house can be moved ("not at home" -> tomorrow) and leaves today's list.

    uv run --with playwright --with altcha python e2e/later.py <outdir> [base]
"""
import json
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


INIT = """try { localStorage.setItem('bol-register.onboarded','1'); localStorage.setItem('bol-register.skipped','1');
 localStorage.setItem('bol-register.coached','1') } catch (e) {}"""

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    ctx = browser.new_context(viewport={"width": 360, "height": 780})
    ctx.add_init_script(INIT)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    pass_human_check(page, BASE)
    adopt_ws(page, BASE)
    api_write(BASE, "/api/demo/reset")
    page.goto(BASE + "/app")
    page.wait_for_timeout(1500)
    page.keyboard.press("Escape")

    # 1. An amber visit (saved without "yes") shows Hear it + Yes, save it; confirming turns it done.
    first = page.get_by_test_id("due-card").first
    expect(first).to_be_visible(timeout=10000)
    items = page.evaluate("fetch('/api/today?lang=en').then(r => r.json())")["items"]
    person = items[-1]["beneficiary_id"]
    api_write(BASE, "/api/visits", body={"beneficiary_id": person, "language": "en", "transcript": "t", "confirmed": False,
                                         "fields": {"bp": {"value": {"sys": 118, "dia": 76}, "source_text": "x", "confidence": 0.9}}})
    page.reload()
    confirm = page.get_by_test_id("visited-confirm")
    expect(confirm).to_be_visible(timeout=10000)
    ok("amber has actions", page.get_by_test_id("visited-hear").is_visible(), "Hear it + Yes, save it")
    confirm.click()
    page.wait_for_timeout(1500)
    data = page.evaluate("fetch('/api/today?lang=en').then(r => r.json())")
    v = next(x for x in data["visited"] if x["beneficiary_id"] == person)
    ok("confirmed later", v["confirmed"] and page.get_by_test_id("visited-confirm").count() == 0, f"confirmed={v['confirmed']}")
    ok("due closed", all(i["beneficiary_id"] != person for i in data["items"]), "the house left today's list")

    # 2. Not today -> not at home: the house moves to tomorrow.
    before = len(data["items"])
    card = page.get_by_test_id("due-card").first
    page.locator("li", has=card).get_by_test_id("due-not-today").first.click()
    page.get_by_test_id("due-tomorrow").first.click()
    page.wait_for_timeout(1500)
    after = page.evaluate("fetch('/api/today?lang=en').then(r => r.json())")["items"]
    ok("moved to tomorrow", len(after) == before - 1 and page.get_by_test_id("due-card").count() == before - 1, f"{before} -> {len(after)}")
    page.screenshot(path=f"{OUT}/later.png", full_page=True)
    ok("no page errors", not errors, "; ".join(errors[:3]))
    browser.close()

print("ALL PASS" if not fails else f"FAILED: {fails}")
sys.exit(1 if fails else 0)
