/* Pure ES5 Streak Tracking Engine & Contribution Heatmap (Asia/Kolkata) */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});

  function buildStreakStats(qualifyingMap, totalDaysWindow) {
    var u = ORBIT.utils;
    var today = u.todayKey();
    var yesterday = u.shiftDayKey(1);

    // Collect sorted ascending qualifying dates (deduplicated per day)
    var days = Object.keys(qualifyingMap || {}).filter(function (k) {
      return Boolean(qualifyingMap[k]);
    }).sort();

    if (days.length === 0) {
      return {
        currentStreak: 0,
        longestStreak: 0,
        lastQualifyingDate: null,
        weeklyCount: 0,
        monthlyCount: 0,
        qualifyingMap: qualifyingMap || {}
      };
    }

    // Longest streak across all recorded qualifying days
    var longest = 1;
    var run = 1;
    var i;
    for (i = 1; i < days.length; i++) {
      var prevMs = Date.parse(days[i - 1] + "T00:00:00Z");
      var curMs = Date.parse(days[i] + "T00:00:00Z");
      var diffDays = Math.round((curMs - prevMs) / 86400000);
      if (diffDays === 1) {
        run += 1;
        if (run > longest) longest = run;
      } else if (diffDays > 1) {
        run = 1;
      }
    }

    // Current streak (must include today or yesterday in Asia/Kolkata)
    var current = 0;
    var startOffset = qualifyingMap[today] ? 0 : (qualifyingMap[yesterday] ? 1 : -1);
    if (startOffset !== -1) {
      for (i = startOffset; i < 3650; i++) {
        var dk = u.shiftDayKey(i);
        if (qualifyingMap[dk]) {
          current += 1;
        } else {
          break;
        }
      }
    }

    // Weekly (7d) and Monthly (30d) counts
    var weekly = 0;
    var monthly = 0;
    for (i = 0; i < (totalDaysWindow || 30); i++) {
      var wdk = u.shiftDayKey(i);
      if (qualifyingMap[wdk]) {
        if (i < 7) weekly += 1;
        if (i < 30) monthly += 1;
      }
    }

    return {
      currentStreak: current,
      longestStreak: longest,
      lastQualifyingDate: days[days.length - 1],
      weeklyCount: weekly,
      monthlyCount: monthly,
      qualifyingMap: qualifyingMap
    };
  }

  function computeAllStreaks(state) {
    var u = ORBIT.utils;
    var dsaMap = {};
    var cpMap = {};
    var studyMap = {};
    var gymMap = {};
    var prodMap = {};
    var i;

    // 1. Study tasks completed -> DSA, CP, Study
    var tasks = (state.study && state.study.tasks) || [];
    var studyCountByDay = {};
    for (i = 0; i < tasks.length; i++) {
      var t = tasks[i];
      if (t.done && t.completedAt) {
        var dk = u.todayKey(new Date(t.completedAt));
        studyCountByDay[dk] = (studyCountByDay[dk] || 0) + 1;
        if (t.category === "Data Structures and Algorithms") dsaMap[dk] = true;
        if (t.category === "Competitive Programming") cpMap[dk] = true;
      }
    }

    // Also include real fetched LeetCode / Codeforces daily activity when available
    var lc = state.developer && state.developer.cache && state.developer.cache.leetcode;
    if (lc && lc.activityByDay) {
      var lcK;
      for (lcK in lc.activityByDay) {
        if (lc.activityByDay.hasOwnProperty(lcK) && lc.activityByDay[lcK] > 0) {
          dsaMap[lcK] = true;
        }
      }
    }
    var cf = state.developer && state.developer.cache && state.developer.cache.codeforces;
    if (cf && cf.activityByDay) {
      var cfK;
      for (cfK in cf.activityByDay) {
        if (cf.activityByDay.hasOwnProperty(cfK) && cf.activityByDay[cfK] > 0) {
          cpMap[cfK] = true;
        }
      }
    }

    // Study consistency: >= 1 study task completed (or >= dailyStudyTarget if >0)
    var studyHist = (state.study && state.study.dailyHistory) || {};
    var shK;
    for (shK in studyHist) {
      if (studyHist.hasOwnProperty(shK) && studyHist[shK] && studyHist[shK].completed > 0) {
        studyMap[shK] = true;
      }
    }
    for (shK in studyCountByDay) {
      if (studyCountByDay.hasOwnProperty(shK) && studyCountByDay[shK] > 0) {
        studyMap[shK] = true;
      }
    }

    // Gym attendance
    var fLogs = (state.fitness && state.fitness.dailyLogs) || {};
    var fK;
    for (fK in fLogs) {
      if (fLogs.hasOwnProperty(fK) && fLogs[fK] && fLogs[fK].attended) {
        gymMap[fK] = true;
      }
    }

    // Overall productivity: score >= 40 or tasksDone >= 1
    var pHist = state.productivityHistory || {};
    var pK;
    for (pK in pHist) {
      if (pHist.hasOwnProperty(pK) && pHist[pK] && (pHist[pK].score >= 40 || pHist[pK].tasksDone >= 1)) {
        prodMap[pK] = true;
      }
    }

    var result = {
      dsa: buildStreakStats(dsaMap, 30),
      cp: buildStreakStats(cpMap, 30),
      study: buildStreakStats(studyMap, 30),
      gym: buildStreakStats(gymMap, 30),
      productivity: buildStreakStats(prodMap, 30)
    };

    state.streaks = {
      dsa: { currentStreak: result.dsa.currentStreak, longestStreak: result.dsa.longestStreak, lastQualifyingDate: result.dsa.lastQualifyingDate },
      cp: { currentStreak: result.cp.currentStreak, longestStreak: result.cp.longestStreak, lastQualifyingDate: result.cp.lastQualifyingDate },
      study: { currentStreak: result.study.currentStreak, longestStreak: result.study.longestStreak, lastQualifyingDate: result.study.lastQualifyingDate },
      gym: { currentStreak: result.gym.currentStreak, longestStreak: result.gym.longestStreak, lastQualifyingDate: result.gym.lastQualifyingDate },
      productivity: { currentStreak: result.productivity.currentStreak, longestStreak: result.productivity.longestStreak, lastQualifyingDate: result.productivity.lastQualifyingDate }
    };

    return result;
  }

  function renderHeatmapHtml(state, weeksCount) {
    var u = ORBIT.utils;
    var streaks = computeAllStreaks(state);
    var weeks = weeksCount || 12;
    var totalDays = weeks * 7;
    var rows = [[], [], [], [], [], [], []]; // Sun..Sat rows
    var i;

    for (i = totalDays - 1; i >= 0; i--) {
      var dk = u.shiftDayKey(i);
      var count = 0;
      if (streaks.dsa.qualifyingMap[dk]) count += 1;
      if (streaks.cp.qualifyingMap[dk]) count += 1;
      if (streaks.study.qualifyingMap[dk]) count += 1;
      if (streaks.gym.qualifyingMap[dk]) count += 1;
      if (streaks.productivity.qualifyingMap[dk]) count += 1;

      var lvl = "";
      if (count === 1) lvl = " hm-lvl-1";
      else if (count === 2) lvl = " hm-lvl-2";
      else if (count === 3) lvl = " hm-lvl-3";
      else if (count >= 4) lvl = " hm-lvl-4";

      var rowIdx = (totalDays - 1 - i) % 7;
      rows[rowIdx].push('<td class="hm-cell' + lvl + '" title="' + dk + ': ' + count + ' goals"></td>');
    }

    var out = ['<div class="heatmap-wrap"><table class="heatmap-grid">'];
    for (i = 0; i < 7; i++) {
      out.push('<tr>' + rows[i].join("") + '</tr>');
    }
    out.push('</table></div>');
    return out.join("");
  }

  ORBIT.streaks = {
    computeAllStreaks: computeAllStreaks,
    renderHeatmapHtml: renderHeatmapHtml
  };
})(window);
