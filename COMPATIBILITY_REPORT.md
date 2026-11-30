# ORBIT — Testing & iOS 9 Compatibility Report

## 1. Real-Device vs. Simulated Testing Distinction

- **Real iPad Mini 1 (iOS 9.3.5 / 9.3.6) Hardware Testing**: **NOT PERFORMED** in this environment (no physical iPad Mini 1 device or iOS 9 Simulator runtime was attached).
- **Simulated & Automated Testing Performed**:
  1. **Strict ES5 Static Validation (`tests/validate_es5.js`)**: Verified all 12 frontend JS files under `public/js/` with Node's `vm.Script` parser and a comment/string-aware lexical scanner rejecting ES6+ syntax (`let`, `const`, `=>`, template literals, `class`, `async/await`, `...`, `Promise`, `fetch`, `Object.assign`, `.includes`, `.startsWith`, `.endsWith`, `.find`, `for..of`).
  2. **Serverless API Integration & Error Handling (`tests/test_api.js`)**: Executed `/api/health`, `/api/leetcode`, `/api/codeforces`, and `/api/github` directly against live upstream APIs for `geekycoder11`, `harsha_codes11`, and `harshith-murali`, plus negative error-handling checks confirming failed lookups return non-200 `{ ok: false }` instead of fabricated zeros.
  3. **End-to-End Browser Verification (`tests/test_e2e.py`)**: Executed automated Playwright E2E testing against `tests/dev_server.js` in both **1024 × 768 Landscape** and **768 × 1024 Portrait** viewports, verifying zero console/page errors, zero horizontal overflow, live clock ticking, Pomodoro timer countdown, CRUD across Study/Fitness/Notes/Revision Queue, live developer telemetry, SVG charts, JSON export/reset/import, and `localStorage` persistence across reloads.

---

## 2. iOS 9.3.5 / 9.3.6 Safari Compatibility Engineering

### JavaScript (ES5)
- Written strictly in ES5 (`var`, `function`, `XMLHttpRequest`, `JSON.parse`/`JSON.stringify`, `Array.prototype.indexOf`/`filter`/`sort`).
- All `localStorage` operations are wrapped in `try/catch` with an automatic in-memory fallback (`storageMode = "memory"`) because iOS 9 Safari Private Browsing sets `localStorage` quota to 0 and throws `QuotaExceededError` on write.
- Focus timer calculates remaining time from an absolute `endTimeMs` timestamp (`Date.now()` / `new Date().getTime()`) rather than relying on `setInterval` tick counts, preventing drift when iOS 9 Safari suspends background tabs or throttles timers.

### CSS & Layout
- Avoided CSS Grid (`display: grid`, unsupported until iOS 10.3), Flexbox `gap` (unsupported until iOS 14.5), CSS custom properties (`var(--*)`), backdrop-filter/glassmorphism, and external fonts.
- Built layout on `box-sizing: border-box` deterministic percentage columns (`.col-2` .. `.col-12`) with float clearfixes, and theme/accent switching via explicit body classes (`theme-dark` / `theme-light`, `accent-orange` / `amber` / `lime` / `cyan`).
- Verified zero horizontal overflow at both `1024 × 768` (landscape) and `768 × 1024` (portrait).
- Used native `<button>` and `<a>` elements with `>= 34px–44px` touch targets and zero hover-dependent controls.

### Legacy TLS & HTTPS Certificate Compatibility (Vercel)
- **Protocol**: iOS 9.3.5 / 9.3.6 supports **TLS 1.2**, matching Vercel's edge TLS 1.2/1.3 configuration.
- **Root Certificate Gap**: Vercel's automatic HTTPS certificates are issued by **Let's Encrypt**, chaining to **ISRG Root X1**. Apple introduced `ISRG Root X1` in **iOS 10**; the legacy `DST Root CA X3` cross-sign expired on **September 30, 2021**.
- **Impact**: An unpatched iPad Mini 1 on iOS 9.3.5/9.3.6 will treat `.vercel.app` HTTPS certificates as untrusted unless the user installs and trusts the `ISRG Root X1` root certificate profile on the device (documented in `README.md`).

### File Export / Import on iOS 9 Safari
- Because iOS 9 Safari does not reliably save `Blob` downloads via `<a download>`, the Settings backup module populates a copyable JSON `<textarea>` alongside the standard file download and supports restoring directly from pasted JSON text.
