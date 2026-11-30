# ORBIT — Personal Command Center

A lightweight, hardware-inspired personal productivity and developer dashboard engineered specifically to give an **Apple iPad Mini 1st Generation (2012, iOS 9.3.5 / 9.3.6, 1024 × 768 Safari)** a permanent second life.

## Architecture

`GitHub → Vercel (Static + Node.js Serverless Functions) → iPad Safari`

- **Frontend (`public/`)**: Pure vanilla HTML, CSS, and strict **ES5 JavaScript** (`var`, `function`, `XMLHttpRequest`, `try/catch`-guarded `localStorage`). Zero frameworks, zero external fonts, zero external CDNs, zero CSS Grid, zero flexbox `gap`.
- **Backend (`api/`)**: Lightweight Vercel Node.js serverless functions (`/api/leetcode`, `/api/codeforces`, `/api/github`, `/api/health`) that proxy and normalize public developer statistics without exposing session cookies or requiring a database.
- **Storage**: Browser `localStorage` (`orbit_state_v1`) with an automatic in-memory fallback (for iOS 9 Private Browsing) plus JSON Export/Import backups.

## Modules

1. **01 // HOME**: Live digital clock with seconds, date/weekday, greeting, daily productivity score, streak counter, daily priorities, quick-access controls, study queue, developer overview, focus status, and gym toggle.
2. **02 // STUDY**: 8 default CS/engineering categories + custom categories, task CRUD, daily checklist, daily target calibration, completion percentages, 7-day weekly bar chart, and daily history.
3. **03 // DEVELOPER**:
   - **LeetCode (`geekycoder11`)**: Total & Easy/Medium/Hard solved, ranking, streak, recent AC submissions, caching, error states (never fake zeros), manual refresh, and manual override fallback.
   - **Codeforces (`harsha_codes11`)**: Official API (`user.info`, `user.rating`, `user.status`), current/max rating & rank, SVG rating progression chart, contest history, problems solved, and recent submissions.
   - **GitHub (`harshith-murali`)**: Official REST API public profile, public repo count, repository list, and recent public commit/push events.
   - **Revision Queue**: Track tricky problems to revisit.
4. **04 // FOCUS**: Timestamp-based Pomodoro timer (25m focus / 5m short break / 15m long break after 4 sessions) resilient to Safari background suspension, SVG progress ring, custom durations, and 7-day history.
5. **05 // FITNESS**: Gym attendance toggle, workout logging with exercises (sets/reps/weights), edit/delete workouts, automatic exercise PR records, daily steps, water intake, and 7-day consistency.
6. **06 // NOTES**: Quick capture with title, body, search, pin/unpin, delete, and automatic `localStorage` saving.
7. **07 // ANALYTICS**: Lightweight CSS & SVG summaries across productivity, study completion, LeetCode breakdown, Codeforces rating curve, GitHub activity, gym consistency, and focus sessions.
8. **08 // CONFIG (Settings)**: 12/24-hour clock toggle, Dark/Light hardware mode, 4 accent colors, daily targets, Pomodoro calibration, developer handle configuration, JSON export/import (file + copy/paste fallback for iOS 9), and two-step data reset.

---

## Local Development & Verification

Requires Node.js >= 18.

```bash
# 1. Run strict ES5 validator + live API handler tests
npm test

# 2. Start local full-stack preview server (static + /api/*)
node tests/dev_server.js
# Open http://127.0.0.1:4173

# 3. Run Playwright end-to-end tests (1024x768 landscape & 768x1024 portrait)
/Library/Frameworks/Python.framework/Versions/3.14/bin/python3 tests/test_e2e.py
```

---

## Deployment (GitHub → Vercel)

1. Push this repository to GitHub (e.g., `harshith-murali/orbit-command-center`).
2. In [Vercel](https://vercel.com), click **Add New → Project** and import the GitHub repository.
3. Keep Framework Preset as **Other** (root directory `./`, static files in `public/`, serverless functions in `api/`). No build step is required.
4. *(Optional)* Add a `GITHUB_TOKEN` environment variable in Vercel Project Settings only if you want higher GitHub REST API rate limits (not required for public access).
5. Deploy! Vercel will assign a `https://<project>.vercel.app` domain.

---

## Accessing ORBIT on iPad Mini 1 (iOS 9.3.5 / 9.3.6 Safari)

### 1. Open the Production URL
Open **Safari** on the iPad Mini 1 and navigate to your Vercel HTTPS URL.

### 2. Legacy HTTPS / TLS Certificate Note (Important for iOS 9)
- **TLS Protocol**: iOS 9.3.5 / 9.3.6 supports **TLS 1.2**, which Vercel supports.
- **Certificate Authority Issue**: Vercel provisions free HTTPS certificates via **Let's Encrypt**, whose root certificate (**ISRG Root X1**) was added natively by Apple starting in **iOS 10** (the legacy cross-signed `DST Root CA X3` expired on September 30, 2021).
- As a result, an unpatched iOS 9.3.5/9.3.6 iPad may display an **"Untrusted Certificate"** or **"Cannot Verify Server Identity"** warning when opening a `.vercel.app` URL.
- **Fix on iPad (takes ~1 minute)**:
  1. In iPad Safari, visit Let's Encrypt's official certificate page (`http://x1.i.lencr.org/` or download `isrgrootx1.der` from `https://letsencrypt.org/certificates/`).
  2. When prompted to install the Configuration Profile, tap **Install**.
  3. Open **Settings → General → Profile** (or **Device Management**), select **ISRG Root X1**, and ensure it is installed/trusted.
  4. Force-close Safari and reopen your ORBIT Vercel URL.

### 3. Add to Home Screen (iOS 9 Safari)
1. In Safari on your iPad, load your ORBIT URL.
2. Tap the **Share** icon (square with upward arrow) in the Safari toolbar.
3. Tap **Add to Home Screen**, confirm the name `ORBIT`, and tap **Add**.
4. ORBIT includes `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, and a custom `152×152` `apple-touch-icon.png`.

> **Important iOS 9 Storage Caveat**: On iOS 9, an app launched from the **Home Screen** runs in a separate WebView container with **its own isolated `localStorage`**, separate from regular Safari tabs. Pick one mode (either always Safari tab OR always Home Screen icon), and export a JSON backup before switching.

---

## Backup & Restoration

Because `localStorage` stays on the device and does not sync across browsers or devices:

1. Go to **08 // CONFIG (Settings)**.
2. Click **Export JSON**.
   - On desktop/modern browsers, a `.json` file downloads automatically **and** the full JSON text appears in the backup textarea.
   - On iOS 9 Safari (where Blob file downloads may not save cleanly), tap inside the **JSON Backup textarea**, **Select All → Copy**, and save it to Notes/iCloud/email.
3. To restore on any device or after clearing Safari data:
   - Open **08 // CONFIG**, either choose the `.json` file via **Import JSON File** or paste the backed-up JSON into the textarea and click **Restore From Text**.
