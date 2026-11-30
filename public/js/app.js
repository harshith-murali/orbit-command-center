/* Pure ES5 Application Controller, Router & Live Clock */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});
  ORBIT.modules = ORBIT.modules || {};

  var ROUTE_META = {
    home: "01 // COMMAND CENTER",
    study: "02 // ACADEMIC STUDY",
    developer: "03 // DEVELOPER TELEMETRY",
    focus: "04 // FOCUS TIMER",
    fitness: "05 // GYM & FITNESS",
    notes: "06 // QUICK CAPTURE",
    analytics: "07 // ANALYTICS",
    settings: "08 // SYSTEM CONFIG"
  };

  var currentRoute = "home";
  var toastTimer = null;
  var clockInterval = null;

  function applyThemeAndAccent() {
    var s = ORBIT.state.settings;
    var body = document.body;
    var themeClass = s.theme === "light" ? "theme-light" : "theme-dark";
    var accentClass = "accent-" + (s.accent || "orange");
    body.className = themeClass + " " + accentClass;
  }

  function showToast(msg) {
    var el = document.getElementById("orbit-toast");
    if (!el) return;
    el.textContent = msg;
    el.className = "orbit-toast is-visible";
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.className = "orbit-toast";
    }, 2600);
  }

  function computeDailyProductivity(state) {
    var today = ORBIT.utils.todayKey();
    var priorities = state.priorities || [];
    var priDone = 0;
    var priToday = 0;
    var i;

    for (i = 0; i < priorities.length; i++) {
      if (!priorities[i].date || priorities[i].date === today) {
        priToday += 1;
        if (priorities[i].done) priDone += 1;
      }
    }

    var tasks = state.study.tasks || [];
    var studyTodayTotal = 0;
    var studyTodayDone = 0;
    for (i = 0; i < tasks.length; i++) {
      var t = tasks[i];
      if (!t.targetDate || t.targetDate === today) {
        studyTodayTotal += 1;
        if (t.done) studyTodayDone += 1;
      }
    }

    var totalItems = priToday + studyTodayTotal;
    var doneItems = priDone + studyTodayDone;

    // Focus & Fitness bonus contribution (up to 100%)
    var focusCount = state.focus.sessionsDate === today ? (state.focus.sessionsCompletedToday || 0) : 0;
    var gymLog = state.fitness.dailyLogs[today];
    var gymDone = gymLog && gymLog.attended ? 1 : 0;

    var taskTarget = Math.max(1, state.settings.dailyTaskTarget || 5);
    var taskRatio = Math.min(1, doneItems / Math.max(totalItems, taskTarget));
    var focusRatio = Math.min(1, focusCount / 4);
    var score = Math.round((taskRatio * 65) + (focusRatio * 20) + (gymDone * 15));

    // Persist snapshot for Analytics history
    state.productivityHistory[today] = {
      score: score,
      tasksDone: doneItems,
      tasksTotal: totalItems
    };

    return {
      score: score,
      doneItems: doneItems,
      totalItems: totalItems,
      studyDone: studyTodayDone,
      studyTotal: studyTodayTotal,
      priDone: priDone,
      priTotal: priToday,
      focusCount: focusCount,
      gymDone: gymDone === 1
    };
  }

  function syncFocusDayRollover() {
    var f = ORBIT.state.focus;
    var today = ORBIT.utils.todayKey();
    if (f.sessionsDate !== today) {
      f.sessionsDate = today;
      f.sessionsCompletedToday = 0;
    }
  }

  function tickFocusBackground() {
    var f = ORBIT.state.focus;
    syncFocusDayRollover();
    if (!f.running || !f.endTimeMs) return;

    var now = new Date().getTime();
    var left = f.endTimeMs - now;
    if (left <= 0) {
      if (ORBIT.modules.focus && ORBIT.modules.focus.completeSession) {
        ORBIT.modules.focus.completeSession();
      }
    } else {
      f.remainingMs = left;
    }
  }

  function updateClockAndLiveDisplays() {
    var now = new Date();
    var s = ORBIT.state.settings;
    var t = ORBIT.utils.formatTime(now, s.clock24h);
    var dStr = ORBIT.utils.formatDateDisplay(now);

    var topClock = document.getElementById("topbar-clock");
    var topDate = document.getElementById("topbar-date");
    if (topClock) topClock.textContent = t.full;
    if (topDate) topDate.textContent = dStr;

    tickFocusBackground();

    // Update nav focus pill
    var f = ORBIT.state.focus;
    var led = document.getElementById("nav-focus-led");
    var mini = document.getElementById("nav-focus-mini");
    if (led && mini) {
      if (f.running) {
        led.className = f.mode === "focus" ? "status-led is-running" : "status-led is-break";
        mini.textContent = ORBIT.utils.formatDurationMMSS(f.remainingMs);
      } else {
        led.className = "status-led";
        mini.textContent = f.mode === "focus" ? "IDLE" : "BRK";
      }
    }

    // Lightweight live tick hooks without rebuilding DOM
    if (currentRoute === "home" && ORBIT.modules.home && ORBIT.modules.home.tick) {
      ORBIT.modules.home.tick(now);
    } else if (currentRoute === "focus" && ORBIT.modules.focus && ORBIT.modules.focus.tick) {
      ORBIT.modules.focus.tick();
    }
  }

  function updateNetworkIndicator() {
    var el = document.getElementById("topbar-net");
    if (!el) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      el.textContent = "OFFLINE";
    } else {
      el.textContent = ORBIT.storage.getStorageMode() === "memory" ? "MEM-ONLY" : "ONLINE";
    }
  }

  function navigate(route) {
    if (!ROUTE_META[route]) route = "home";
    currentRoute = route;
    if (global.location.hash !== "#" + route) {
      global.location.hash = "#" + route;
    }
    render();
  }

  function render() {
    var view = document.getElementById("orbit-view");
    var tag = document.getElementById("topbar-module");
    var navBtns = document.querySelectorAll(".nav-btn");
    var i;

    applyThemeAndAccent();
    updateNetworkIndicator();
    computeDailyProductivity(ORBIT.state);

    for (i = 0; i < navBtns.length; i++) {
      var btn = navBtns[i];
      var r = btn.getAttribute("data-route");
      btn.className = r === currentRoute ? "nav-btn is-active" : "nav-btn";
    }

    if (tag) {
      tag.textContent = ROUTE_META[currentRoute] || "ORBIT";
    }

    var mod = ORBIT.modules[currentRoute];
    if (view && mod && mod.render) {
      view.innerHTML = mod.render(ORBIT.state);
      if (mod.bind) {
        mod.bind(view, ORBIT.state);
      }
    }
    updateClockAndLiveDisplays();
  }

  function saveAndRender() {
    computeDailyProductivity(ORBIT.state);
    ORBIT.storage.saveState(ORBIT.state);
    render();
  }

  function init() {
    ORBIT.state = ORBIT.storage.loadState();
    applyThemeAndAccent();

    // Bind navigation clicks
    var nav = document.getElementById("orbit-nav");
    if (nav) {
      nav.addEventListener("click", function (e) {
        var target = e.target;
        while (target && target !== nav) {
          if (target.getAttribute && target.getAttribute("data-route")) {
            navigate(target.getAttribute("data-route"));
            return;
          }
          target = target.parentNode;
        }
      });
    }

    // Hash routing support
    global.addEventListener("hashchange", function () {
      var h = (global.location.hash || "").replace("#", "");
      if (ROUTE_META[h] && h !== currentRoute) {
        currentRoute = h;
        render();
      }
    });

    var initialHash = (global.location.hash || "").replace("#", "");
    if (ROUTE_META[initialHash]) {
      currentRoute = initialHash;
    }

    ORBIT.onApiStatusChange = function () {
      if (currentRoute === "home" || currentRoute === "developer" || currentRoute === "analytics") {
        render();
      }
    };

    render();

    // Start 1-second clock + timestamp-based timer loop
    if (clockInterval) clearInterval(clockInterval);
    clockInterval = setInterval(updateClockAndLiveDisplays, 1000);

    // Non-blocking background sync of developer profiles (uses 10-min cache)
    ORBIT.api.syncAll(false);
  }

  ORBIT.navigate = navigate;
  ORBIT.render = render;
  ORBIT.saveAndRender = saveAndRender;
  ORBIT.showToast = showToast;
  ORBIT.computeDailyProductivity = computeDailyProductivity;
  ORBIT.getCurrentRoute = function () { return currentRoute; };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
