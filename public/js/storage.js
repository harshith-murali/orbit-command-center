/* Pure ES5 Persistence + MongoDB Sync Layer for ORBIT */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});
  var STORAGE_KEY = "orbit_state_v1";
  var API_KEY_STORAGE = "orbit_api_key_v1";
  var memoryFallback = null;
  var storageMode = "localStorage";
  var dbStatus = "LOCAL CACHE";
  var syncTimer = null;

  var DEFAULT_CATEGORIES = [
    "Data Structures and Algorithms",
    "Competitive Programming",
    "Operating Systems",
    "Computer Networks",
    "DBMS",
    "System Design",
    "Development",
    "AI/ML"
  ];

  function createDefaultState() {
    var today = ORBIT.utils.todayKey();
    return {
      version: 2,
      settings: {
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
      },
      priorities: [],
      study: {
        categories: DEFAULT_CATEGORIES.slice(0),
        tasks: [],
        dailyHistory: {}
      },
      developer: {
        cache: {
          leetcode: null,
          codeforces: null,
          github: null
        },
        manualLeetcode: {
          enabled: false,
          totalSolved: null,
          easySolved: null,
          mediumSolved: null,
          hardSolved: null,
          updatedAt: null
        },
        revisionQueue: []
      },
      calendarEvents: [],
      streaks: {},
      focus: {
        mode: "focus",
        running: false,
        endTimeMs: null,
        remainingMs: 25 * 60 * 1000,
        durationMs: 25 * 60 * 1000,
        sessionsCompletedToday: 0,
        sessionsDate: today,
        cycleCount: 0,
        history: {}
      },
      fitness: {
        dailyLogs: {},
        workouts: []
      },
      notes: [],
      productivityHistory: {}
    };
  }

  function mergeDefaults(target, defaults) {
    var key;
    if (!target || typeof target !== "object") {
      return ORBIT.utils.clone(defaults);
    }
    for (key in defaults) {
      if (defaults.hasOwnProperty(key)) {
        if (typeof target[key] === "undefined" || target[key] === null) {
          target[key] = ORBIT.utils.clone(defaults[key]);
        } else if (
          typeof defaults[key] === "object" &&
          !Array.isArray(defaults[key]) &&
          typeof target[key] === "object" &&
          !Array.isArray(target[key])
        ) {
          mergeDefaults(target[key], defaults[key]);
        }
      }
    }
    return target;
  }

  function getApiKey() {
    try {
      return global.localStorage.getItem(API_KEY_STORAGE) || "";
    } catch (e) {
      return "";
    }
  }

  function setApiKey(key) {
    try {
      if (key) global.localStorage.setItem(API_KEY_STORAGE, key);
      else global.localStorage.removeItem(API_KEY_STORAGE);
    } catch (e) {}
  }

  function authHeaders() {
    var k = getApiKey();
    return k ? { "X-Orbit-Key": k } : {};
  }

  function loadState() {
    var defaults = createDefaultState();
    var raw = null;
    try {
      raw = global.localStorage.getItem(STORAGE_KEY);
      storageMode = "localStorage";
    } catch (e) {
      storageMode = "memory";
      raw = memoryFallback;
    }
    if (!raw) return defaults;
    try {
      return mergeDefaults(JSON.parse(raw), defaults);
    } catch (e2) {
      return defaults;
    }
  }

  function saveState(state) {
    var serialized = JSON.stringify(state);
    try {
      global.localStorage.setItem(STORAGE_KEY, serialized);
      storageMode = "localStorage";
    } catch (e) {
      storageMode = "memory";
      memoryFallback = serialized;
    }
    scheduleCloudSync(state);
    return storageMode === "localStorage";
  }

  function scheduleCloudSync(state) {
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      syncToCloud(state);
    }, 800);
  }

  function syncToCloud(state, onDone) {
    ORBIT.utils.xhrRequest("PUT", "/api/state", { state: state }, authHeaders(), function (err, data, status) {
      if (err || !data || !data.ok) {
        if (status === 401) dbStatus = "AUTH REQUIRED";
        else if (status === 503) dbStatus = "DB UNCONFIGURED";
        else dbStatus = "LOCAL CACHE";
      } else {
        dbStatus = "MONGODB SYNCED";
      }
      var chip = document.getElementById("topbar-db");
      if (chip) chip.textContent = dbStatus;
      if (onDone) onDone(err, data);
    });
  }

  function loadFromCloud(onDone) {
    ORBIT.utils.xhrRequest("GET", "/api/state", null, authHeaders(), function (err, data, status) {
      if (err || !data || !data.ok || !data.data) {
        if (status === 401) dbStatus = "AUTH REQUIRED";
        else if (status === 503) dbStatus = "DB UNCONFIGURED";
        else dbStatus = "LOCAL CACHE";
        if (onDone) onDone(err, null);
        return;
      }
      dbStatus = "MONGODB SYNCED";
      var d = data.data;
      var cur = ORBIT.state || loadState();
      if (d.settings) mergeDefaults(d.settings, cur.settings);
      if (d.settings) cur.settings = d.settings;
      if (d.studyCategories && d.studyCategories.length) cur.study.categories = d.studyCategories;
      if (d.priorities) cur.priorities = d.priorities;
      if (d.studyTasks) cur.study.tasks = d.studyTasks;
      if (d.revisionQueue) cur.developer.revisionQueue = d.revisionQueue;
      if (d.notes) cur.notes = d.notes;
      if (d.workouts) cur.fitness.workouts = d.workouts;
      if (d.fitnessLogs) cur.fitness.dailyLogs = d.fitnessLogs;
      if (d.calendarEvents) cur.calendarEvents = d.calendarEvents;
      if (d.productivityHistory) cur.productivityHistory = d.productivityHistory;
      if (d.studyHistory) cur.study.dailyHistory = d.studyHistory;
      if (d.focusHistory) cur.focus.history = d.focusHistory;
      if (d.manualLeetcode) cur.developer.manualLeetcode = d.manualLeetcode;
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(cur));
      } catch (e) {}
      if (onDone) onDone(null, cur);
    });
  }

  function migrateToCloud(state, onDone) {
    ORBIT.utils.xhrRequest("POST", "/api/migrate", { state: state }, authHeaders(), function (err, data) {
      if (!err && data && data.ok) {
        dbStatus = "MONGODB SYNCED";
      }
      if (onDone) onDone(err, data);
    });
  }

  function exportJson(state) {
    var payload = ORBIT.utils.clone(state);
    payload.exportedAt = new Date().toISOString();
    return JSON.stringify(payload, null, 2);
  }

  function importJson(jsonText) {
    var parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Backup file is not a valid JSON object.");
    }
    if (!parsed.settings && !parsed.study && !parsed.notes && !parsed.fitness) {
      throw new Error("JSON does not look like an ORBIT backup.");
    }
    var merged = mergeDefaults(parsed, createDefaultState());
    saveState(merged);
    return merged;
  }

  function resetAll() {
    var fresh = createDefaultState();
    saveState(fresh);
    return fresh;
  }

  ORBIT.storage = {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_CATEGORIES: DEFAULT_CATEGORIES,
    createDefaultState: createDefaultState,
    loadState: loadState,
    saveState: saveState,
    syncToCloud: syncToCloud,
    loadFromCloud: loadFromCloud,
    migrateToCloud: migrateToCloud,
    exportJson: exportJson,
    importJson: importJson,
    resetAll: resetAll,
    getApiKey: getApiKey,
    setApiKey: setApiKey,
    authHeaders: authHeaders,
    getStorageMode: function () { return storageMode; },
    getDbStatus: function () { return dbStatus; }
  };
})(window);
