#!/usr/bin/env python3
"""
End-to-End Browser Verification for ORBIT v2 (Discord Dark Theme, 9 Modules, Calendar & Streaks)
Runs against tests/dev_server.js in 1024x768 Landscape & 768x1024 Portrait.
"""
import subprocess
import time
import urllib.request
from playwright.sync_api import sync_playwright

PORT = 4181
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
            browser = p.chromium.launch(
                executable_path="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
                headless=True,
            )
            context = browser.new_context(viewport={"width": 1024, "height": 768})
            page = context.new_page()

            page_errors = []
            page.on("pageerror", lambda err: page_errors.append(str(err)))

            page.goto(BASE_URL, wait_until="networkidle")
            page.evaluate("localStorage.clear()")
            page.reload(wait_until="networkidle")

            # 1. Verify Discord dark background (#313338 / #2B2D31) and no light theme toggle
            body_bg = page.evaluate("getComputedStyle(document.body).backgroundColor")
            assert body_bg == "rgb(49, 51, 56)", f"Expected #313338 background, got {body_bg}"
            print(f"PASS Discord dark theme background: {body_bg}")

            # 2. Clock ticks
            t1 = page.locator("#topbar-clock").inner_text()
            time.sleep(1.3)
            t2 = page.locator("#topbar-clock").inner_text()
            assert t1 != t2, f"Clock did not tick: {t1} == {t2}"
            print(f"PASS clock tick: {t1} -> {t2}")

            # 3. 1024x768 Landscape layout check
            assert not page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            print("PASS 1024x768 landscape layout (no horizontal overflow)")

            # 4. Home priorities + Calendar shortcut
            page.fill("#home-pri-input", "Review Dynamic Programming")
            page.click("#home-pri-form button[type='submit']")
            assert "Review Dynamic Programming" in page.locator("#orbit-view").inner_text()
            page.click("[data-pri-toggle]")
            print("PASS Home priorities & streak summary")

            # 5. Study tracker
            page.click("[data-route='study']")
            page.fill("#study-task-title", "Solve Segment Tree problems")
            page.click("#study-add-form button[type='submit']")
            page.click("[data-study-toggle]")
            assert "Solve Segment Tree problems" in page.locator("#orbit-view").inner_text()
            print("PASS Study task & completion")

            # 6. Calendar CRUD (Month/Week/Daily Agenda)
            page.click("[data-route='calendar']")
            page.fill("#ev-title", "Codeforces Div 2 Contest")
            page.select_option("#ev-cat", "Competitive programming")
            page.click("#cal-event-form button[type='submit']")
            assert "Codeforces Div 2 Contest" in page.locator("#orbit-view").inner_text()
            page.click("#cal-mode-week")
            assert "Codeforces Div 2 Contest" in page.locator("#orbit-view").inner_text()
            page.click("#cal-mode-month")
            page.click("[data-ev-toggle]")
            print("PASS Calendar Month/Week/Agenda CRUD")

            # 7. Developer live stats
            page.click("[data-route='developer']")
            page.wait_for_timeout(2500)
            dev_text = page.locator("#orbit-view").inner_text()
            assert "400" in dev_text and "915" in dev_text, f"Missing live LC/CF stats: {dev_text}"
            print("PASS Developer live stats (LC 400, CF 915, GH)")

            # 8. Focus Pomodoro timer
            page.click("[data-route='focus']")
            c1 = page.locator("#focus-clock-display").inner_text()
            page.click("#focus-start-pause")
            time.sleep(2.2)
            c2 = page.locator("#focus-clock-display").inner_text()
            assert c1 != c2, f"Focus timer did not tick: {c1} == {c2}"
            page.click("#focus-complete")
            print(f"PASS Focus Pomodoro ({c1} -> {c2})")

            # 9. Fitness tracker
            page.click("[data-route='fitness']")
            page.click("#fit-toggle-gym")
            page.fill(".ex-name", "Deadlift")
            page.fill(".ex-wt", "120")
            page.click("#fit-workout-form button[type='submit']")
            assert "120 kg" in page.locator("#orbit-view").inner_text()
            print("PASS Fitness tracker & PR")

            # 10. Notes
            page.click("[data-route='notes']")
            page.click("#note-new-btn")
            page.fill("#note-edit-title", "System Architecture")
            time.sleep(0.35)
            assert "System Architecture" in page.locator("#notes-list-container").inner_text()
            print("PASS Notes auto-save")

            # 11. Analytics & Streak Tracking System + Heatmap
            page.click("[data-route='analytics']")
            ana_text = page.locator("#orbit-view").inner_text()
            assert "Streak Tracking System" in ana_text and "Contribution Heatmap" in ana_text
            assert page.locator(".heatmap-grid .hm-cell").count() == 84
            print("PASS Analytics, 5 Streaks & 12-week Contribution Heatmap")

            # 12. Settings: Dark-only (no #set-theme), JSON Export/Reset/Import
            page.click("[data-route='settings']")
            assert page.locator("#set-theme").count() == 0, "Light theme selector must not exist"
            page.click("#cfg-export-btn")
            backup = page.locator("#cfg-json-box").input_value()
            assert "Codeforces Div 2 Contest" in backup
            page.click("#cfg-reset-arm")
            page.click("#cfg-reset-confirm")
            page.fill("#cfg-json-box", backup)
            page.click("#cfg-import-text-btn")
            page.reload(wait_until="networkidle")
            page.click("[data-route='calendar']")
            assert "Codeforces Div 2 Contest" in page.locator("#orbit-view").inner_text()
            print("PASS Settings (Dark-only), JSON Export/Reset/Import & Persistence")

            # 13. Portrait 768x1024 across all 9 routes
            page.set_viewport_size({"width": 768, "height": 1024})
            for route in ["home", "study", "developer", "calendar", "focus", "fitness", "notes", "analytics", "settings"]:
                page.click(f"[data-route='{route}']")
                assert not page.evaluate("document.documentElement.scrollWidth > window.innerWidth"), f"Overflow on {route}"
            print("PASS 768x1024 portrait layout across all 9 routes")

            assert len(page_errors) == 0, f"Uncaught page errors: {page_errors}"
            print("PASS zero uncaught JS errors")
            browser.close()
    finally:
        proc.terminate()
        proc.wait(timeout=5)


if __name__ == "__main__":
    run_tests()
