# ORBIT — Personal Command Center

A lightweight, Discord-inspired dark-theme personal productivity, calendar, streak, fitness, and developer dashboard engineered for the **Apple iPad Mini 1st Generation (2012, iOS 9.3.5 / 9.3.6, 1024 × 768 Safari)**.

## Architecture

`GitHub → Vercel (Static ES5 + Node.js Serverless Functions) → MongoDB Atlas → iPad Safari`

- **Frontend (`public/`)**: Pure vanilla HTML, CSS, and strict **ES5 JavaScript** (`var`, `function`, `XMLHttpRequest`, `try/catch`-guarded `localStorage` cache). Zero frameworks, zero external fonts, zero external CDNs.
- **Backend (`api/`)**: Vercel Node.js serverless functions:
  - `/api/state`, `/api/calendar`, `/api/streaks`, `/api/migrate` — Authenticated MongoDB Atlas persistence (`X-Orbit-Key` / `Bearer` token via `ORBIT_API_KEY`).
  - `/api/leetcode`, `/api/codeforces`, `/api/github`, `/api/health` — Live developer profile proxies.
- **Timezone**: Consistent **Asia/Kolkata (IST, UTC+05:30)** across calendar, streaks, and daily activity.

## Modules (9 Sections)

1. **Home**: Live digital clock with seconds, greeting, daily productivity score, streak summaries, today's priorities, today's calendar events, weekly summary, developer stats, focus & gym status.
2. **Study**: 8 default categories + custom categories, task CRUD, daily checklist, daily goals, completion %, weekly chart, history.
3. **Developer**: Live LeetCode (`geekycoder11`, with manual fallback), Codeforces (`harsha_codes11`, official API + SVG rating progression chart), GitHub (`harshith-murali`, public repos & events), and revision queue.
4. **Calendar**: Monthly view, weekly view, daily agenda, category-coded events (`Study`, `Competitive programming`, `Gym`, `Development`, `Personal`), completion toggles, MongoDB persistence.
5. **Focus**: Timestamp-based Pomodoro timer (25/5/15m, 4-session cycle), SVG ring, custom durations, 7-day history.
6. **Fitness**: Gym attendance, workout logging (sets/reps/weights), edit/delete, automatic PR records, daily steps, water intake, weekly consistency.
7. **Notes**: Quick capture with search, pin/unpin, delete, and auto-save.
8. **Analytics**: 5-habit Streak Tracking System (DSA, CP, Study, Gym, Productivity), 12-week GitHub-style contribution heatmap, weekly productivity, study/focus, LeetCode/CF/GitHub, and gym charts.
9. **Settings**: 12/24h clock, daily goals, Pomodoro calibration, developer handles, MongoDB API Key & Migration tools, JSON export/import, and two-step local reset.

---

## MongoDB Atlas Setup & Schemas

### Collections (Database: `orbit`)
- `users`: `{ userId, name, timezone, profiles, createdAt }`
- `settings`: `{ userId, settings, updatedAt }`
- `goals`: `{ userId, studyCategories, dailyTaskTarget, dailyStudyTarget, dailyStepsTarget, dailyWaterTarget }`
- `tasks`: `{ userId, id, kind ("priority"|"study"|"revision"), title, category, done, completedAt }`
- `calendar_events`: `{ userId, id, title, date, startTime, endTime, category, description, completed }`
- `streaks`: `{ userId, key ("dsa"|"cp"|"study"|"gym"|"productivity"), currentStreak, longestStreak, lastQualifyingDate }`
- `daily_activity`: `{ userId, date, score, tasksDone, tasksTotal, studyCompleted, studyTarget }`
- `fitness_logs`: `{ userId, date, attended, workoutType, steps, water }`
- `workouts`: `{ userId, id, date, type, notes, exercises }`
- `notes`: `{ userId, id, title, body, pinned, updatedAt }`
- `pomodoro_sessions`: `{ userId, date, count }`
- `coding_statistics`: `{ userId, provider, data, updatedAt }`
- `study_sessions`: `{ userId, date, ... }`

### Environment Variables (Vercel & Local)
Never commit credentials to GitHub. Configure these in **Vercel Project Settings → Environment Variables**:
- `MONGODB_URI`: Your MongoDB Atlas connection string (`mongodb+srv://<user>:<password>@<cluster>/orbit?retryWrites=true&w=majority`)
- `ORBIT_API_KEY`: A strong secret token used to authorize `/api/state`, `/api/calendar`, `/api/streaks`, and `/api/migrate`. Enter this same key in **Settings → MongoDB Cloud Sync & Auth** on your iPad.

### Database Seed Script
Run once (safe to re-run; never overwrites existing user data):
```bash
MONGODB_URI="mongodb+srv://..." npm run seed
```

### Migrating Existing `localStorage` Data
1. Open **09 // Settings** in ORBIT.
2. Enter your `ORBIT_API_KEY` and click **Save Key & Sync**.
3. Click **Migrate Local Data** to upsert existing `localStorage` tasks, notes, workouts, fitness logs, and calendar events into MongoDB without duplicates.

---

## Local Verification

```bash
npm test
node tests/dev_server.js
/Library/Frameworks/Python.framework/Versions/3.14/bin/python3 tests/test_e2e.py
```

---

## iPad Mini 1 (iOS 9.3.5 / 9.3.6) Safari Access

1. **TLS Root Certificate (if Safari warns on `.vercel.app`)**:
   - Open Safari on the iPad → go to `http://x1.i.lencr.org/` → tap **Install** → trust **ISRG Root X1** in **Settings → General → Profile** → restart Safari.
2. **Open ORBIT**: Navigate to `https://orbit-command-center-seven.vercel.app/` (or your Vercel production URL).
3. **Add to Home Screen**: Tap **Share → Add to Home Screen → Add**. *(Note: iOS 9 isolates `localStorage` between Safari tabs and Home Screen WebView; use MongoDB Sync or JSON Export/Import when switching.)*
