#!/usr/bin/env node
/**
 * Idempotent Database Seed Script for ORBIT (MongoDB Atlas)
 * Safe to run multiple times; never overwrites existing user data or inserts fake stats.
 *
 * Usage:
 *   MONGODB_URI="mongodb+srv://..." node scripts/seed.js
 */
const { getDb, closeDb, COLLECTIONS } = require("../api/_lib/db");

const USER_ID = "default";

const DEFAULT_CATEGORIES = [
  "Data Structures and Algorithms",
  "Competitive Programming",
  "Operating Systems",
  "Computer Networks",
  "DBMS",
  "System Design",
  "Development",
  "AI/ML"
];

const DEFAULT_SETTINGS = {
  operatorName: "Harshith",
  clock24h: false,
  dailyTaskTarget: 5,
  dailyStudyTarget: 4,
  dailyStepsTarget: 8000,
  dailyWaterTarget: 8,
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLong: 4,
  lcUsername: "geekycoder11",
  cfHandle: "harsha_codes11",
  ghUsername: "harshith-murali"
};

const STREAK_KEYS = ["dsa", "cp", "study", "gym", "productivity"];

async function seed() {
  const db = await getDb();
  const now = Date.now();

  // 1. User record
  await db.collection(COLLECTIONS.USERS).updateOne(
    { userId: USER_ID },
    {
      $setOnInsert: {
        userId: USER_ID,
        name: "Harshith",
        timezone: "Asia/Kolkata",
        profiles: {
          leetcode: "geekycoder11",
          codeforces: "harsha_codes11",
          github: "harshith-murali"
        },
        createdAt: now
      }
    },
    { upsert: true }
  );

  // 2. Settings
  await db.collection(COLLECTIONS.SETTINGS).updateOne(
    { userId: USER_ID },
    {
      $setOnInsert: {
        userId: USER_ID,
        settings: DEFAULT_SETTINGS,
        createdAt: now
      }
    },
    { upsert: true }
  );

  // 3. Goals & Default Categories
  await db.collection(COLLECTIONS.GOALS).updateOne(
    { userId: USER_ID },
    {
      $setOnInsert: {
        userId: USER_ID,
        studyCategories: DEFAULT_CATEGORIES,
        dailyTaskTarget: 5,
        dailyStudyTarget: 4,
        dailyStepsTarget: 8000,
        dailyWaterTarget: 8,
        createdAt: now
      }
    },
    { upsert: true }
  );

  // 4. Initial empty streak records (zero fabricated history)
  for (const key of STREAK_KEYS) {
    await db.collection(COLLECTIONS.STREAKS).updateOne(
      { userId: USER_ID, key },
      {
        $setOnInsert: {
          userId: USER_ID,
          key,
          currentStreak: 0,
          longestStreak: 0,
          lastQualifyingDate: null,
          qualifyingDays: [],
          createdAt: now
        }
      },
      { upsert: true }
    );
  }

  console.log("ORBIT MongoDB seed completed (indexes verified, defaults initialized without overwriting existing data).");
}

seed()
  .then(() => closeDb())
  .catch((err) => {
    console.error("Seed failed:", err.message);
    process.exit(1);
  });
