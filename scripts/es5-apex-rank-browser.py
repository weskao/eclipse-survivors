"""Check the real AT01 rank controls with touch at the narrow mobile breakpoint.

Run against a guarded Vite DEV server started with VITE_ES5_APEX=1 and
VITE_ES2_UNLOCKED=1. Requires Python Playwright and the selected browser.
"""
import os

from playwright.sync_api import expect, sync_playwright

target = os.environ.get("APEX_QA_URL", "http://127.0.0.1:5173/")
engine = os.environ.get("APEX_QA_BROWSER", "chromium")

with sync_playwright() as playwright:
    driver = {"chromium": playwright.chromium, "webkit": playwright.webkit}[engine]
    launch = {}
    if executable := os.environ.get("APEX_QA_EXECUTABLE"):
        launch["executable_path"] = executable
    if engine == "chromium":
        launch["args"] = ["--no-zygote"]
    with driver.launch(**launch) as browser:
        page = browser.new_page(
            viewport={"width": 320, "height": 640}, is_mobile=True, has_touch=True,
            locale="en-US", reduced_motion="reduce",
        )
        page.goto(target, wait_until="domcontentloaded")
        expect(page.get_by_role("heading", level=1)).to_have_text("Apex Trials", timeout=30000)

        increase = page.get_by_role("button", name="Increase Offense Research rank")
        decrease = page.get_by_role("button", name="Decrease Offense Research rank")
        increase.scroll_into_view_if_needed()
        plus, minus = increase.bounding_box(), decrease.bounding_box()
        assert plus is not None and minus is not None
        assert abs(plus["y"] - minus["y"]) <= 1, (plus, minus)
        assert all(box[axis] >= 44 for box in (plus, minus) for axis in ("width", "height"))

        rank = page.locator('[data-apex-rank="power"]')
        increase.tap()
        expect(rank).to_have_text("1")
        decrease.tap()
        expect(rank).to_have_text("0")
        print(f"PASS {engine} {browser.version}: paired 44px rank controls at 320×640")
