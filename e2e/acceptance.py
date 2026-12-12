"""Final acceptance test (CLAUDE.md section 17), steps 1-8 in order, no keys, Chrome.

Run against a fresh clone:
    git clone <repo> && cd <repo> && docker compose up --build
    uv run --with playwright --with altcha --with tzdata python e2e/acceptance.py /tmp/shots http://localhost:8000
(tzdata: Windows has no system time-zone database)
"""
import csv
import io
import json
import sys
import urllib.request
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from playwright.sync_api import expect, sync_playwright

from human import adopt_ws, api_write, pass_human_check, ws_cookie

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:8000"
results = []


def get(path):
    req = urllib.request.Request(BASE + path, headers={"Cookie": ws_cookie(BASE)} if ws_cookie(BASE) else {})
    with urllib.request.urlopen(req) as r:
        return json.load(r)


def ok(step, passed, detail):
    results.append(f"{'PASS' if passed else 'FAIL'}  {step}: {detail}")
    assert passed, f"{step}: {detail}"


def next_20th(today):
    d = today.replace(day=20)
    if d <= today:
        d = (d.replace(day=1) + timedelta(days=32)).replace(day=20)
    return d


try:
    with sync_playwright() as p:
        try:
            browser = p.chromium.launch(channel="chrome", headless=True)
        except Exception:  # no Chrome installed (e.g. a fresh Windows box): Playwright's Chromium
            browser = p.chromium.launch(headless=True)
        page = browser.new_context(viewport={"width": 360, "height": 780}).new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        today = datetime.now(ZoneInfo("Asia/Kolkata")).date()  # the app's "today" is IST
        get("/api/health")

        def sample(sid):
            if not page.get_by_test_id(f"sample-{sid}").is_visible():
                page.get_by_text("ఉదాహరణ ప్రయత్నించండి").first.click()
            page.get_by_test_id(f"sample-{sid}").click()

        # 0. First run shows onboarding; skip to the seeded ASHA.
        pass_human_check(page, BASE)
        adopt_ws(page, BASE)  # live demo: this browser's own sample data (no-op without a sandbox)
        api_write(BASE, "/api/demo/reset")
        page.reload()
        # Onboarding starts in English; picking తెలుగు switches the screen, then skip
        # keeps the sample ASHA (te, hi, en) with the Telugu screens.
        page.get_by_test_id("ob-start").click()
        page.get_by_test_id("lang-te").click()
        page.get_by_test_id("ob-skip").click()

        # 1. Today shows seeded due visits with high risk on top.
        cards = page.get_by_test_id("due-card")
        expect(cards.first).to_be_visible()
        ok("1 Today", cards.count() >= 4 and cards.first.get_attribute("data-high-risk") == "true",
           f"{cards.count()} due, first is high risk: {cards.first.inner_text().splitlines()[0]}")
        page.screenshot(path=f"{OUT}/acc-1-today.png")

        # 2. Golden Telugu sample -> two Lakshmis, month 8, BP 130/90, IFA given, next 20th, Telugu read-back.
        sample("golden-te")
        card = page.get_by_test_id("confirm-card")
        expect(page.get_by_test_id("candidate-1")).to_be_visible(timeout=10000)
        cands = page.locator("[data-testid^=candidate-]").all_inner_texts()
        page.get_by_test_id("candidate-1").click()
        expect(page.get_by_test_id("confirm-yes")).to_be_enabled(timeout=10000)
        page.wait_for_timeout(500)
        body = card.inner_text()
        n20 = next_20th(today)
        checks = ["8 నెలలు" in body, "130/90" in body, "ఐరన్ మాత్రలు — ఇచ్చారు" in body, "సరేనా?" in body,
                  str(n20.day) in body, len(cands) == 2]
        ok("2 Golden", all(checks), f"candidates={[c.splitlines()[0] for c in cands]} next={n20} card ok={checks}")
        page.screenshot(path=f"{OUT}/acc-2-golden.png")

        # 3. Yes saves; the person timeline shows it.
        page.get_by_test_id("confirm-yes").click()
        expect(card).to_be_hidden(timeout=15000)
        page.get_by_test_id("visited-card").first.click()
        first = page.get_by_test_id("timeline").locator("li").first
        expect(first).to_contain_text("130/90")
        ok("3 Saved", True, "timeline[0]: " + first.inner_text().replace("\n", " / ")[:120])
        page.go_back()

        # 4. "కాదు, BP నూట నలభై" changes only BP to 140/90; red; visible on /anm.
        page.wait_for_timeout(500)
        sample("golden-te")
        page.get_by_test_id("candidate-1").click()
        expect(page.get_by_test_id("confirm-yes")).to_be_enabled(timeout=10000)
        card.get_by_text("టైప్ చేయండి (పరీక్ష కోసం)").click()
        card.get_by_test_id("type-input").fill("కాదు, BP నూట నలభై")
        card.get_by_test_id("type-input").press("Enter")
        expect(card).to_contain_text("140/90", timeout=10000)
        same = "8 నెలలు" in card.inner_text() and "ఐరన్" in card.inner_text()
        red = card.get_attribute("data-high-risk") == "true"
        page.get_by_test_id("confirm-yes").click()
        expect(card).to_be_hidden(timeout=15000)
        anm = get("/api/anm/visits?high_risk=true")[0]
        ok("4 Correction", same and red and (anm["bp_sys"], anm["bp_dia"]) == (140, 90),
           f"other fields kept={same}, red={red}, /anm top high-risk visit BP {anm['bp_sys']}/{anm['bp_dia']}")

        # 5. Garbled sample -> "please say it again", nothing saved.
        before = len(get("/api/anm/visits"))
        page.wait_for_timeout(500)
        sample("garbled")
        msg = page.get_by_test_id("flow-message")
        expect(msg).to_be_visible(timeout=10000)
        ok("5 Garbled", "మళ్ళీ చెప్పండి" in msg.inner_text() and len(get("/api/anm/visits")) == before,
           msg.inner_text().splitlines()[0] + f" | visits {before} -> {len(get('/api/anm/visits'))}")
        msg.get_by_role("button").last.click()

        # 6. "రేపు ఎవరి ఇంటికి వెళ్లాలి?" lists tomorrow's visits, high risk first.
        page.get_by_text("టైప్ చేయండి (పరీక్ష కోసం)").first.click()
        page.get_by_test_id("type-input").first.fill("రేపు ఎవరి ఇంటికి వెళ్లాలి?")
        page.get_by_test_id("type-input").first.press("Enter")
        answer = page.get_by_test_id("ask-answer")
        expect(answer).to_be_visible(timeout=10000)
        items = answer.get_by_test_id("due-card")
        flags = [c.get_attribute("data-high-risk") for c in items.all()]
        ok("6 Tomorrow", items.count() >= 1 and flags == sorted(flags, key=lambda f: f != "true"),
           answer.inner_text().splitlines()[0])
        page.screenshot(path=f"{OUT}/acc-6-tomorrow.png")
        answer.get_by_role("button").first.click()

        # 7. The same visit in Hindi works.
        page.get_by_test_id("type-input").first.fill("लक्ष्मी को आठ महीने, बीपी एक सौ तीस बाय नब्बे, आयरन की गोली दी, अगली जांच बीस तारीख")
        page.get_by_test_id("type-input").first.press("Enter")
        expect(page.get_by_test_id("candidate-1")).to_be_visible(timeout=10000)
        page.get_by_test_id("candidate-2").click()
        expect(page.get_by_test_id("confirm-yes")).to_be_enabled(timeout=10000)
        hi = card.inner_text()
        ok("7 Hindi", all(x in hi for x in ("130/90", "8 महीने", "आयरन", "ठीक है?")), hi.replace("\n", " / ")[:160])
        page.get_by_test_id("confirm-yes").click()
        expect(card).to_be_hidden(timeout=15000)

        # 8. /anm shows the visit, the print page renders, CSV downloads.
        dash = page.context.new_page()  # same browser, so the same sample data
        dash.set_viewport_size({"width": 1280, "height": 900})
        pass_human_check(dash, BASE, "/anm")
        rows = dash.get_by_test_id("visit-row")
        expect(rows.first).to_contain_text("Lakshmi", timeout=10000)
        n_rows = rows.count()
        with dash.expect_download() as dl:
            dash.get_by_test_id("csv-export").click()
        data = list(csv.reader(io.StringIO(open(dl.value.path(), encoding="utf-8-sig").read())))
        dash.get_by_test_id("high-risk-row").first.get_by_role("link").click()
        expect(dash.get_by_test_id("register-page")).to_contain_text("not an official form")
        dash.screenshot(path=f"{OUT}/acc-8-register.png", full_page=True)
        ok("8 ANM", data[0][0] == "visit_date" and len(data) > 21,
           f"{n_rows} rows on /anm, CSV {len(data) - 1} rows, register page renders")

        ok("No page errors", not errors, str(errors or "none"))
        browser.close()
finally:
    print("\n".join(results))
