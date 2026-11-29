"""Installable, opens offline: manifest + service worker, then a reload with no
network still shows Today's due list (the phone's copy) and a sample said offline
waits and opens by itself when the network is back.

    uv run --with playwright --with altcha python e2e/offline.py [shots] [base_url]
"""
import json
import sys
import urllib.request

from playwright.sync_api import expect, sync_playwright

from human import pass_human_check

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:8000"
log = []

with urllib.request.urlopen(BASE + "/manifest.json") as r:
    m = json.load(r)
    log.append(f"manifest: {m['name']}, start {m['start_url']}, {len(m['icons'])} icons, {r.headers['content-type']}")
    assert m["start_url"] == "/app" and any(i["sizes"] == "512x512" for i in m["icons"])

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)
    ctx = browser.new_context(viewport={"width": 390, "height": 844})
    page = ctx.new_page()
    page.add_init_script("localStorage.setItem('bol-register.onboarded', '1'); localStorage.setItem('bol-register.skipped', '1')")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    pass_human_check(page, BASE)
    expect(page.get_by_test_id("due-card").first).to_be_visible()
    online_cards = page.get_by_test_id("due-card").count()
    page.wait_for_function("navigator.serviceWorker && navigator.serviceWorker.ready.then(() => true)", timeout=15000)
    page.reload()  # now controlled by the service worker; assets go into its cache
    expect(page.get_by_test_id("due-card").first).to_be_visible()
    page.wait_for_timeout(1000)
    log.append("service worker controlling: " + str(page.evaluate("!!navigator.serviceWorker.controller")))

    ctx.set_offline(True)
    page.reload()
    expect(page.get_by_test_id("due-card").first).to_be_visible(timeout=10000)
    offline_cards = page.get_by_test_id("due-card").count()
    log.append(f"offline reload: {offline_cards} due cards (online {online_cards})")
    assert offline_cards == online_cards
    page.wait_for_timeout(600)
    page.screenshot(path=f"{OUT}/offline-1-today.png")

    page.get_by_text("Try a sample").or_(page.get_by_text("ఉదాహరణ ప్రయత్నించండి")).first.click()
    page.get_by_test_id("sample-hindi").click()
    expect(page.get_by_test_id("pending-card")).to_be_visible(timeout=10000)
    log.append("offline sample -> waiting card: " + page.get_by_test_id("pending-card").inner_text().replace("\n", " / "))
    page.screenshot(path=f"{OUT}/offline-2-waiting.png")

    ctx.set_offline(False)
    expect(page.get_by_test_id("confirm-yes")).to_be_visible(timeout=40000)
    log.append("back online -> card reopened by itself")
    page.get_by_test_id("confirm-yes").click()
    page.wait_for_timeout(2500)

    # Screens never opened before still load offline: the worker precached every chunk.
    ctx.set_offline(True)
    page.get_by_test_id("tab-people").click()
    expect(page.get_by_test_id("people-search")).to_be_visible(timeout=10000)
    assert page.get_by_test_id("screen-offline").count() == 0
    log.append("offline People (never opened): screen loads from the precache")
    # A chunk that is not cached shows the calm fallback, not a blank page.
    page.evaluate("""async () => {
        for (const name of await caches.keys()) {
            const c = await caches.open(name)
            for (const r of await c.keys()) if (/\\/assets\\/Ask-/.test(r.url)) await c.delete(r)
        }
    }""")
    # Chrome's own HTTP cache can still hold the file offline, so block it outright too.
    page.route("**/assets/Ask-*", lambda route: route.abort())
    page.get_by_test_id("tab-ask").click()
    expect(page.get_by_test_id("screen-offline")).to_be_visible(timeout=10000)
    log.append("offline Ask (chunk removed): " + page.get_by_test_id("screen-offline").inner_text().replace("\n", " / "))
    page.screenshot(path=f"{OUT}/offline-3-fallback.png")
    page.get_by_test_id("tab-today").click()
    expect(page.get_by_test_id("screen-offline")).to_have_count(0)
    log.append("Today from the fallback: opens")
    errors = [e for e in errors if "dynamically imported module" not in e and "Failed to fetch" not in e]
    ctx.set_offline(False)
    log.append(f"page errors: {errors or 'none'}")
    assert not errors
    browser.close()

print("\n".join(log))
print("PASS")
