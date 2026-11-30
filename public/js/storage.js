/* Pure ES5 Safe Persistence Layer for ORBIT */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});
  var STORAGE_KEY = "orbit_state_v1";
  var memoryFallback = null;
  var storageMode = "localStorage";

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
      version: 1,
      settings: {
        operatorName: "Harshith",
        clock24h: false,
        theme: "dark",
        accent: "orange",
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
    if (!raw) {
      return defaults;
    }
    try {
      var parsed = JSON.parse(raw);
      return mergeDefaults(parsed, defaults);
    } catch (e2) {
      return defaults;
    }
  }

  function saveState(state) {
    var serialized = JSON.stringify(state);
    try {
      global.localStorage.setItem(STORAGE_KEY, serialized);
      storageMode = "localStorage";
      return true;
    } catch (e) {
      storageMode = "memory";
      memoryFallback = serialized;
      return false;
    }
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

  function getStorageMode() {
    return storageMode;
  }

  ORBIT.storage = {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_CATEGORIES: DEFAULT_CATEGORIES,
    createDefaultState: createDefaultState,
    loadState: loadState,
    saveState: saveState,
    exportJson: exportJson,
    importJson: importJson,
    resetAll: resetAll,
    getStorageMode: getStorageMode
  };
})(window);
