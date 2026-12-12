"""End-to-end check of M4: spoken questions, risk end to end, ANM dashboard, print page, CSV, reset.

Follows acceptance tests 4, 6 and 8 in CLAUDE.md. Run against a fresh app:
    uv run --with playwright python e2e/m4.py [screenshot_dir] [base_url]
"""
import csv
import io
import sys

from playwright.sync_api import expect, sync_playwright

from human import launch, pass_human_check

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:8000"
log = []


def text(loc, n=300):
    return loc.inner_text().replace("\n", " / ")[:n]


try:
    with sync_playwright() as p:
        browser = launch(p, headless=True)
        page = browser.new_context(viewport={"width": 360, "height": 780}).new_page()
        page.add_init_script("localStorage.setItem('bol-register.onboarded', '1'); localStorage.setItem('bol-register.skipped', '1')")  # skip first-run onboarding
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        pass_human_check(page, BASE)
        expect(page.get_by_test_id("due-card").first).to_be_visible()

        # 1. "రేపు ఎవరి ఇంటికి వెళ్లాలి?" -> spoken list + cards (acceptance test 6)
        page.get_by_test_id("ask-tomorrow").click()
        answer = page.get_by_test_id("ask-answer")
        expect(answer).to_be_visible(timeout=10000)
        expect(answer).to_contain_text("రేపు 4 ఇళ్ళు")
        log.append(f"1 ask tomorrow: {text(answer, 120)} | cards={answer.get_by_test_id('due-card').count()}")
        page.screenshot(path=f"{OUT}/m4-1-ask-tomorrow.png")

        # 2. Typed "today" question -> high risk first
        page.get_by_text("టైప్ చేయండి (పరీక్ష కోసం)").first.click()
        page.get_by_test_id("type-input").first.fill("ఈరోజు ఎవరి ఇంటికి వెళ్లాలి?")
        page.get_by_test_id("type-input").first.press("Enter")
        expect(answer).to_contain_text("ఈరోజు 5 ఇళ్ళు", timeout=10000)
        first = answer.get_by_test_id("due-card").first
        assert first.get_attribute("data-high-risk") == "true"
        log.append("2 ask today: " + text(answer, 120) + " | first card high risk")

        # 3. Ask page: chat history + quick question
        page.goto(f"{BASE}/app/ask")
        expect(page.get_by_test_id("ask-history").locator("> li")).to_have_count(2)
        page.get_by_test_id("ask_today_q").click()
        expect(page.get_by_test_id("ask-history").locator("> li")).to_have_count(3, timeout=10000)
        log.append("3 ask page entries: 3")
        page.screenshot(path=f"{OUT}/m4-2-ask-page.png", full_page=True)

        # 4. Golden visit -> Ramesh's Lakshmi -> "కాదు, BP నూట నలభై" -> yes (acceptance test 4)
        page.goto(f"{BASE}/app")
        page.get_by_text("ఉదాహరణ ప్రయత్నించండి").first.click()
        page.get_by_test_id("sample-golden-te").click()
        page.get_by_test_id("candidate-1").click()
        card = page.get_by_test_id("confirm-card")
        expect(page.get_by_test_id("confirm-yes")).to_be_enabled(timeout=10000)
        card.get_by_text("టైప్ చేయండి (పరీక్ష కోసం)").click()
        card.get_by_test_id("type-input").fill("కాదు, BP నూట నలభై")
        card.get_by_test_id("type-input").press("Enter")
        expect(card).to_contain_text("140/90", timeout=10000)
        assert card.get_attribute("data-high-risk") == "true"
        log.append("4 corrected card: " + text(card, 200))
        page.get_by_test_id("confirm-yes").click()
        expect(card).to_be_hidden(timeout=30000)  # keyed: Bulbul reads "saved + tell the ANM" first

        # 5. ANM dashboard shows it: high-risk list + red row on top
        dash = page.context.new_page()  # same browser: the same register when DEMO_SANDBOX is on
        dash.set_viewport_size({"width": 1280, "height": 900})
        dash.on("pageerror", lambda e: errors.append(str(e)))
        pass_human_check(dash, BASE, "/anm")
        hr = dash.get_by_test_id("high-risk-row")
        expect(hr).to_have_count(2, timeout=10000)
        log.append("5 high-risk list: " + " || ".join(t.replace("\n", " / ") for t in hr.all_inner_texts()))
        row = dash.get_by_test_id("visit-row").first
        assert row.get_attribute("data-high-risk") == "true"
        log.append("5 first visit row: " + text(row, 200))
        expect(row).to_contain_text("140/90")
        dash.screenshot(path=f"{OUT}/m4-3-anm.png", full_page=True)

        # 6. Filters
        dash.get_by_test_id("filter-high-risk").check()
        dash.wait_for_timeout(500)
        flags = [r.get_attribute("data-high-risk") for r in dash.get_by_test_id("visit-row").all()]
        assert flags and all(f == "true" for f in flags), flags
        log.append(f"6 high-risk filter rows: {len(flags)}")
        dash.get_by_test_id("filter-high-risk").uncheck()
        today_iso = dash.evaluate("new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Kolkata'})")
        dash.get_by_test_id("filter-from").fill(today_iso)
        dash.get_by_test_id("filter-to").fill(today_iso)
        expect(dash.get_by_test_id("visit-row")).to_have_count(1, timeout=10000)
        log.append("6 date filter (today): 1 row")
        dash.get_by_text("Clear").click()

        # 7. CSV download
        with dash.expect_download() as dl:
            dash.get_by_test_id("csv-export").click()
        path = dl.value.path()
        rows = list(csv.reader(io.StringIO(open(path, encoding="utf-8-sig").read())))
        log.append(f"7 csv: {dl.value.suggested_filename}, {len(rows) - 1} rows, first: {rows[1][:10]}")
        assert rows[1][2] == "Lakshmi" and rows[1][8] == "140/90"

        # 8. Register print page
        dash.get_by_test_id("high-risk-row").first.get_by_role("link").click()
        reg = dash.get_by_test_id("register-page")
        expect(reg).to_contain_text("Sample data — prototype, not an official form")
        expect(dash.get_by_test_id("register-visits").locator("tbody tr")).to_have_count(3)  # 2 seed + today
        dash.screenshot(path=f"{OUT}/m4-4-register.png", full_page=True)
        dash.emulate_media(media="print")
        dash.pdf(path=f"{OUT}/m4-register.pdf", landscape=True, format="A4")
        assert not dash.get_by_test_id("print").is_visible()  # buttons hidden in print
        dash.emulate_media(media="screen")
        log.append("8 register page ok; PDF written; print button hidden in print media")

        # 9. Demo reset
        dash.goto(f"{BASE}/anm")
        dash.on("dialog", lambda d: d.accept())
        dash.get_by_test_id("demo-reset").click()
        expect(dash.get_by_test_id("high-risk-row")).to_have_count(1, timeout=10000)
        expect(dash.get_by_test_id("visit-row")).to_have_count(20)
        log.append("9 demo reset: 1 high-risk, 20 visits")

        log.append(f"page errors: {errors or 'none'}")
        browser.close()
finally:
    print("\n".join(log))
