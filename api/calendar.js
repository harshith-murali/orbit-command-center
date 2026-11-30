const { getDb, COLLECTIONS } = require("./_lib/db");
const { authorizeRequest } = require("./_lib/auth");

const USER_ID = "default";
const VALID_CATEGORIES = ["Study", "Competitive programming", "Gym", "Development", "Personal"];

function parseBody(req) {
  if (!req.body) return {};
  return typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
}

function sanitizeEvent(raw) {
  const title = String(raw.title || "").trim().slice(0, 120);
  const date = String(raw.date || "").trim();
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return null;
  }
  const category = VALID_CATEGORIES.includes(raw.category) ? raw.category : "Personal";
  return {
    id: String(raw.id || ("ev_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 9999))),
    userId: USER_ID,
    title,
    date,
    startTime: String(raw.startTime || "09:00").slice(0, 10),
    endTime: String(raw.endTime || "10:00").slice(0, 10),
    category,
    description: String(raw.description || "").slice(0, 500),
    completed: Boolean(raw.completed),
    updatedAt: Date.now()
  };
}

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

  const col = db.collection(COLLECTIONS.CALENDAR_EVENTS);

  if (req.method === "GET") {
    const filter = { userId: USER_ID };
    if (req.query && req.query.date) {
      filter.date = String(req.query.date);
    } else if (req.query && req.query.month) {
      filter.date = { $regex: "^" + String(req.query.month).replace(/[^0-9-]/g, "") };
    }
    const events = await col.find(filter).sort({ date: 1, startTime: 1 }).toArray();
    return res.status(200).json({ ok: true, events });
  }

  if (req.method === "POST") {
    const ev = sanitizeEvent(parseBody(req));
    if (!ev) return res.status(400).json({ ok: false, error: "Title and YYYY-MM-DD date are required." });
    ev.createdAt = Date.now();
    await col.updateOne({ userId: USER_ID, id: ev.id }, { $set: ev }, { upsert: true });
    return res.status(201).json({ ok: true, event: ev });
  }

  if (req.method === "PUT") {
    const body = parseBody(req);
    if (!body.id) return res.status(400).json({ ok: false, error: "Event id is required." });
    const ev = sanitizeEvent(body);
    if (!ev) return res.status(400).json({ ok: false, error: "Invalid event fields." });
    await col.updateOne({ userId: USER_ID, id: ev.id }, { $set: ev }, { upsert: true });
    return res.status(200).json({ ok: true, event: ev });
  }

  if (req.method === "DELETE") {
    const id = (req.query && req.query.id) || parseBody(req).id;
    if (!id) return res.status(400).json({ ok: false, error: "Event id is required." });
    await col.deleteOne({ userId: USER_ID, id: String(id) });
    return res.status(200).json({ ok: true, deletedId: String(id) });
  }

  return res.status(405).json({ ok: false, error: "Method not allowed" });
};
