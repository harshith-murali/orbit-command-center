/* Module 01: HOME — Main Command Center (Pure ES5) */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});
  ORBIT.modules = ORBIT.modules || {};

  function computeProductivityStreak(state) {
    var hist = state.productivityHistory || {};
    var today = ORBIT.utils.todayKey();
    var streak = 0;
    var start = (hist[today] && hist[today].tasksDone > 0) ? 0 : 1;
    var i;
    for (i = start; i < 90; i++) {
      var k = ORBIT.utils.shiftDayKey(i);
      if (hist[k] && (hist[k].tasksDone > 0 || hist[k].score >= 20)) {
        streak += 1;
      } else {
        break;
      }
    }
    return streak;
  }

  function render(state) {
    var u = ORBIT.utils;
    var now = new Date();
    var t = u.formatTime(now, state.settings.clock24h);
    var dateStr = u.formatDateDisplay(now);
    var greeting = u.greetingForHour(now.getHours()) + ", " + u.esc((state.settings.operatorName || "OPERATOR").toUpperCase());
    var prod = ORBIT.computeDailyProductivity(state);
    var today = u.todayKey();

    var lc = ORBIT.api.getLeetCodeSummary(state);
    var cf = state.developer.cache.codeforces;
    var gh = state.developer.cache.github;
    var apiStatus = ORBIT.api.getStatus();

    var f = state.focus;
    var focusRem = f.running && f.endTimeMs ? Math.max(0, f.endTimeMs - now.getTime()) : f.remainingMs;
    var focusLabel = f.mode === "focus" ? "FOCUS" : (f.mode === "short" ? "SHORT BREAK" : "LONG BREAK");

    var gymToday = state.fitness.dailyLogs[today] || { attended: false, workoutType: "", steps: 0, water: 0 };
    var prodStreak = computeProductivityStreak(state);
    var codingStreak = ORBIT.api.computeCodingStreak(ORBIT.api.getCombinedDailyActivity(state));

    // Today's priorities + study tasks preview
    var priorities = [];
    var i;
    for (i = 0; i < state.priorities.length; i++) {
      if (!state.priorities[i].date || state.priorities[i].date === today) {
        priorities.push(state.priorities[i]);
      }
    }

    var studyPending = [];
    var dsaDone = 0;
    var dsaTotal = 0;
    for (i = 0; i < state.study.tasks.length; i++) {
      var st = state.study.tasks[i];
      if (st.category === "Data Structures and Algorithms") {
        dsaTotal += 1;
        if (st.done) dsaDone += 1;
      }
      if (!st.done && studyPending.length < 4) {
        studyPending.push(st);
      }
    }

    var html = [];
    // Row 1: Clock Hero + Productivity Score + Focus Status
    html.push('<div class="row">');

    // Clock & Greeting (col-5)
    html.push('<div class="col-5"><div class="panel">');
    html.push('<div class="hero-greeting accent-text">' + greeting + '</div>');
    html.push('<div class="hero-clock" id="home-clock-hm">' + u.esc(t.hm) + '<span class="hero-seconds" id="home-clock-sec">:' + u.esc(t.sec) + u.esc(t.suffix) + '</span></div>');
    html.push('<div class="hero-date" id="home-date">' + u.esc(dateStr) + '</div>');
    html.push('<div class="mt-8 btn-group">');
    html.push('<button type="button" class="btn btn-sm btn-primary" data-jump="focus">Focus</button>');
    html.push('<button type="button" class="btn btn-sm" data-jump="study">+ Study</button>');
    html.push('<button type="button" class="btn btn-sm" data-jump="notes">Quick Note</button>');
    html.push('</div>');
    html.push('</div></div>');

    // Daily Productivity & Streaks (col-4)
    html.push('<div class="col-4"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Daily Productivity</h2><span class="panel-meta">SCORE</span></div>');
    html.push('<div class="clearfix">');
    html.push('<div class="left"><div class="kpi-value accent-text">' + prod.score + '%</div><div class="kpi-sub">Tasks ' + prod.doneItems + '/' + prod.totalItems + ' done</div></div>');
    html.push('<div class="right" style="text-align:right"><div class="kpi-value">' + prodStreak + 'd</div><div class="kpi-sub">Streak' + (codingStreak !== null ? ' · Code ' + codingStreak + 'd' : '') + '</div></div>');
    html.push('</div>');
    html.push('<div class="progress-track mt-12"><div class="progress-fill" style="width:' + prod.score + '%"></div></div>');
    html.push('<div class="kpi-sub mt-8">DSA: ' + dsaDone + '/' + dsaTotal + ' · Study Today: ' + prod.studyDone + '/' + prod.studyTotal + '</div>');
    html.push('</div></div>');

    // Focus & Gym Status (col-3)
    html.push('<div class="col-3"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Focus &amp; Gym</h2><span class="panel-meta">' + focusLabel + '</span></div>');
    html.push('<div class="kpi-value mono" id="home-focus-time">' + u.formatDurationMMSS(focusRem) + '</div>');
    html.push('<div class="kpi-sub">Sessions today: ' + prod.focusCount + ' · ' + (f.running ? 'ACTIVE' : 'PAUSED/IDLE') + '</div>');
    html.push('<div class="mt-8 clearfix">');
    html.push('<button type="button" class="btn btn-sm left" id="home-focus-toggle">' + (f.running ? 'Pause' : 'Start') + '</button>');
    html.push('<button type="button" class="btn btn-sm right" id="home-gym-toggle">' + (gymToday.attended ? 'GYM: IN' : 'GYM: OUT') + '</button>');
    html.push('</div>');
    html.push('<div class="kpi-sub mt-8">Steps: ' + (gymToday.steps || 0) + ' · Water: ' + (gymToday.water || 0) + '/' + state.settings.dailyWaterTarget + '</div>');
    html.push('</div></div>');

    html.push('</div>'); // end Row 1

    // Row 2: Daily Priorities + Developer Overview + Study Queue
    html.push('<div class="row">');

    // Daily Priorities (col-5)
    html.push('<div class="col-5"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Daily Priorities</h2><span class="panel-meta">' + prod.priDone + '/' + prod.priTotal + '</span></div>');
    html.push('<form id="home-pri-form" class="clearfix mb-8">');
    html.push('<div style="margin-right:76px;"><input type="text" class="input" id="home-pri-input" placeholder="Add priority for today..." maxlength="90"></div>');
    html.push('<button type="submit" class="btn btn-primary" style="float:right;margin-top:-40px;width:68px;">Add</button>');
    html.push('</form>');

    if (priorities.length === 0) {
      html.push('<div class="muted small">No priorities logged for today. Add top 1–3 objectives above.</div>');
    } else {
      for (i = 0; i < priorities.length; i++) {
        var p = priorities[i];
        html.push('<div class="task-row">');
        html.push('<button type="button" class="task-check-btn' + (p.done ? ' is-done' : '') + '" data-pri-toggle="' + u.esc(p.id) + '">' + (p.done ? 'X' : '&nbsp;') + '</button>');
        html.push('<div class="task-actions"><button type="button" class="btn btn-sm" data-pri-del="' + u.esc(p.id) + '">DEL</button></div>');
        html.push('<div class="task-body"><div class="task-title' + (p.done ? ' is-done' : '') + '">' + u.esc(p.text) + '</div></div>');
        html.push('</div>');
      }
    }
    html.push('</div></div>');

    // Developer Overview (col-4)
    html.push('<div class="col-4"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Developer Telemetry</h2><button type="button" class="btn btn-sm right" id="home-dev-refresh">Sync</button></div>');
    html.push('<table class="stat-strip">');

    // LeetCode row
    html.push('<tr><td><strong>LeetCode</strong><div class="small muted">' + u.esc(state.settings.lcUsername) + '</div></td>');
    if (lc.available) {
      html.push('<td style="text-align:right;"><strong class="mono accent-text">' + lc.totalSolved + '</strong><div class="small muted">E:' + (lc.easySolved !== null ? lc.easySolved : '-') + ' M:' + (lc.mediumSolved !== null ? lc.mediumSolved : '-') + ' H:' + (lc.hardSolved !== null ? lc.hardSolved : '-') + '</div></td></tr>');
    } else if (apiStatus.leetcode.loading) {
      html.push('<td style="text-align:right;"><span class="tag">SYNCING</span></td></tr>');
    } else {
      html.push('<td style="text-align:right;"><span class="tag tag-err">UNAVAILABLE</span></td></tr>');
    }

    // Codeforces row
    html.push('<tr><td><strong>Codeforces</strong><div class="small muted">' + u.esc(state.settings.cfHandle) + '</div></td>');
    if (cf && cf.ok && cf.profile) {
      html.push('<td style="text-align:right;"><strong class="mono">' + (cf.profile.rating !== null ? cf.profile.rating : 'UNRATED') + '</strong><div class="small muted">Max ' + (cf.profile.maxRating !== null ? cf.profile.maxRating : '-') + ' · ' + u.esc(cf.profile.rank) + '</div></td></tr>');
    } else if (apiStatus.codeforces.loading) {
      html.push('<td style="text-align:right;"><span class="tag">SYNCING</span></td></tr>');
    } else {
      html.push('<td style="text-align:right;"><span class="tag tag-err">UNAVAILABLE</span></td></tr>');
    }

    // GitHub row
    html.push('<tr><td><strong>GitHub</strong><div class="small muted">' + u.esc(state.settings.ghUsername) + '</div></td>');
    if (gh && gh.ok && gh.profile) {
      html.push('<td style="text-align:right;"><strong class="mono">' + gh.profile.publicRepos + ' repos</strong><div class="small muted">' + gh.stats.recentCommitsCount + ' public commits</div></td></tr>');
    } else if (apiStatus.github.loading) {
      html.push('<td style="text-align:right;"><span class="tag">SYNCING</span></td></tr>');
    } else {
      html.push('<td style="text-align:right;"><span class="tag tag-err">UNAVAILABLE</span></td></tr>');
    }

    html.push('</table>');
    html.push('<div class="mt-8"><button type="button" class="btn btn-sm" data-jump="developer">Open Developer View</button></div>');
    html.push('</div></div>');

    // Study Queue Today (col-3)
    html.push('<div class="col-3"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Study Queue</h2><span class="panel-meta">' + studyPending.length + ' OPEN</span></div>');
    if (studyPending.length === 0) {
      html.push('<div class="muted small">All study tasks clear. Add tasks in Study module.</div>');
    } else {
      for (i = 0; i < studyPending.length; i++) {
        var task = studyPending[i];
        html.push('<div class="task-row">');
        html.push('<button type="button" class="task-check-btn" data-study-done="' + u.esc(task.id) + '">&nbsp;</button>');
        html.push('<div class="task-body"><div class="task-title">' + u.esc(task.title) + '</div><div class="small muted">' + u.esc(task.category) + '</div></div>');
        html.push('</div>');
      }
    }
    html.push('<div class="mt-8"><button type="button" class="btn btn-sm" data-jump="study">Manage Study</button></div>');
    html.push('</div></div>');

    html.push('</div>'); // end Row 2
    return html.join("");
  }

  function bind(container, state) {
    var u = ORBIT.utils;
    var today = u.todayKey();

    var priForm = document.getElementById("home-pri-form");
    if (priForm) {
      priForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var input = document.getElementById("home-pri-input");
        var text = input ? input.value.replace(/^\s+|\s+$/g, "") : "";
        if (!text) return;
        state.priorities.unshift({
          id: u.uid("pri"),
          text: text,
          done: false,
          date: today
        });
        ORBIT.saveAndRender();
      });
    }

    var focusBtn = document.getElementById("home-focus-toggle");
    if (focusBtn) {
      focusBtn.addEventListener("click", function () {
        if (ORBIT.modules.focus && ORBIT.modules.focus.toggleRun) {
          ORBIT.modules.focus.toggleRun();
          ORBIT.saveAndRender();
        }
      });
    }

    var gymBtn = document.getElementById("home-gym-toggle");
    if (gymBtn) {
      gymBtn.addEventListener("click", function () {
        var log = state.fitness.dailyLogs[today] || { attended: false, workoutType: "General", steps: 0, water: 0 };
        log.attended = !log.attended;
        state.fitness.dailyLogs[today] = log;
        ORBIT.saveAndRender();
        ORBIT.showToast(log.attended ? "Gym attendance marked IN" : "Gym attendance marked OUT");
      });
    }

    var devRefresh = document.getElementById("home-dev-refresh");
    if (devRefresh) {
      devRefresh.addEventListener("click", function () {
        ORBIT.showToast("Syncing LeetCode, Codeforces, GitHub...");
        ORBIT.api.syncAll(true, function () {
          ORBIT.render();
        });
      });
    }

    container.addEventListener("click", function (e) {
      var el = e.target;
      var i;
      if (el.getAttribute("data-jump")) {
        ORBIT.navigate(el.getAttribute("data-jump"));
        return;
      }
      if (el.getAttribute("data-pri-toggle")) {
        var pid = el.getAttribute("data-pri-toggle");
        for (i = 0; i < state.priorities.length; i++) {
          if (state.priorities[i].id === pid) {
            state.priorities[i].done = !state.priorities[i].done;
            break;
          }
        }
        ORBIT.saveAndRender();
        return;
      }
      if (el.getAttribute("data-pri-del")) {
        var did = el.getAttribute("data-pri-del");
        state.priorities = state.priorities.filter(function (p) { return p.id !== did; });
        ORBIT.saveAndRender();
        return;
      }
      if (el.getAttribute("data-study-done")) {
        var sid = el.getAttribute("data-study-done");
        for (i = 0; i < state.study.tasks.length; i++) {
          if (state.study.tasks[i].id === sid) {
            state.study.tasks[i].done = true;
            state.study.tasks[i].completedAt = new Date().getTime();
            break;
          }
        }
        if (ORBIT.modules.study && ORBIT.modules.study.syncDailyHistory) {
          ORBIT.modules.study.syncDailyHistory(state);
        }
        ORBIT.saveAndRender();
      }
    });
  }

  function tick(now) {
    var t = ORBIT.utils.formatTime(now, ORBIT.state.settings.clock24h);
    var hm = document.getElementById("home-clock-hm");
    var dateEl = document.getElementById("home-date");
    var fEl = document.getElementById("home-focus-time");

    if (hm) {
      hm.innerHTML = ORBIT.utils.esc(t.hm) + '<span class="hero-seconds">:' + ORBIT.utils.esc(t.sec) + ORBIT.utils.esc(t.suffix) + '</span>';
    }
    if (dateEl) {
      dateEl.textContent = ORBIT.utils.formatDateDisplay(now);
    }
    if (fEl) {
      var f = ORBIT.state.focus;
      var rem = f.running && f.endTimeMs ? Math.max(0, f.endTimeMs - now.getTime()) : f.remainingMs;
      fEl.textContent = ORBIT.utils.formatDurationMMSS(rem);
    }
  }

  ORBIT.modules.home = {
    render: render,
    bind: bind,
    tick: tick
  };
})(window);
