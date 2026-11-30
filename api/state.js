const { getDb, COLLECTIONS } = require("./_lib/db");
const { authorizeRequest } = require("./_lib/auth");

const USER_ID = "default";

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (!authorizeRequest(req, res)) return;

  let db;
  try {
    db = await getDb();
  } catch (err) {
    return res.status(err.code === "NO_MONGODB_URI" ? 503 : 502).json({
      ok: false,
      error: err.message
    });
  }

  if (req.method === "GET") {
    try {
      const [
        settingsDoc,
        goalsDoc,
        tasks,
        notes,
        workouts,
        fitnessLogs,
        calendarEvents,
        dailyActivity,
        streaksDocs,
        codingStats,
        pomoDocs
      ] = await Promise.all([
        db.collection(COLLECTIONS.SETTINGS).findOne({ userId: USER_ID }),
        db.collection(COLLECTIONS.GOALS).findOne({ userId: USER_ID }),
        db.collection(COLLECTIONS.TASKS).find({ userId: USER_ID }).toArray(),
        db.collection(COLLECTIONS.NOTES).find({ userId: USER_ID }).toArray(),
        db.collection(COLLECTIONS.WORKOUTS).find({ userId: USER_ID }).toArray(),
        db.collection(COLLECTIONS.FITNESS_LOGS).find({ userId: USER_ID }).toArray(),
        db.collection(COLLECTIONS.CALENDAR_EVENTS).find({ userId: USER_ID }).toArray(),
        db.collection(COLLECTIONS.DAILY_ACTIVITY).find({ userId: USER_ID }).toArray(),
        db.collection(COLLECTIONS.STREAKS).find({ userId: USER_ID }).toArray(),
        db.collection(COLLECTIONS.CODING_STATISTICS).find({ userId: USER_ID }).toArray(),
        db.collection(COLLECTIONS.POMODORO_SESSIONS).find({ userId: USER_ID }).toArray()
      ]);

      const fitnessMap = {};
      for (const fl of fitnessLogs) fitnessMap[fl.date] = fl;

      const prodHist = {};
      const studyHist = {};
      for (const da of dailyActivity) {
        prodHist[da.date] = {
          score: da.score || 0,
          tasksDone: da.tasksDone || 0,
          tasksTotal: da.tasksTotal || 0
        };
        if (typeof da.studyCompleted === "number") {
          studyHist[da.date] = {
            completed: da.studyCompleted,
            target: da.studyTarget || 4
          };
        }
      }

      const pomoHist = {};
      for (const p of pomoDocs) {
        pomoHist[p.date] = p.count || 0;
      }

      const devCache = { leetcode: null, codeforces: null, github: null };
      let manualLeetcode = null;
      for (const cs of codingStats) {
        if (cs.provider === "manual_leetcode") {
          manualLeetcode = cs.data;
        } else if (cs.provider === "leetcode" || cs.provider === "codeforces" || cs.provider === "github") {
          devCache[cs.provider] = cs.data;
        }
      }

      const streakMap = {};
      for (const st of streaksDocs) {
        streakMap[st.key] = st;
      }

      return res.status(200).json({
        ok: true,
        source: "mongodb",
        fetchedAt: Date.now(),
        data: {
          settings: settingsDoc ? settingsDoc.settings : null,
          studyCategories: goalsDoc ? goalsDoc.studyCategories : null,
          priorities: tasks.filter((t) => t.kind === "priority"),
          studyTasks: tasks.filter((t) => t.kind === "study"),
          revisionQueue: tasks.filter((t) => t.kind === "revision"),
          notes,
          workouts,
          fitnessLogs: fitnessMap,
          calendarEvents,
          productivityHistory: prodHist,
          studyHistory: studyHist,
          focusHistory: pomoHist,
          streaks: streakMap,
          developerCache: devCache,
          manualLeetcode
        }
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  }

  if (req.method === "PUT") {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const state = body.state;
    if (!state || typeof state !== "object") {
      return res.status(400).json({ ok: false, error: "Invalid state payload" });
    }

    try {
      const now = Date.now();
      const ops = [];

      if (state.settings) {
        ops.push(
          db.collection(COLLECTIONS.SETTINGS).updateOne(
            { userId: USER_ID },
            { $set: { userId: USER_ID, settings: state.settings, updatedAt: now } },
            { upsert: true }
          )
        );
      }

      if (state.study && Array.isArray(state.study.categories)) {
        ops.push(
          db.collection(COLLECTIONS.GOALS).updateOne(
            { userId: USER_ID },
            {
              $set: {
                userId: USER_ID,
                studyCategories: state.study.categories,
                dailyTaskTarget: state.settings ? state.settings.dailyTaskTarget : 5,
                dailyStudyTarget: state.settings ? state.settings.dailyStudyTarget : 4,
                dailyStepsTarget: state.settings ? state.settings.dailyStepsTarget : 8000,
                dailyWaterTarget: state.settings ? state.settings.dailyWaterTarget : 8,
                updatedAt: now
              }
            },
            { upsert: true }
          )
        );
      }

      // Sync tasks (priorities + study + revision)
      const allTasks = [];
      for (const p of state.priorities || []) allTasks.push({ ...p, kind: "priority", userId: USER_ID });
      for (const st of (state.study && state.study.tasks) || []) allTasks.push({ ...st, kind: "study", userId: USER_ID });
      for (const rv of (state.developer && state.developer.revisionQueue) || []) allTasks.push({ ...rv, kind: "revision", userId: USER_ID });

      ops.push(
        db.collection(COLLECTIONS.TASKS).deleteMany({ userId: USER_ID }).then(() =>
          allTasks.length ? db.collection(COLLECTIONS.TASKS).insertMany(allTasks) : null
        )
      );

      // Sync notes
      const notes = (state.notes || []).map((n) => ({ ...n, userId: USER_ID }));
      ops.push(
        db.collection(COLLECTIONS.NOTES).deleteMany({ userId: USER_ID }).then(() =>
          notes.length ? db.collection(COLLECTIONS.NOTES).insertMany(notes) : null
        )
      );

      // Sync workouts
      const workouts = ((state.fitness && state.fitness.workouts) || []).map((w) => ({ ...w, userId: USER_ID }));
      ops.push(
        db.collection(COLLECTIONS.WORKOUTS).deleteMany({ userId: USER_ID }).then(() =>
          workouts.length ? db.collection(COLLECTIONS.WORKOUTS).insertMany(workouts) : null
        )
      );

      // Sync fitness dailyLogs
      const fLogs = (state.fitness && state.fitness.dailyLogs) || {};
      for (const dKey of Object.keys(fLogs)) {
        ops.push(
          db.collection(COLLECTIONS.FITNESS_LOGS).updateOne(
            { userId: USER_ID, date: dKey },
            { $set: { ...fLogs[dKey], userId: USER_ID, date: dKey, updatedAt: now } },
            { upsert: true }
          )
        );
      }

      // Sync calendar events
      const calEvents = (state.calendarEvents || []).map((ev) => ({ ...ev, userId: USER_ID }));
      ops.push(
        db.collection(COLLECTIONS.CALENDAR_EVENTS).deleteMany({ userId: USER_ID }).then(() =>
          calEvents.length ? db.collection(COLLECTIONS.CALENDAR_EVENTS).insertMany(calEvents) : null
        )
      );

      // Sync daily_activity
      const prodH = state.productivityHistory || {};
      const studyH = (state.study && state.study.dailyHistory) || {};
      const allDates = new Set([...Object.keys(prodH), ...Object.keys(studyH)]);
      for (const dk of allDates) {
        const pEntry = prodH[dk] || {};
        const sEntry = studyH[dk] || {};
        ops.push(
          db.collection(COLLECTIONS.DAILY_ACTIVITY).updateOne(
            { userId: USER_ID, date: dk },
            {
              $set: {
                userId: USER_ID,
                date: dk,
                score: pEntry.score || 0,
                tasksDone: pEntry.tasksDone || 0,
                tasksTotal: pEntry.tasksTotal || 0,
                studyCompleted: typeof sEntry.completed === "number" ? sEntry.completed : 0,
                studyTarget: sEntry.target || 4,
                updatedAt: now
              }
            },
            { upsert: true }
          )
        );
      }

      // Sync pomodoro history
      const fHist = (state.focus && state.focus.history) || {};
      for (const fk of Object.keys(fHist)) {
        ops.push(
          db.collection(COLLECTIONS.POMODORO_SESSIONS).updateOne(
            { userId: USER_ID, date: fk },
            { $set: { userId: USER_ID, date: fk, count: fHist[fk] || 0, updatedAt: now } },
            { upsert: true }
          )
        );
      }

      // Sync streaks
      const streaks = state.streaks || {};
      for (const sk of Object.keys(streaks)) {
        ops.push(
          db.collection(COLLECTIONS.STREAKS).updateOne(
            { userId: USER_ID, key: sk },
            { $set: { ...streaks[sk], userId: USER_ID, key: sk, updatedAt: now } },
            { upsert: true }
          )
        );
      }

      // Sync manual LeetCode override if set
      if (state.developer && state.developer.manualLeetcode) {
        ops.push(
          db.collection(COLLECTIONS.CODING_STATISTICS).updateOne(
            { userId: USER_ID, provider: "manual_leetcode" },
            { $set: { userId: USER_ID, provider: "manual_leetcode", data: state.developer.manualLeetcode, updatedAt: now } },
            { upsert: true }
          )
        );
      }

      await Promise.all(ops);
      return res.status(200).json({ ok: true, syncedAt: now });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  }

  return res.status(405).json({ ok: false, error: "Method not allowed" });
};
