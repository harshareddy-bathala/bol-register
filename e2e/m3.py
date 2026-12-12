"""End-to-end check of the M3 cases: new / unknown / missing person and the offline queue.

Run against a fresh app (docker compose down -v && docker compose up --build):
    uv run --with playwright python e2e/m3.py [screenshot_dir] [base_url]
"""
import json
import sys
import urllib.request

from playwright.sync_api import expect, sync_playwright

from human import launch, pass_human_check

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:8000"
log = []


PAGE = None  # the browser page: its cookies pick this browser's own register (DEMO_SANDBOX=on)


def people():
    return [b["name_latin"] for b in PAGE.request.get(f"{BASE}/api/beneficiaries").json()]


def text(loc):
    return loc.inner_text().replace("\n", " / ")[:300]


try:
    with sync_playwright() as p:
        browser = launch(p, headless=True)
        ctx = browser.new_context(viewport={"width": 360, "height": 780})
        page = ctx.new_page()
        PAGE = page
        page.add_init_script("localStorage.setItem('bol-register.onboarded', '1'); localStorage.setItem('bol-register.skipped', '1')")  # skip first-run onboarding
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        pass_human_check(page, BASE)
        expect(page.get_by_test_id("due-card").first).to_be_visible()
        card = page.get_by_test_id("confirm-card")
        yes = page.get_by_test_id("confirm-yes")

        def sample(sid):
            if not page.get_by_test_id(f"sample-{sid}").is_visible():
                page.get_by_text("ఉదాహరణ ప్రయత్నించండి").first.click()
            page.get_by_test_id(f"sample-{sid}").click()

        def type_in_card(words):
            if not card.get_by_test_id("type-input").is_visible():
                card.get_by_text("టైప్ చేయండి (పరీక్ష కోసం)").click()
            card.get_by_test_id("type-input").fill(words)
            card.get_by_test_id("type-input").press("Enter")
            page.wait_for_timeout(800)

        def type_on_today(words):
            if not page.get_by_test_id("type-input").first.is_visible():
                page.get_by_text("టైప్ చేయండి (పరీక్ష కోసం)").first.click()
            page.get_by_test_id("type-input").first.fill(words)
            page.get_by_test_id("type-input").first.press("Enter")

        def wait_closed():
            expect(card).to_be_hidden(timeout=10000)

        # 1. Unknown name -> "సుజాత కొత్త వాళ్ళా?" -> yes -> add relation -> yes -> visit card -> yes
        sample("unknown-te")
        expect(page.get_by_test_id("new-person")).to_be_visible(timeout=10000)
        log.append("1 unknown: " + text(page.get_by_test_id("new-person")))
        page.screenshot(path=f"{OUT}/m3-1-unknown.png")
        yes.click()
        expect(page.get_by_test_id("new-person")).to_contain_text("కొత్త పేరు నమోదు చేయాలా?")
        type_in_card("రాజు భార్య")
        log.append("1 relation added: " + text(card.get_by_test_id("person-row")))
        page.screenshot(path=f"{OUT}/m3-2-new-readback.png")
        yes.click()
        expect(page.get_by_test_id("new-person")).to_be_hidden(timeout=10000)
        expect(yes).to_be_enabled()
        log.append("1 visit card: " + text(card)[:200])
        assert "Sujata" in people(), people()
        yes.click()
        wait_closed()
        log.append("1 saved; Sujata in /api/beneficiaries: yes")

        # 2. Unknown name -> "No, another name" -> say a known name -> card for her
        page.wait_for_timeout(500)
        type_on_today("సుమలతకి ఆరు నెలలు, బీపీ నూట పది బై డెబ్బై")
        expect(page.get_by_test_id("not-new")).to_be_visible(timeout=10000)
        page.get_by_test_id("not-new").click()
        type_in_card("పద్మ")
        expect(card.get_by_test_id("person-row")).to_contain_text("పద్మ")
        expect(yes).to_be_enabled()
        log.append("2 renamed: " + text(card)[:160])
        card.get_by_text("రద్దు").click()
        wait_closed()

        # 3. Missing name -> asks for the name only -> fields kept
        type_on_today("ఆరు నెలలు, బీపీ నూట పది బై డెబ్బై")
        expect(card).to_be_visible(timeout=10000)
        page.wait_for_timeout(500)
        log.append("3 missing name: " + text(card)[:200])
        page.screenshot(path=f"{OUT}/m3-3-missing-name.png")
        type_in_card("కవిత")
        expect(card.get_by_test_id("person-row")).to_contain_text("కవిత")
        log.append("3 after name: " + text(card)[:200])
        card.get_by_text("రద్దు").click()
        wait_closed()

        # 4. "కొత్త పేరు, గీత, రాజు భార్య" -> read-back -> yes adds her (no visit)
        type_on_today("కొత్త పేరు, గీత, రాజు భార్య")
        expect(page.get_by_test_id("new-person")).to_be_visible(timeout=10000)
        log.append("4 new person: " + text(card)[:200])
        yes.click()
        expect(card).to_contain_text("కొత్త పేరు నమోదు అయింది", timeout=10000)
        assert "Gita" in people() or "Geeta" in people() or "Githa" in people(), people()
        wait_closed()
        log.append("4 added: " + ", ".join(people()[-3:]))

        # 5. Offline while parsing -> kept as "waiting" -> opens again when back online
        ctx.set_offline(True)
        sample("hindi")
        expect(page.get_by_test_id("pending-card")).to_be_visible(timeout=10000)
        log.append("5 offline msg: " + text(page.get_by_test_id("flow-message")))
        log.append("5 pending: " + text(page.get_by_test_id("pending-card")))
        page.screenshot(path=f"{OUT}/m3-5-offline.png")
        ctx.set_offline(False)
        expect(yes).to_be_visible(timeout=30000)
        expect(page.get_by_test_id("pending-card")).to_have_count(0)
        log.append("5 back online, card reopened: " + text(card)[:120])

        # 6. Offline while saving -> saved on the phone -> sent when back online
        expect(yes).to_be_enabled(timeout=10000)
        ctx.set_offline(True)
        yes.click()
        expect(page.get_by_test_id("pending-card")).to_have_attribute("data-kind", "save", timeout=10000)
        log.append("6 offline save: " + text(page.get_by_test_id("pending-card")))
        page.screenshot(path=f"{OUT}/m3-6-offline-save.png")
        ctx.set_offline(False)
        expect(page.get_by_test_id("pending-card")).to_have_count(0, timeout=30000)
        expect(page.get_by_test_id("visited-card").filter(has_text="Rekha")).to_be_visible(timeout=10000)
        log.append("6 sent after reconnect; Rekha in visited today")
        page.screenshot(path=f"{OUT}/m3-7-sent.png", full_page=True)

        log.append(f"page errors: {errors or 'none'}")
        browser.close()
finally:
    print("\n".join(log))
