# ORBIT v2 — Testing & iOS 9 Compatibility Report

## 1. Real-Device vs. Simulated Testing Distinction

- **Real iPad Mini 1 (iOS 9.3.5 / 9.3.6) Hardware Testing**: **NOT PERFORMED** (no physical iPad Mini 1 or iOS 9 Simulator runtime attached).
- **Automated & Simulated Verification Performed**:
  1. **Strict ES5 Static Validation (`tests/validate_es5.js`)**: All 13 frontend JS files under `public/js/` parsed with `vm.Script` and scanned for ES6+ constructs (`let`, `const`, `=>`, template literals, `Promise`, `fetch`, etc.).
  2. **Live Developer API & Error Handling (`tests/test_api.js`)**: Verified `/api/health`, `/api/leetcode`, `/api/codeforces`, and `/api/github` against live upstream APIs plus non-200 error handling.
  3. **Playwright E2E Verification (`tests/test_e2e.py`)**: Verified Discord dark theme (`#313338` background, no light-theme toggle), 9-section navigation, live clock, Study tracker, Calendar Month/Week/Agenda CRUD, live Developer stats, Focus timer, Fitness logging, Notes auto-save, Analytics + 5 Streaks + 12-week heatmap, JSON export/reset/import, `localStorage` persistence, and zero horizontal overflow at `1024×768` landscape and `768×1024` portrait.
  4. **MongoDB Atlas Connection Test**: Tested the provided Atlas URI (`cluster0.dte5mhg.mongodb.net`) — network/DNS/whitelist succeeded, Atlas returned `bad auth : authentication failed` for the provided password. Connection, seeding, and cloud sync await a verified database user password in `MONGODB_URI`.

## 2. iOS 9.3.5 / 9.3.6 Compatibility Engineering

- **ES5 Only + `XMLHttpRequest`**: Zero ES6+ syntax or `fetch`/`Promise` in `public/js/`.
- **Layout**: Percentage float grid (`.col-2`..`.col-12`), HTML table calendar & heatmap, no CSS Grid, no flexbox `gap`.
- **Typography**: Scaled 10–20% (`16px` body, `21px` section titles, `26px` main heading, `32–46px` KPIs/clock) for comfortable readability on `1024×768`.
- **TLS / HTTPS**: iOS 9.3.5/9.3.6 supports TLS 1.2 but lacks `ISRG Root X1` (Let's Encrypt); `README.md` documents the `http://x1.i.lencr.org/` profile installation step.
