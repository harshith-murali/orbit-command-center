/* Pure ES5 Developer API Integration, Caching & Aggregation */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});
  var CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes soft cache

  var statusMap = {
    leetcode: { loading: false, error: null },
    codeforces: { loading: false, error: null },
    github: { loading: false, error: null }
  };

  function isFresh(entry) {
    if (!entry || !entry.fetchedAt) return false;
    return (new Date().getTime() - entry.fetchedAt) < CACHE_TTL_MS;
  }

  function fetchProvider(provider, forceFresh, onDone) {
    var state = ORBIT.state;
    var s = state.settings;
    var url = "";

    if (provider === "leetcode") {
      url = "/api/leetcode?username=" + encodeURIComponent(s.lcUsername || "geekycoder11");
    } else if (provider === "codeforces") {
      url = "/api/codeforces?handle=" + encodeURIComponent(s.cfHandle || "harsha_codes11");
    } else if (provider === "github") {
      url = "/api/github?username=" + encodeURIComponent(s.ghUsername || "harshith-murali");
    } else {
      if (onDone) onDone(new Error("Unknown provider"));
      return;
    }

    if (forceFresh) {
      url += "&fresh=1";
    }

    statusMap[provider].loading = true;
    statusMap[provider].error = null;
    if (ORBIT.onApiStatusChange) ORBIT.onApiStatusChange();

    ORBIT.utils.xhrJson(url, function (err, data) {
      statusMap[provider].loading = false;
      if (err || !data || data.ok === false) {
        statusMap[provider].error = (err && err.message) ? err.message : "API unavailable";
      } else {
        statusMap[provider].error = null;
        state.developer.cache[provider] = data;
        ORBIT.storage.saveState(state);
      }
      if (ORBIT.onApiStatusChange) ORBIT.onApiStatusChange();
      if (onDone) onDone(err, data);
    });
  }

  function syncAll(forceFresh, onComplete) {
    var providers = ["leetcode", "codeforces", "github"];
    var pending = providers.length;
    var i;

    function doneOne() {
      pending -= 1;
      if (pending <= 0 && onComplete) {
        onComplete();
      }
    }

    for (i = 0; i < providers.length; i++) {
      (function (p) {
        var cached = ORBIT.state.developer.cache[p];
        if (!forceFresh && isFresh(cached)) {
          doneOne();
          return;
        }
        fetchProvider(p, forceFresh, doneOne);
      })(providers[i]);
    }
  }

  function getLeetCodeSummary(state) {
    var cache = state.developer.cache.leetcode;
    var manual = state.developer.manualLeetcode;

    if (manual && manual.enabled && manual.totalSolved !== null) {
      return {
        available: true,
        source: "manual",
        totalSolved: manual.totalSolved,
        easySolved: manual.easySolved,
        mediumSolved: manual.mediumSolved,
        hardSolved: manual.hardSolved,
        ranking: cache && cache.stats ? cache.stats.ranking : null,
        streak: cache && cache.stats ? cache.stats.streak : null,
        fetchedAt: manual.updatedAt,
        activityByDay: cache && cache.activityByDay ? cache.activityByDay : {},
        recentSubmissions: cache && cache.recentSubmissions ? cache.recentSubmissions : []
      };
    }

    if (cache && cache.ok && cache.stats) {
      return {
        available: true,
        source: "live",
        totalSolved: cache.stats.totalSolved,
        easySolved: cache.stats.easySolved,
        mediumSolved: cache.stats.mediumSolved,
        hardSolved: cache.stats.hardSolved,
        ranking: cache.stats.ranking,
        streak: cache.stats.streak,
        totalActiveDays: cache.stats.totalActiveDays,
        fetchedAt: cache.fetchedAt,
        activityByDay: cache.activityByDay || {},
        recentSubmissions: cache.recentSubmissions || []
      };
    }

    return {
      available: false,
      source: "unavailable",
      totalSolved: null,
      easySolved: null,
      mediumSolved: null,
      hardSolved: null,
      ranking: null,
      streak: null,
      fetchedAt: null,
      activityByDay: {},
      recentSubmissions: []
    };
  }

  function getCombinedDailyActivity(state) {
    var combined = {};
    var lc = state.developer.cache.leetcode;
    var cf = state.developer.cache.codeforces;
    var gh = state.developer.cache.github;

    function mergeMap(map) {
      var k;
      if (!map) return;
      for (k in map) {
        if (map.hasOwnProperty(k)) {
          combined[k] = (combined[k] || 0) + (Number(map[k]) || 0);
        }
      }
    }

    if (lc && lc.activityByDay) mergeMap(lc.activityByDay);
    if (cf && cf.activityByDay) mergeMap(cf.activityByDay);
    if (gh && gh.activityByDay) mergeMap(gh.activityByDay);

    return combined;
  }

  function computeCodingStreak(activityByDay) {
    var keys = Object.keys(activityByDay || {});
    if (keys.length === 0) return null;

    var streak = 0;
    var today = ORBIT.utils.todayKey();
    var startOffset = activityByDay[today] > 0 ? 0 : 1;
    var i;

    for (i = startOffset; i < 365; i++) {
      var dk = ORBIT.utils.shiftDayKey(i);
      if (activityByDay[dk] && activityByDay[dk] > 0) {
        streak += 1;
      } else {
        break;
      }
    }
    return streak;
  }

  function getSolvedToday(state) {
    var lc = state.developer.cache.leetcode;
    var cf = state.developer.cache.codeforces;
    var today = ORBIT.utils.todayKey();
    var hasAny = Boolean((lc && lc.ok) || (cf && cf.ok));
    if (!hasAny) return null;

    var count = 0;
    var seen = {};
    var i;

    if (lc && lc.recentSubmissions) {
      for (i = 0; i < lc.recentSubmissions.length; i++) {
        var r = lc.recentSubmissions[i];
        if (r.timestamp && ORBIT.utils.todayKey(new Date(r.timestamp)) === today) {
          if (!seen["lc-" + r.titleSlug]) {
            seen["lc-" + r.titleSlug] = true;
            count += 1;
          }
        }
      }
    }

    if (cf && cf.recentSubmissions) {
      for (i = 0; i < cf.recentSubmissions.length; i++) {
        var s = cf.recentSubmissions[i];
        if (s.verdict === "OK" && s.timestamp && ORBIT.utils.todayKey(new Date(s.timestamp)) === today) {
          var key = "cf-" + s.contestId + "-" + s.index;
          if (!seen[key]) {
            seen[key] = true;
            count += 1;
          }
        }
      }
    }

    return count;
  }

  function getStatus() {
    return statusMap;
  }

  ORBIT.api = {
    fetchProvider: fetchProvider,
    syncAll: syncAll,
    getLeetCodeSummary: getLeetCodeSummary,
    getCombinedDailyActivity: getCombinedDailyActivity,
    computeCodingStreak: computeCodingStreak,
    getSolvedToday: getSolvedToday,
    getStatus: getStatus
  };
})(window);
