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
    const streaks = await db.collection(COLLECTIONS.STREAKS).find({ userId: USER_ID }).toArray();
    const activity = await db.collection(COLLECTIONS.DAILY_ACTIVITY).find({ userId: USER_ID }).sort({ date: -1 }).limit(120).toArray();
    return res.status(200).json({ ok: true, streaks, activity });
  }

  return res.status(405).json({ ok: false, error: "Method not allowed" });
};
