"""End-to-end check of the voice flow using the samples (no microphone needed).

Run against a fresh app (docker compose down -v && docker compose up --build):
    pip install playwright   # uses your installed Google Chrome, no browser download
    python e2e/flow.py [screenshot_dir] [base_url]
"""
import sys
from playwright.sync_api import sync_playwright, expect
from human import pass_human_check

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:8000"
log = []

try:
  with sync_playwright() as p:
      browser = p.chromium.launch(channel="chrome", headless=True, args=["--use-fake-ui-for-media-stream"])
      page = browser.new_page(viewport={"width": 360, "height": 780})
      page.add_init_script("localStorage.setItem('bol-register.onboarded', '1'); localStorage.setItem('bol-register.skipped', '1')")  # skip first-run onboarding
      errors = []
      page.on("pageerror", lambda e: errors.append(str(e)))
      pass_human_check(page, BASE)  # landing -> human check -> /app
      expect(page.get_by_test_id("due-card").first).to_be_visible()
      log.append(f"due cards: {page.get_by_test_id('due-card').count()}, first high-risk: {page.get_by_test_id('due-card').first.get_attribute('data-high-risk')}")
      log.append(f"chip: {page.get_by_test_id('status-chip').inner_text()}")

      # 1. Golden Telugu sample -> choose between the two Lakshmis
      page.get_by_text("Try a sample").or_(page.get_by_text("ఉదాహరణ ప్రయత్నించండి")).first.click()
      page.get_by_test_id("sample-golden-te").click()
      card = page.get_by_test_id("confirm-card")
      expect(card).to_be_visible(timeout=10000)
      expect(page.get_by_test_id("candidate-1")).to_be_visible(timeout=10000)
      page.screenshot(path=f"{OUT}/1-choose.png")
      log.append("candidates: " + " | ".join(page.locator("[data-testid^=candidate-]").all_inner_texts()))
      page.get_by_test_id("candidate-1").click()  # Lakshmi, wife of Ramesh
      expect(page.get_by_test_id("confirm-yes")).to_be_enabled(timeout=10000)
      page.wait_for_timeout(500)
      page.screenshot(path=f"{OUT}/2-confirm.png")
      log.append("card text: " + card.inner_text().replace("\n", " / ")[:400])
      log.append(f"card high-risk: {card.get_attribute('data-high-risk')}")

      # 2. Yes -> saved -> Today updates
      page.get_by_test_id("confirm-yes").click()
      expect(page.get_by_test_id("visited-card").first).to_be_visible(timeout=10000)
      page.wait_for_timeout(300)
      page.screenshot(path=f"{OUT}/3-saved.png")
      log.append("visited: " + page.get_by_test_id("visited-card").first.inner_text().replace("\n", " / "))

      # 3. Person timeline shows the visit
      page.get_by_test_id("visited-card").first.click()
      expect(page.get_by_test_id("timeline")).to_be_visible()
      first = page.get_by_test_id("timeline").locator("li").first.inner_text().replace("\n", " / ")
      log.append("timeline[0]: " + first[:300])
      page.screenshot(path=f"{OUT}/4-person.png", full_page=True)
      page.go_back()

      # 4. Garbled sample -> say it again, nothing saved
      page.wait_for_timeout(3500)  # let the saved state clear
      page.get_by_text("Try a sample").or_(page.get_by_text("ఉదాహరణ ప్రయత్నించండి")).first.click()
      page.get_by_test_id("sample-garbled").click()
      msg = page.get_by_test_id("flow-message")
      expect(msg).to_be_visible(timeout=10000)
      log.append("garbled -> " + msg.inner_text().replace("\n", " "))
      page.screenshot(path=f"{OUT}/5-garbled.png")
      # Second no_fields in a row -> offer her second language (the samples sheet closes after a pick)
      page.get_by_text("Try a sample").or_(page.get_by_text("ఉదాహరణ ప్రయత్నించండి")).first.click()
      page.get_by_test_id("sample-garbled").click()
      page.wait_for_timeout(800)
      log.append("garbled x2 -> " + msg.inner_text().replace("\n", " "))
      page.screenshot(path=f"{OUT}/5b-garbled-twice.png")

      # 5. Hindi sample -> confirm card -> Yes
      page.get_by_text("Try a sample").or_(page.get_by_text("ఉదాహరణ ప్రయత్నించండి")).first.click()
      page.get_by_test_id("sample-hindi").click()
      expect(page.get_by_test_id("confirm-yes")).to_be_enabled(timeout=10000)
      log.append("hindi card: " + card.inner_text().replace("\n", " / ")[:300])
      page.get_by_test_id("confirm-yes").click()
      page.wait_for_timeout(1500)

      # 6. Typed correction flow: English sample, then type a correction
      page.wait_for_timeout(3500)
      page.get_by_text("Try a sample").or_(page.get_by_text("ఉదాహరణ ప్రయత్నించండి")).first.click()
      page.get_by_test_id("sample-english").click()
      expect(page.get_by_test_id("confirm-yes")).to_be_enabled(timeout=10000)
      card.get_by_text("Type instead (testing)").or_(card.get_by_text("టైప్ చేయండి (పరీక్ష కోసం)")).first.click()
      page.get_by_test_id("type-input").fill("no, BP 150 over 100")
      page.get_by_test_id("type-input").press("Enter")
      page.wait_for_timeout(1500)
      log.append("after correction: " + card.inner_text().replace("\n", " / ")[:300] + f" | high-risk={card.get_attribute('data-high-risk')}")
      page.screenshot(path=f"{OUT}/6-correction.png")
      log.append(f"page errors: {errors or 'none'}")
      browser.close()

finally:
    print("\n".join(log))
