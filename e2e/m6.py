"""End-to-end check of M6: onboarding, the Tamil UI, and an accessibility scan.

    uv run --with playwright python e2e/m6.py <screenshot_dir> <base_url> [path/to/axe.min.js]

With axe.min.js (npm pack axe-core), every screen is scanned for WCAG 2 A/AA issues.
Leaves the profile as seeded (te, hi, en) at the end.
"""
import json
import sys
import urllib.request

from playwright.sync_api import expect, sync_playwright

from human import api_write, pass_human_check

OUT, BASE = sys.argv[1], sys.argv[2]
AXE = open(sys.argv[3]).read() if len(sys.argv) > 3 else None
log, a11y = [], {}


def text(loc, n=300):
    return loc.inner_text().replace("\n", " / ")[:n]


def scan(page, name):
    if not AXE:
        return
    # Let entrance animations (opacity) finish before checking contrast; the orb's
    # breathing is infinite, so only finite running animations count.
    page.wait_for_timeout(150)
    for _ in range(40):
        busy = page.evaluate("""() => document.getAnimations().filter(a => a.playState === 'running'
          && a.effect && a.effect.getComputedTiming().endTime !== Infinity).length""")
        if not busy:
            break
        page.wait_for_timeout(100)
    page.add_script_tag(content=AXE)
    res = page.evaluate("""async () => {
      const r = await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa']}})
      return r.violations.map(v => ({id: v.id, impact: v.impact, n: v.nodes.length,
        targets: v.nodes.slice(0, 3).map(x => x.target.join(' '))}))
    }""")
    a11y[name] = res


def put_profile(body):
    api_write(BASE, "/api/profile", "PUT", body)


try:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": 360, "height": 780})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))

        # 1. First run -> onboarding
        page.goto(BASE)
        scan(page, "landing")
        page.get_by_test_id("nav-app").click()
        expect(page.get_by_test_id("human-check")).to_be_visible()
        page.wait_for_timeout(700)
        scan(page, "human-check")
        page.get_by_test_id("human-check-button").click()
        expect(page).to_have_url(f"{BASE}/app/welcome", timeout=30000)
        scan(page, "onboarding-welcome")
        page.get_by_test_id("ob-start").click()
        scan(page, "onboarding-1")
        # A first run starts in English with nothing ticked; the screen switches
        # to her first pick. Pick Tamil first, Telugu second.
        expect(page.locator("[aria-pressed=true]")).to_have_count(0)
        expect(page.get_by_role("heading", level=2)).to_contain_text("languages")
        page.get_by_test_id("lang-ta").click()
        page.get_by_test_id("lang-te").click()
        expect(page.get_by_role("heading", level=2)).to_have_text("நீங்கள் எந்த மொழிகள் பேசுவீர்கள்?")
        log.append("1 picked: " + " | ".join(t.replace("\n", " ") for t in page.locator("[aria-pressed=true]").all_inner_texts()))
        page.screenshot(path=f"{OUT}/m6-1-languages.png")
        page.get_by_test_id("ob-next").click()
        expect(page.get_by_test_id("ob-mic")).to_be_visible()
        scan(page, "onboarding-mic")
        page.get_by_test_id("ob-mic-next").click()
        page.get_by_test_id("ob-name").fill("Meena")
        page.get_by_test_id("ob-village").fill("Hosur")
        scan(page, "onboarding-2")
        page.get_by_test_id("ob-save").click()
        expect(page.get_by_test_id("ob-practice")).to_be_visible(timeout=10000)
        log.append("3 practice: " + text(page.locator("main"), 200))
        page.screenshot(path=f"{OUT}/m6-2-practice.png")

        # 2. Practice run -> Tamil golden sentence on the Tamil UI
        page.get_by_test_id("ob-practice").click()
        card = page.get_by_test_id("confirm-card")
        expect(card).to_be_visible(timeout=10000)
        expect(card).to_contain_text("மாதம்")
        log.append("4 practice card (ta UI): " + text(card, 250))
        page.screenshot(path=f"{OUT}/m6-3-practice-card.png")
        scan(page, "confirm-card")
        page.get_by_test_id("candidate-1").click()
        expect(page.get_by_test_id("confirm-yes")).to_be_enabled(timeout=10000)
        page.get_by_test_id("confirm-yes").click()
        expect(card).to_be_hidden(timeout=15000)
        expect(page.get_by_role("heading", level=1)).to_have_text("இன்றைய வீடுகள்")
        log.append("5 Today in Tamil: " + text(page.locator("main"), 160))
        page.screenshot(path=f"{OUT}/m6-4-today-ta.png")
        # First run after onboarding: three coach marks over Today, shown once.
        coach = page.get_by_test_id("coach")
        expect(coach).to_be_visible(timeout=5000)
        scan(page, "coach")
        page.screenshot(path=f"{OUT}/m6-5-coach.png")
        for _ in range(3):
            if coach.is_visible():
                page.get_by_test_id("coach-next").click()
        expect(coach).to_be_hidden()
        log.append("5b coach marks shown and dismissed")
        scan(page, "today")

        # 3. Reload: onboarding does not come back
        page.reload()
        expect(page).to_have_url(f"{BASE}/app")
        log.append("6 reload stays on Today")

        # 4. Other screens for the a11y scan
        for path, name in (("/app/ask", "ask"), ("/app/people", "people"), ("/app/person/1", "person"), ("/anm", "anm"), ("/anm/register/1", "register")):
            page.goto(BASE + path)
            page.wait_for_timeout(800)
            scan(page, name)

        # 5. A fresh browser can skip onboarding
        other = browser.new_page(viewport={"width": 360, "height": 780})
        pass_human_check(other, BASE, "/app/welcome")
        other.get_by_test_id("ob-skip").click()
        expect(other.get_by_test_id("due-card").first).to_be_visible()
        log.append("7 skip -> Today")

        log.append(f"page errors: {errors or 'none'}")
        browser.close()
finally:
    put_profile({"name": "Saraswathi", "languages": ["te", "hi", "en"], "village": "Rapthadu"})
    print("\n".join(log))
    for name, vs in a11y.items():
        print(f"a11y {name}: " + ("ok" if not vs else "; ".join(f"{v['id']}({v['impact']}) x{v['n']} {v['targets']}" for v in vs)))
