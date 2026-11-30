/* Module 04: FOCUS — Timestamp-Based Pomodoro Timer (Pure ES5) */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});
  ORBIT.modules = ORBIT.modules || {};

  var CIRCUMFERENCE = 2 * Math.PI * 92; // r = 92 => ~578.05

  function getModeMinutes(state, mode) {
    var s = state.settings;
    if (mode === "short") return s.shortBreakMinutes || 5;
    if (mode === "long") return s.longBreakMinutes || 15;
    return s.focusMinutes || 25;
  }

  function setMode(mode) {
    var state = ORBIT.state;
    var f = state.focus;
    var mins = getModeMinutes(state, mode);
    f.mode = mode;
    f.running = false;
    f.endTimeMs = null;
    f.durationMs = mins * 60 * 1000;
    f.remainingMs = f.durationMs;
  }

  function toggleRun() {
    var state = ORBIT.state;
    var f = state.focus;
    var now = new Date().getTime();
    if (f.running) {
      f.remainingMs = Math.max(0, (f.endTimeMs || now) - now);
      f.running = false;
      f.endTimeMs = null;
    } else {
      if (f.remainingMs <= 0) {
        f.remainingMs = f.durationMs || (getModeMinutes(state, f.mode) * 60 * 1000);
      }
      f.endTimeMs = now + f.remainingMs;
      f.running = true;
    }
    ORBIT.storage.saveState(state);
  }

  function resetTimer() {
    var state = ORBIT.state;
    setMode(state.focus.mode || "focus");
    ORBIT.storage.saveState(state);
  }

  function completeSession() {
    var state = ORBIT.state;
    var f = state.focus;
    var today = ORBIT.utils.todayKey();
    var targetCycle = state.settings.sessionsBeforeLong || 4;

    if (f.mode === "focus") {
      if (f.sessionsDate !== today) {
        f.sessionsDate = today;
        f.sessionsCompletedToday = 0;
      }
      f.sessionsCompletedToday += 1;
      f.history[today] = (f.history[today] || 0) + 1;
      f.cycleCount = (f.cycleCount || 0) + 1;

      if (f.cycleCount >= targetCycle) {
        f.cycleCount = 0;
        setMode("long");
        ORBIT.showToast("Focus complete. Long break ready (" + getModeMinutes(state, "long") + "m).");
      } else {
        setMode("short");
        ORBIT.showToast("Focus complete. Short break ready (" + getModeMinutes(state, "short") + "m).");
      }
    } else {
      setMode("focus");
      ORBIT.showToast("Break finished. Focus session ready.");
    }

    ORBIT.storage.saveState(state);
    if (ORBIT.getCurrentRoute() === "focus" || ORBIT.getCurrentRoute() === "home") {
      ORBIT.render();
    }
  }

  function computeRingOffset(f) {
    var total = f.durationMs || (25 * 60 * 1000);
    var rem = f.running && f.endTimeMs ? Math.max(0, f.endTimeMs - new Date().getTime()) : f.remainingMs;
    var progress = 1 - Math.max(0, Math.min(1, rem / total));
    return (CIRCUMFERENCE * (1 - progress)).toFixed(2);
  }

  function render(state) {
    var u = ORBIT.utils;
    var f = state.focus;
    var s = state.settings;
    var today = u.todayKey();
    var rem = f.running && f.endTimeMs ? Math.max(0, f.endTimeMs - new Date().getTime()) : f.remainingMs;
    var modeText = f.mode === "focus" ? "FOCUS SESSION" : (f.mode === "short" ? "SHORT BREAK" : "LONG BREAK");
    var offset = computeRingOffset(f);
    var sessionsToday = f.sessionsDate === today ? (f.sessionsCompletedToday || 0) : 0;
    var targetCycle = s.sessionsBeforeLong || 4;
    var i;

    var html = [];
    html.push('<div class="row">');

    // Left: Timer & Progress Ring
    html.push('<div class="col-7"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Pomodoro Engine</h2><span class="panel-meta">TIMESTAMP-SYNCED</span></div>');

    html.push('<div class="tab-bar" style="text-align:center;">');
    html.push('<button type="button" class="tab-btn' + (f.mode === "focus" ? ' is-active' : '') + '" data-focus-mode="focus">Focus (' + s.focusMinutes + 'm)</button>');
    html.push('<button type="button" class="tab-btn' + (f.mode === "short" ? ' is-active' : '') + '" data-focus-mode="short">Short (' + s.shortBreakMinutes + 'm)</button>');
    html.push('<button type="button" class="tab-btn' + (f.mode === "long" ? ' is-active' : '') + '" data-focus-mode="long">Long (' + s.longBreakMinutes + 'm)</button>');
    html.push('</div>');

    html.push('<div class="focus-stage">');
    html.push('<div class="focus-ring-wrap">');
    html.push('<svg width="220" height="220" viewBox="0 0 220 220">');
    html.push('<circle cx="110" cy="110" r="92" fill="none" stroke="#26262e" stroke-width="8"></circle>');
    html.push('<circle id="focus-ring-arc" cx="110" cy="110" r="92" fill="none" stroke-width="8" stroke-linecap="butt" class="svg-accent" stroke-dasharray="' + CIRCUMFERENCE.toFixed(2) + '" stroke-dashoffset="' + offset + '" transform="rotate(-90 110 110)"></circle>');
    html.push('</svg>');
    html.push('<div class="focus-ring-center">');
    html.push('<div class="focus-clock" id="focus-clock-display">' + u.formatDurationMMSS(rem) + '</div>');
    html.push('<div class="focus-mode-label" id="focus-mode-display">' + modeText + '</div>');
    html.push('</div></div>');

    html.push('<div class="btn-group">');
    html.push('<button type="button" class="btn btn-primary" id="focus-start-pause">' + (f.running ? 'Pause' : (rem < f.durationMs ? 'Resume' : 'Start')) + '</button>');
    html.push('<button type="button" class="btn" id="focus-reset">Reset</button>');
    html.push('<button type="button" class="btn" id="focus-complete">Complete Now</button>');
    html.push('</div>');

    // Cycle dots
    html.push('<div class="mt-8 small muted">Cycle Progress: ');
    for (i = 0; i < targetCycle; i++) {
      var filled = i < (f.cycleCount || 0);
      html.push('<span class="tag' + (filled ? ' accent-border accent-text' : '') + '" style="margin-right:4px;">' + (i + 1) + '</span>');
    }
    html.push(' · Today: <strong class="mono">' + sessionsToday + '</strong></div>');
    html.push('</div></div></div>');

    // Right: Custom Durations + Session History
    html.push('<div class="col-5">');
    html.push('<div class="panel mb-12">');
    html.push('<div class="panel-head"><h2 class="panel-title">Timer Calibration</h2><span class="panel-meta">MINUTES</span></div>');
    html.push('<form id="focus-config-form">');
    html.push('<div class="row">');
    html.push('<div class="col-4"><label class="field-label">Focus</label><input type="number" min="1" max="180" class="input" id="cfg-focus-m" value="' + s.focusMinutes + '"></div>');
    html.push('<div class="col-4"><label class="field-label">Short Brk</label><input type="number" min="1" max="60" class="input" id="cfg-short-m" value="' + s.shortBreakMinutes + '"></div>');
    html.push('<div class="col-4"><label class="field-label">Long Brk</label><input type="number" min="1" max="90" class="input" id="cfg-long-m" value="' + s.longBreakMinutes + '"></div>');
    html.push('</div>');
    html.push('<div class="mb-8"><label class="field-label">Sessions Before Long Break</label><input type="number" min="1" max="10" class="input" id="cfg-cycle-n" value="' + targetCycle + '"></div>');
    html.push('<button type="submit" class="btn btn-primary">Apply Durations</button>');
    html.push('</form></div>');

    html.push('<div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Focus History (7 Days)</h2><span class="panel-meta">SESSIONS</span></div>');
    for (i = 6; i >= 0; i--) {
      var dk = u.shiftDayKey(i);
      var cnt = (f.history && f.history[dk]) ? f.history[dk] : 0;
      var w = Math.min(100, Math.round((cnt / 6) * 100));
      html.push('<div class="bar-row"><span class="bar-label">' + dk.slice(5) + '</span><span class="bar-val">' + cnt + '</span><div class="bar-track-wrap"><div class="progress-track"><div class="progress-fill" style="width:' + w + '%"></div></div></div></div>');
    }
    html.push('</div>');
    html.push('</div>');

    html.push('</div>');
    return html.join("");
  }

  function bind(container, state) {
    var sp = document.getElementById("focus-start-pause");
    var rst = document.getElementById("focus-reset");
    var cmp = document.getElementById("focus-complete");
    var cfgForm = document.getElementById("focus-config-form");

    if (sp) {
      sp.addEventListener("click", function () {
        toggleRun();
        ORBIT.render();
      });
    }
    if (rst) {
      rst.addEventListener("click", function () {
        resetTimer();
        ORBIT.render();
      });
    }
    if (cmp) {
      cmp.addEventListener("click", function () {
        completeSession();
      });
    }
    if (cfgForm) {
      cfgForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var fm = Math.max(1, parseInt(document.getElementById("cfg-focus-m").value, 10) || 25);
        var sm = Math.max(1, parseInt(document.getElementById("cfg-short-m").value, 10) || 5);
        var lm = Math.max(1, parseInt(document.getElementById("cfg-long-m").value, 10) || 15);
        var cy = Math.max(1, parseInt(document.getElementById("cfg-cycle-n").value, 10) || 4);
        state.settings.focusMinutes = fm;
        state.settings.shortBreakMinutes = sm;
        state.settings.longBreakMinutes = lm;
        state.settings.sessionsBeforeLong = cy;
        if (!state.focus.running) {
          setMode(state.focus.mode || "focus");
        }
        ORBIT.saveAndRender();
        ORBIT.showToast("Pomodoro durations saved");
      });
    }

    container.addEventListener("click", function (e) {
      var mode = e.target.getAttribute("data-focus-mode");
      if (mode) {
        setMode(mode);
        ORBIT.saveAndRender();
      }
    });
  }

  function tick() {
    var f = ORBIT.state.focus;
    var rem = f.running && f.endTimeMs ? Math.max(0, f.endTimeMs - new Date().getTime()) : f.remainingMs;
    var disp = document.getElementById("focus-clock-display");
    var arc = document.getElementById("focus-ring-arc");
    if (disp) disp.textContent = ORBIT.utils.formatDurationMMSS(rem);
    if (arc) arc.setAttribute("stroke-dashoffset", computeRingOffset(f));
  }

  ORBIT.modules.focus = {
    render: render,
    bind: bind,
    tick: tick,
    toggleRun: toggleRun,
    completeSession: completeSession
  };
})(window);
