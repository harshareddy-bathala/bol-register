"""End-to-end check of M5: keyed Sarvam providers and their fallbacks.

    uv run --with playwright python e2e/m5.py keyed  <screenshot_dir> <base_url> <speech.wav>
    uv run --with playwright python e2e/m5.py badkey <screenshot_dir> <base_url>

keyed:  server started with a real SARVAM_API_KEY. Chrome's fake microphone plays
        <speech.wav> (a spoken visit), so hold-to-talk -> Sarvam STT -> LLM -> Bulbul
        read-back runs with no person present.
badkey: server started with SARVAM_API_KEY=invalid. Every Sarvam call fails, and the
        app must keep working on the browser + rules and say so in the status chip.
"""
import sys

from playwright.sync_api import expect, sync_playwright

from human import pass_human_check

MODE, OUT, BASE = sys.argv[1], sys.argv[2], sys.argv[3]
WAV = sys.argv[4] if len(sys.argv) > 4 else None
log = []


def text(loc, n=300):
    return loc.inner_text().replace("\n", " / ")[:n]


try:
    with sync_playwright() as p:
        args = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"]
        if WAV:
            args.append(f"--use-file-for-fake-audio-capture={WAV}")
        browser = p.chromium.launch(channel="chrome", headless=True, args=args)
        ctx = browser.new_context(viewport={"width": 360, "height": 780}, permissions=["microphone"])
        page = ctx.new_page()
        page.add_init_script("localStorage.setItem('bol-register.onboarded', '1'); localStorage.setItem('bol-register.skipped', '1')")  # skip first-run onboarding
        errors, calls = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))

        def on_response(r):
            if any(x in r.url for x in ("/api/parse", "/api/stt", "/api/tts")):
                info = f"{r.request.method} {r.url.split('/api/')[1]} -> {r.status}"
                if "/api/parse" in r.url and r.ok:
                    body = r.json()
                    info += f" extractor={body.get('extractor')} fallback={body.get('fallback') or '-'}"
                if "/api/stt" in r.url and r.ok:
                    info += f" transcript={r.json().get('transcript')!r}"
                calls.append(info)
        page.on("response", on_response)

        pass_human_check(page, BASE)
        expect(page.get_by_test_id("due-card").first).to_be_visible()
        chip = page.get_by_test_id("status-chip")
        expect(chip).not_to_have_text("…")
        log.append("chip at start: " + chip.inner_text())
        card = page.get_by_test_id("confirm-card")

        if MODE == "keyed":
            # 1. Hold the mic for 9 s while the fake microphone plays the visit.
            mic = page.get_by_test_id("mic-button")
            box = mic.bounding_box()
            page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
            page.mouse.down()
            page.wait_for_timeout(9000)
            page.mouse.up()
            expect(card).to_be_visible(timeout=30000)
            page.wait_for_timeout(4000)  # read-back audio
            page.screenshot(path=f"{OUT}/m5-1-keyed-voice.png")
            log.append("card after spoken visit: " + text(card, 400))
            # 2. A sample, too: LLM extraction + Bulbul read-back.
            card.get_by_text("రద్దు").click()
            expect(card).to_be_hidden()
            page.get_by_text("ఉదాహరణ ప్రయత్నించండి").first.click()
            page.get_by_test_id("sample-english").click()
            expect(page.get_by_test_id("confirm-yes")).to_be_enabled(timeout=20000)
            page.wait_for_timeout(4000)
            log.append("english sample card: " + text(card, 250))
            page.get_by_test_id("confirm-yes").click()
            expect(card).to_be_hidden(timeout=15000)
            log.append("saved; chip now: " + chip.inner_text())
        else:
            page.get_by_text("ఉదాహరణ ప్రయత్నించండి").first.click()
            page.get_by_test_id("sample-hindi").click()
            expect(page.get_by_test_id("confirm-yes")).to_be_enabled(timeout=20000)
            page.wait_for_timeout(1500)
            log.append("hindi card (rules after LLM failure): " + text(card, 250))
            expect(chip).to_contain_text("LLM failed", timeout=10000)
            expect(chip).to_contain_text("Sarvam failed", timeout=10000)
            log.append("chip after failures: " + chip.inner_text())
            page.screenshot(path=f"{OUT}/m5-2-badkey.png")
            page.get_by_test_id("confirm-yes").click()
            expect(card).to_be_hidden(timeout=15000)
            expect(page.get_by_test_id("visited-card").filter(has_text="Rekha")).to_be_visible(timeout=10000)
            log.append("saved on the fallback path; Rekha in visited today")

        log.extend("  " + c for c in calls)
        log.append(f"page errors: {errors or 'none'}")
        browser.close()
finally:
    print("\n".join(log))
