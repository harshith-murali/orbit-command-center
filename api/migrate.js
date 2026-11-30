const { getDb, COLLECTIONS } = require("./_lib/db");
const { authorizeRequest } = require("./_lib/auth");

const USER_ID = "default";

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "POST required" });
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

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const state = body.state;
  if (!state || typeof state !== "object") {
    return res.status(400).json({ ok: false, error: "Missing localStorage state object" });
  }

  try {
    const now = Date.now();
    const counts = { tasks: 0, notes: 0, workouts: 0, fitnessLogs: 0, calendarEvents: 0 };

    // Upsert tasks by id (prevents duplicates)
    const allTasks = [
      ...(state.priorities || []).map((p) => ({ ...p, kind: "priority" })),
      ...((state.study && state.study.tasks) || []).map((t) => ({ ...t, kind: "study" })),
      ...((state.developer && state.developer.revisionQueue) || []).map((r) => ({ ...r, kind: "revision" }))
    ];
    for (const t of allTasks) {
      if (!t.id) continue;
      const r = await db.collection(COLLECTIONS.TASKS).updateOne(
        { userId: USER_ID, id: t.id },
        { $setOnInsert: { ...t, userId: USER_ID, migratedAt: now } },
        { upsert: true }
      );
      if (r.upsertedCount > 0) counts.tasks++;
    }

    for (const n of state.notes || []) {
      if (!n.id) continue;
      const r = await db.collection(COLLECTIONS.NOTES).updateOne(
        { userId: USER_ID, id: n.id },
        { $setOnInsert: { ...n, userId: USER_ID, migratedAt: now } },
        { upsert: true }
      );
      if (r.upsertedCount > 0) counts.notes++;
    }

    for (const w of (state.fitness && state.fitness.workouts) || []) {
      if (!w.id) continue;
      const r = await db.collection(COLLECTIONS.WORKOUTS).updateOne(
        { userId: USER_ID, id: w.id },
        { $setOnInsert: { ...w, userId: USER_ID, migratedAt: now } },
        { upsert: true }
      );
      if (r.upsertedCount > 0) counts.workouts++;
    }

    const fLogs = (state.fitness && state.fitness.dailyLogs) || {};
    for (const dKey of Object.keys(fLogs)) {
      const r = await db.collection(COLLECTIONS.FITNESS_LOGS).updateOne(
        { userId: USER_ID, date: dKey },
        { $setOnInsert: { ...fLogs[dKey], userId: USER_ID, date: dKey, migratedAt: now } },
        { upsert: true }
      );
      if (r.upsertedCount > 0) counts.fitnessLogs++;
    }

    for (const ev of state.calendarEvents || []) {
      if (!ev.id) continue;
      const r = await db.collection(COLLECTIONS.CALENDAR_EVENTS).updateOne(
        { userId: USER_ID, id: ev.id },
        { $setOnInsert: { ...ev, userId: USER_ID, migratedAt: now } },
        { upsert: true }
      );
      if (r.upsertedCount > 0) counts.calendarEvents++;
    }

    const verified = {
      tasks: await db.collection(COLLECTIONS.TASKS).countDocuments({ userId: USER_ID }),
      notes: await db.collection(COLLECTIONS.NOTES).countDocuments({ userId: USER_ID }),
      workouts: await db.collection(COLLECTIONS.WORKOUTS).countDocuments({ userId: USER_ID }),
      fitnessLogs: await db.collection(COLLECTIONS.FITNESS_LOGS).countDocuments({ userId: USER_ID }),
      calendarEvents: await db.collection(COLLECTIONS.CALENDAR_EVENTS).countDocuments({ userId: USER_ID })
    };

    return res.status(200).json({ ok: true, migrated: counts, verified });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
