const { MongoClient } = require("mongodb");

const DB_NAME = process.env.MONGODB_DB || "orbit";

const COLLECTIONS = {
  USERS: "users",
  TASKS: "tasks",
  STUDY_SESSIONS: "study_sessions",
  CODING_STATISTICS: "coding_statistics",
  FITNESS_LOGS: "fitness_logs",
  WORKOUTS: "workouts",
  NOTES: "notes",
  POMODORO_SESSIONS: "pomodoro_sessions",
  DAILY_ACTIVITY: "daily_activity",
  GOALS: "goals",
  STREAKS: "streaks",
  CALENDAR_EVENTS: "calendar_events",
  SETTINGS: "settings"
};

let cachedClient = null;
let cachedDb = null;
let indexesReady = false;

async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    const err = new Error("MONGODB_URI is not configured");
    err.code = "NO_MONGODB_URI";
    throw err;
  }

  if (cachedDb && cachedClient) {
    return cachedDb;
  }

  const client = new MongoClient(uri, {
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 8000
  });
  await client.connect();
  const db = client.db(DB_NAME);

  cachedClient = client;
  cachedDb = db;

  if (!indexesReady) {
    await ensureIndexes(db);
    indexesReady = true;
  }

  return db;
}

async function ensureIndexes(db) {
  await Promise.all([
    db.collection(COLLECTIONS.USERS).createIndex({ userId: 1 }, { unique: true }),
    db.collection(COLLECTIONS.SETTINGS).createIndex({ userId: 1 }, { unique: true }),
    db.collection(COLLECTIONS.GOALS).createIndex({ userId: 1 }, { unique: true }),
    db.collection(COLLECTIONS.TASKS).createIndex({ userId: 1, id: 1 }, { unique: true }),
    db.collection(COLLECTIONS.NOTES).createIndex({ userId: 1, id: 1 }, { unique: true }),
    db.collection(COLLECTIONS.WORKOUTS).createIndex({ userId: 1, id: 1 }, { unique: true }),
    db.collection(COLLECTIONS.FITNESS_LOGS).createIndex({ userId: 1, date: 1 }, { unique: true }),
    db.collection(COLLECTIONS.CALENDAR_EVENTS).createIndex({ userId: 1, id: 1 }, { unique: true }),
    db.collection(COLLECTIONS.CALENDAR_EVENTS).createIndex({ userId: 1, date: 1 }),
    db.collection(COLLECTIONS.DAILY_ACTIVITY).createIndex({ userId: 1, date: 1 }, { unique: true }),
    db.collection(COLLECTIONS.STREAKS).createIndex({ userId: 1, key: 1 }, { unique: true }),
    db.collection(COLLECTIONS.CODING_STATISTICS).createIndex({ userId: 1, provider: 1 }, { unique: true }),
    db.collection(COLLECTIONS.POMODORO_SESSIONS).createIndex({ userId: 1, date: 1 }),
    db.collection(COLLECTIONS.STUDY_SESSIONS).createIndex({ userId: 1, date: 1 })
  ]);
}

async function closeDb() {
  if (cachedClient) {
    await cachedClient.close();
    cachedClient = null;
    cachedDb = null;
    indexesReady = false;
  }
}

module.exports = {
  COLLECTIONS,
  getDb,
  ensureIndexes,
  closeDb
};
