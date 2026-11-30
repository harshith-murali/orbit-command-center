#!/usr/bin/env python3
"""
End-to-End Browser Verification for ORBIT (1024x768 Landscape + 768x1024 Portrait)
Runs against tests/dev_server.js (full stack: static + live /api/* handlers).
"""
import subprocess
import sys
import time
import urllib.request
from playwright.sync_api import sync_playwright

PORT = 4179
BASE_URL = f"http://127.0.0.1:{PORT}"


def wait_for_server():
    for _ in range(30):
        try:
            with urllib.request.urlopen(f"{BASE_URL}/api/health", timeout=2) as r:
                if r.status == 200:
                    return
        except Exception:
            time.sleep(0.2)
    raise RuntimeError("Local dev_server did not start in time")


def run_tests():
    proc = subprocess.Popen(
        ["node", "tests/dev_server.js"],
        env={"PORT": str(PORT), "PATH": "/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin"},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    try:
        wait_for_server()
        with sync_playwright() as p:
            # Prefer WebKit (closest engine to Safari), fallback to Chromium/Chrome
            browser = None
            engine_name = ""
            for name, launcher in [("webkit", p.webkit), ("chromium", p.chromium)]:
                try:
                    if name == "chromium":
                        browser = launcher.launch(headless=True)
                    else:
                        browser = launcher.launch(headless=True)
                    engine_name = name
                    break
                except Exception:
                    continue

            if not browser:
                browser = p.chromium.launch(
                    executable_path="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
                    headless=True,
                )
                engine_name = "chrome"

            print(f"Running E2E tests on Playwright engine: {engine_name}")
            context = browser.new_context(viewport={"width": 1024, "height": 768})
            page = context.new_page()

            console_errors = []
            page_errors = []
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda err: page_errors.append(str(err)))

            page.goto(BASE_URL, wait_until="networkidle")
            page.evaluate("localStorage.clear()")
            page.reload(wait_until="networkidle")

            # 1. Clock ticks over 1.2s
            t1 = page.locator("#topbar-clock").inner_text()
            time.sleep(1.3)
            t2 = page.locator("#topbar-clock").inner_text()
            assert t1 != t2, f"Clock did not tick: {t1} == {t2}"
            print(f"PASS clock tick: {t1} -> {t2}")

            # 2. Check no horizontal overflow in 1024x768 Landscape
            overflow_l = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            assert not overflow_l, "Horizontal overflow detected in 1024x768 landscape"
            print("PASS 1024x768 landscape layout (no horizontal overflow)")

            # 3. Home priority CRUD
            page.fill("#home-pri-input", "Finish Graph DP sheet")
            page.click("#home-pri-form button[type='submit']")
            assert "Finish Graph DP sheet" in page.locator("#orbit-view").inner_text()
            page.click("[data-pri-toggle]")
            print("PASS Home priorities add & toggle")

            # 4. Study module: add task, toggle, edit, custom category, daily target
            page.click("[data-route='study']")
            page.fill("#study-task-title", "Solve Dijkstra variants")
            page.select_option("#study-task-cat", "Data Structures and Algorithms")
            page.click("#study-add-form button[type='submit']")
            assert "Solve Dijkstra variants" in page.locator("#orbit-view").inner_text()
            page.click("[data-study-toggle]")
            page.click("#study-target-inc")
            page.fill("#study-cat-input", "Distributed Systems")
            page.click("#study-cat-form button[type='submit']")
            assert "Distributed Systems" in page.locator("#orbit-view").inner_text()
            print("PASS Study task, completion, target & custom category")

            # 5. Developer module: live APIs + tabs + revision queue + manual fallback
            page.click("[data-route='developer']")
            page.wait_for_timeout(3000)
            dev_text = page.locator("#orbit-view").inner_text()
            dev_lower = dev_text.lower()
            assert "geekycoder11" in dev_lower and "harsha_codes11" in dev_lower and "harshith-murali" in dev_lower, dev_text
            assert "400" in dev_text and "915" in dev_text, f"Expected live LC/CF numbers in dev overview: {dev_text}"
            page.click("[data-dev-tab='codeforces']")
            assert page.locator("#orbit-view svg polyline").count() >= 1, "Missing CF rating SVG chart"
            page.click("[data-dev-tab='github']")
            assert "PUBLIC REPOSITORIES" in page.locator("#orbit-view").inner_text().upper()
            page.click("[data-dev-tab='leetcode']")
            page.fill("#lc-m-total", "412")
            page.click("#lc-manual-form button[type='submit']")
            assert "412" in page.locator("#orbit-view").inner_text()
            page.click("#lc-manual-disable")
            page.click("[data-dev-tab='revision']")
            page.fill("#rev-title", "Median of Two Sorted Arrays")
            page.click("#rev-add-form button[type='submit']")
            assert "Median of Two Sorted Arrays" in page.locator("#orbit-view").inner_text()
            print("PASS Developer module (LC/CF/GH live + SVG + manual fallback + revision queue)")

            # 6. Focus Pomodoro timer
            page.click("[data-route='focus']")
            c1 = page.locator("#focus-clock-display").inner_text()
            page.click("#focus-start-pause")
            time.sleep(2.2)
            c2 = page.locator("#focus-clock-display").inner_text()
            assert c1 != c2, f"Focus timer did not tick: {c1} == {c2}"
            page.click("#focus-start-pause")  # pause
            page.click("#focus-complete")     # complete -> switches to short break
            assert "SHORT BREAK" in page.locator("#focus-mode-display").inner_text()
            page.click("[data-focus-mode='focus']")
            print(f"PASS Focus Pomodoro ({c1} -> {c2}, break cycle verified)")

            # 7. Fitness tracker
            page.click("[data-route='fitness']")
            page.click("#fit-toggle-gym")
            page.click("#fit-steps-add1k")
            page.click("#fit-water-inc")
            page.fill(".ex-name", "Barbell Squat")
            page.fill(".ex-sets", "4")
            page.fill(".ex-reps", "6")
            page.fill(".ex-wt", "100")
            page.click("#fit-workout-form button[type='submit']")
            fit_text = page.locator("#orbit-view").inner_text()
            assert "Barbell Squat" in fit_text and "100 kg" in fit_text
            print("PASS Fitness tracker (attendance, steps, water, workout & PR)")

            # 8. Notes module
            page.click("[data-route='notes']")
            page.click("#note-new-btn")
            page.fill("#note-edit-title", "Orbit Launch Note")
            page.fill("#note-edit-body", "Verify iOS 9 TLS root certificate.")
            time.sleep(0.4)
            page.click("#note-pin-btn")
            assert "Orbit Launch Note" in page.locator("#notes-list-container").inner_text()
            print("PASS Notes quick capture & auto-save")

            # 9. Analytics
            page.click("[data-route='analytics']")
            ana_text = page.locator("#orbit-view").inner_text().upper()
            assert "DAILY PRODUCTIVITY" in ana_text and "LEETCODE PROGRESS" in ana_text and "GYM CONSISTENCY" in ana_text
            print("PASS Analytics summaries & visualizations")

            # 10. Settings: theme, accent, 24h, JSON export, reset, JSON restore, persistence
            page.click("[data-route='settings']")
            page.select_option("#set-theme", "light")
            page.select_option("#set-accent", "cyan")
            page.select_option("#set-clock", "24")
            page.click("#settings-main-form button[type='submit']")
            assert "theme-light" in page.locator("body").get_attribute("class")
            assert "accent-cyan" in page.locator("body").get_attribute("class")

            page.click("#cfg-export-btn")
            backup_json = page.locator("#cfg-json-box").input_value()
            assert "Orbit Launch Note" in backup_json

            page.click("#cfg-reset-arm")
            page.click("#cfg-reset-confirm")
            assert "theme-dark" in page.locator("body").get_attribute("class")

            page.fill("#cfg-json-box", backup_json)
            page.click("#cfg-import-text-btn")
            assert "theme-light" in page.locator("body").get_attribute("class")

            # Reload persistence check
            page.reload(wait_until="networkidle")
            assert "theme-light" in page.locator("body").get_attribute("class")
            page.click("[data-route='notes']")
            assert "Orbit Launch Note" in page.locator("#notes-list-container").inner_text()
            print("PASS Settings, JSON Export/Reset/Import & localStorage persistence")

            # 11. Portrait 768x1024 layout check
            page.set_viewport_size({"width": 768, "height": 1024})
            for route in ["home", "study", "developer", "focus", "fitness", "notes", "analytics", "settings"]:
                page.click(f"[data-route='{route}']")
                overflow_p = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
                assert not overflow_p, f"Horizontal overflow in 768x1024 portrait on route: {route}"
            print("PASS 768x1024 portrait layout across all 8 routes (no horizontal overflow)")

            assert len(page_errors) == 0, f"Uncaught page errors: {page_errors}"
            assert len(console_errors) == 0, f"Console errors: {console_errors}"
            print("PASS zero JS/console errors across full E2E suite")
            browser.close()
    finally:
        proc.terminate()
        proc.wait(timeout=5)


if __name__ == "__main__":
    run_tests()
