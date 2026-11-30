/* Module 07: ANALYTICS — Lightweight CSS & SVG Personal Progress (Pure ES5) */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});
  ORBIT.modules = ORBIT.modules || {};

  function buildRatingMiniSvg(contests) {
    if (!contests || contests.length === 0) {
      return '<div class="muted small">Codeforces contest history unavailable.</div>';
    }
    var w = 420;
    var h = 110;
    var pad = 16;
    var minR = contests[0].newRating;
    var maxR = contests[0].newRating;
    var i;
    for (i = 0; i < contests.length; i++) {
      if (contests[i].newRating < minR) minR = contests[i].newRating;
      if (contests[i].newRating > maxR) maxR = contests[i].newRating;
    }
    if (maxR === minR) { maxR += 50; minR = Math.max(0, minR - 50); }
    var pts = [];
    for (i = 0; i < contests.length; i++) {
      var x = contests.length === 1 ? w / 2 : pad + (i / (contests.length - 1)) * (w - pad * 2);
      var y = pad + (h - pad * 2) - ((contests[i].newRating - minR) / (maxR - minR)) * (h - pad * 2);
      pts.push(x.toFixed(1) + "," + y.toFixed(1));
    }
    return '<div class="svg-wrap"><svg viewBox="0 0 ' + w + ' ' + h + '"><polyline fill="none" stroke-width="2" class="svg-accent" points="' + pts.join(" ") + '"/></svg></div>';
  }

  function render(state) {
    var u = ORBIT.utils;
    var prod = ORBIT.computeDailyProductivity(state);
    var lc = ORBIT.api.getLeetCodeSummary(state);
    var cf = state.developer.cache.codeforces;
    var gh = state.developer.cache.github;
    var weeklyFit = ORBIT.modules.fitness.getWeeklyFitnessStats(state);
    var i;

    var html = [];

    // Row 1: Daily Productivity (7d) + Weekly Study Task Completion
    html.push('<div class="row">');
    html.push('<div class="col-6"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Daily Productivity (7 Days)</h2><span class="panel-meta">TODAY ' + prod.score + '%</span></div>');
    for (i = 6; i >= 0; i--) {
      var dk = u.shiftDayKey(i);
      var ph = state.productivityHistory[dk];
      var sc = ph ? ph.score : 0;
      html.push('<div class="bar-row"><span class="bar-label">' + dk.slice(5) + '</span><span class="bar-val">' + sc + '%</span><div class="bar-track-wrap"><div class="progress-track"><div class="progress-fill" style="width:' + sc + '%"></div></div></div></div>');
    }
    html.push('</div></div>');

    html.push('<div class="col-6"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Weekly Study &amp; Focus</h2><span class="panel-meta">7 DAYS</span></div>');
    var studyMax = Math.max(1, state.settings.dailyStudyTarget || 4);
    for (i = 6; i >= 0; i--) {
      var sdk = u.shiftDayKey(i);
      var sh = state.study.dailyHistory[sdk];
      var scnt = sh ? sh.completed : 0;
      if (scnt > studyMax) studyMax = scnt;
    }
    for (i = 6; i >= 0; i--) {
      var sdk2 = u.shiftDayKey(i);
      var sh2 = state.study.dailyHistory[sdk2];
      var scnt2 = sh2 ? sh2.completed : 0;
      var foc = (state.focus.history && state.focus.history[sdk2]) ? state.focus.history[sdk2] : 0;
      var w = Math.round((scnt2 / studyMax) * 100);
      html.push('<div class="bar-row"><span class="bar-label">' + sdk2.slice(5) + '</span><span class="bar-val">' + scnt2 + 't / ' + foc + 'f</span><div class="bar-track-wrap"><div class="progress-track"><div class="progress-fill" style="width:' + w + '%"></div></div></div></div>');
    }
    html.push('</div></div>');
    html.push('</div>');

    // Row 2: LeetCode Progress + Codeforces Rating + GitHub Activity
    html.push('<div class="row">');
    html.push('<div class="col-4"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">LeetCode Progress</h2><span class="panel-meta">' + (lc.available ? lc.source.toUpperCase() : 'UNAVAILABLE') + '</span></div>');
    if (!lc.available) {
      html.push('<div class="tag tag-err">UNAVAILABLE</div>');
    } else {
      var tot = Math.max(1, lc.totalSolved || 1);
      var ePct = lc.easySolved !== null ? Math.round((lc.easySolved / tot) * 100) : 0;
      var mPct = lc.mediumSolved !== null ? Math.round((lc.mediumSolved / tot) * 100) : 0;
      var hPct = lc.hardSolved !== null ? Math.round((lc.hardSolved / tot) * 100) : 0;
      html.push('<div class="kpi-value accent-text">' + lc.totalSolved + ' <span class="small muted">SOLVED</span></div>');
      html.push('<div class="bar-row mt-8"><span class="bar-label">EASY</span><span class="bar-val">' + (lc.easySolved !== null ? lc.easySolved : '—') + '</span><div class="bar-track-wrap"><div class="progress-track"><div class="progress-fill" style="width:' + ePct + '%"></div></div></div></div>');
      html.push('<div class="bar-row"><span class="bar-label">MEDIUM</span><span class="bar-val">' + (lc.mediumSolved !== null ? lc.mediumSolved : '—') + '</span><div class="bar-track-wrap"><div class="progress-track"><div class="progress-fill" style="width:' + mPct + '%"></div></div></div></div>');
      html.push('<div class="bar-row"><span class="bar-label">HARD</span><span class="bar-val">' + (lc.hardSolved !== null ? lc.hardSolved : '—') + '</span><div class="bar-track-wrap"><div class="progress-track"><div class="progress-fill" style="width:' + hPct + '%"></div></div></div></div>');
    }
    html.push('</div></div>');

    html.push('<div class="col-4"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Codeforces Rating</h2><span class="panel-meta">' + (cf && cf.ok && cf.profile ? (cf.profile.rating || 'UNRATED') : 'N/A') + '</span></div>');
    if (cf && cf.ok) {
      html.push(buildRatingMiniSvg(cf.contests));
      html.push('<div class="small muted mt-8">Max: ' + (cf.profile.maxRating || '—') + ' · Contests: ' + cf.stats.contestsCount + '</div>');
    } else {
      html.push('<div class="tag tag-err">UNAVAILABLE</div>');
    }
    html.push('</div></div>');

    html.push('<div class="col-4"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">GitHub &amp; Gym Consistency</h2><span class="panel-meta">7 DAYS</span></div>');
    html.push('<div class="small muted mb-8">Gym Attendance (7d): <strong>' + weeklyFit.gymDays + '/7</strong> (' + weeklyFit.consistencyPct + '%)</div>');
    html.push('<div class="clearfix mb-12">');
    for (i = 6; i >= 0; i--) {
      var gdk = u.shiftDayKey(i);
      var gl = state.fitness.dailyLogs[gdk];
      var hit = gl && gl.attended;
      html.push('<span class="tag' + (hit ? ' tag-ok' : '') + '" style="margin-right:4px;">' + gdk.slice(8) + (hit ? ' IN' : ' -') + '</span>');
    }
    html.push('</div>');
    if (gh && gh.ok) {
      html.push('<div class="small muted">GitHub Public Repos: <strong class="mono">' + gh.profile.publicRepos + '</strong> · Recent Events: <strong class="mono">' + gh.stats.recentEventsCount + '</strong></div>');
    } else {
      html.push('<div class="small muted">GitHub Public Activity: <span class="tag tag-err">UNAVAILABLE</span></div>');
    }
    html.push('</div></div>');
    html.push('</div>');

    return html.join("");
  }

  ORBIT.modules.analytics = {
    render: render
  };
})(window);
