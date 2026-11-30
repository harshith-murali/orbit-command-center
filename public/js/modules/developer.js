/* Module 03: DEVELOPER — Live Coding Statistics & Profiles (Pure ES5) */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});
  ORBIT.modules = ORBIT.modules || {};

  var activeTab = "overview";

  function buildRatingSvg(contests) {
    if (!contests || contests.length === 0) {
      return '<div class="muted small">No contest rating history available yet.</div>';
    }
    var w = 620;
    var h = 150;
    var padL = 38;
    var padR = 14;
    var padT = 14;
    var padB = 22;
    var minR = contests[0].newRating;
    var maxR = contests[0].newRating;
    var i;

    for (i = 0; i < contests.length; i++) {
      if (contests[i].newRating < minR) minR = contests[i].newRating;
      if (contests[i].newRating > maxR) maxR = contests[i].newRating;
    }
    if (maxR === minR) {
      maxR += 100;
      minR = Math.max(0, minR - 100);
    } else {
      minR = Math.max(0, minR - 50);
      maxR += 50;
    }

    var pts = [];
    var circles = [];
    var spanX = w - padL - padR;
    var spanY = h - padT - padB;

    for (i = 0; i < contests.length; i++) {
      var x = contests.length === 1 ? (padL + spanX / 2) : (padL + (i / (contests.length - 1)) * spanX);
      var y = padT + spanY - ((contests[i].newRating - minR) / (maxR - minR)) * spanY;
      pts.push(x.toFixed(1) + "," + y.toFixed(1));
      circles.push('<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.5" class="svg-accent-fill"></circle>');
    }

    var svg = [];
    svg.push('<div class="svg-wrap"><svg viewBox="0 0 ' + w + ' ' + h + '">');
    svg.push('<line x1="' + padL + '" y1="' + padT + '" x2="' + (w - padR) + '" y2="' + padT + '" stroke="#2c2c34" stroke-width="1"/>');
    svg.push('<line x1="' + padL + '" y1="' + (h - padB) + '" x2="' + (w - padR) + '" y2="' + (h - padB) + '" stroke="#2c2c34" stroke-width="1"/>');
    svg.push('<text x="4" y="' + (padT + 8) + '" fill="#8b8b95" font-size="10" font-family="Menlo, monospace">' + maxR + '</text>');
    svg.push('<text x="4" y="' + (h - padB) + '" fill="#8b8b95" font-size="10" font-family="Menlo, monospace">' + minR + '</text>');
    svg.push('<polyline fill="none" stroke-width="2" class="svg-accent" points="' + pts.join(" ") + '"/>');
    svg.push(circles.join(""));
    svg.push('</svg></div>');
    return svg.join("");
  }

  function renderOverview(state) {
    var u = ORBIT.utils;
    var lc = ORBIT.api.getLeetCodeSummary(state);
    var cf = state.developer.cache.codeforces;
    var gh = state.developer.cache.github;
    var status = ORBIT.api.getStatus();
    var combined = ORBIT.api.getCombinedDailyActivity(state);
    var solvedToday = ORBIT.api.getSolvedToday(state);
    var streak = ORBIT.api.computeCodingStreak(combined);
    var revQueue = state.developer.revisionQueue || [];
    var revPending = 0;
    var i;
    for (i = 0; i < revQueue.length; i++) {
      if (!revQueue[i].done) revPending += 1;
    }

    var html = [];
    html.push('<div class="row">');

    // LeetCode Card
    html.push('<div class="col-4"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">LeetCode (' + u.esc(state.settings.lcUsername) + ')</h2><span class="panel-meta">' + (lc.available ? lc.source.toUpperCase() : (status.leetcode.loading ? 'SYNCING' : 'ERROR')) + '</span></div>');
    if (lc.available) {
      html.push('<div class="kpi-value accent-text">' + lc.totalSolved + '</div>');
      html.push('<div class="kpi-sub">Easy ' + (lc.easySolved !== null ? lc.easySolved : '—') + ' · Medium ' + (lc.mediumSolved !== null ? lc.mediumSolved : '—') + ' · Hard ' + (lc.hardSolved !== null ? lc.hardSolved : '—') + '</div>');
      html.push('<div class="small muted mt-8">Updated: ' + u.formatTimestampShort(lc.fetchedAt) + '</div>');
    } else {
      html.push('<div class="tag tag-err">UNAVAILABLE</div>');
      html.push('<div class="small muted mt-8">' + u.esc(status.leetcode.error || 'No cached data. Use Refresh or Manual Fallback in LeetCode tab.') + '</div>');
    }
    html.push('</div></div>');

    // Codeforces Card
    html.push('<div class="col-4"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Codeforces (' + u.esc(state.settings.cfHandle) + ')</h2><span class="panel-meta">' + (cf && cf.ok ? 'LIVE' : (status.codeforces.loading ? 'SYNCING' : 'ERROR')) + '</span></div>');
    if (cf && cf.ok && cf.profile) {
      html.push('<div class="kpi-value">' + (cf.profile.rating !== null ? cf.profile.rating : 'UNRATED') + '</div>');
      html.push('<div class="kpi-sub">Max: ' + (cf.profile.maxRating !== null ? cf.profile.maxRating : '—') + ' · ' + u.esc(cf.profile.rank) + ' · Contests: ' + cf.stats.contestsCount + '</div>');
      html.push('<div class="small muted mt-8">Solved: ' + cf.stats.problemsSolved + ' · Updated: ' + u.formatTimestampShort(cf.fetchedAt) + '</div>');
    } else {
      html.push('<div class="tag tag-err">UNAVAILABLE</div>');
      html.push('<div class="small muted mt-8">' + u.esc(status.codeforces.error || 'Waiting for Codeforces API.') + '</div>');
    }
    html.push('</div></div>');

    // GitHub Card
    html.push('<div class="col-4"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">GitHub (' + u.esc(state.settings.ghUsername) + ')</h2><span class="panel-meta">' + (gh && gh.ok ? 'PUBLIC' : (status.github.loading ? 'SYNCING' : 'ERROR')) + '</span></div>');
    if (gh && gh.ok && gh.profile) {
      html.push('<div class="kpi-value">' + gh.profile.publicRepos + ' <span class="small muted">REPOS</span></div>');
      html.push('<div class="kpi-sub">Recent public events: ' + gh.stats.recentEventsCount + ' · Commits: ' + gh.stats.recentCommitsCount + '</div>');
      html.push('<div class="small muted mt-8">Updated: ' + u.formatTimestampShort(gh.fetchedAt) + '</div>');
    } else {
      html.push('<div class="tag tag-err">UNAVAILABLE</div>');
      html.push('<div class="small muted mt-8">' + u.esc(status.github.error || 'Waiting for GitHub REST API.') + '</div>');
    }
    html.push('</div></div>');
    html.push('</div>');

    // Second row: Today/Streak/Revision + Weekly Coding Activity
    html.push('<div class="row">');
    html.push('<div class="col-6"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Coding Cadence</h2><span class="panel-meta">REAL DATA ONLY</span></div>');
    html.push('<table class="stat-strip">');
    html.push('<tr><td>Solved Today (LC + CF)</td><td style="text-align:right;" class="mono"><strong>' + (solvedToday !== null ? solvedToday : 'UNAVAILABLE') + '</strong></td></tr>');
    html.push('<tr><td>Daily Coding Streak</td><td style="text-align:right;" class="mono"><strong>' + (streak !== null ? streak + ' days' : 'UNAVAILABLE') + '</strong></td></tr>');
    html.push('<tr><td>Revision Queue</td><td style="text-align:right;" class="mono"><strong>' + revPending + ' pending / ' + revQueue.length + ' total</strong></td></tr>');
    html.push('</table>');
    html.push('<div class="panel-head mt-12"><h2 class="panel-title">Weekly Coding Activity</h2><span class="panel-meta">7 DAYS</span></div>');
    var maxAct = 1;
    for (i = 6; i >= 0; i--) {
      var dkey = u.shiftDayKey(i);
      if ((combined[dkey] || 0) > maxAct) maxAct = combined[dkey];
    }
    for (i = 6; i >= 0; i--) {
      var dkey2 = u.shiftDayKey(i);
      var val = combined[dkey2] || 0;
      var pct = Math.round((val / maxAct) * 100);
      html.push('<div class="bar-row"><span class="bar-label">' + dkey2.slice(5) + '</span><span class="bar-val">' + val + '</span><div class="bar-track-wrap"><div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div></div></div>');
    }
    html.push('</div></div>');

    // Unified Recent Activity Feed
    html.push('<div class="col-6"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Recent Coding Activity</h2><span class="panel-meta">LIVE FEED</span></div>');
    var feed = [];
    if (lc.recentSubmissions) {
      for (i = 0; i < Math.min(5, lc.recentSubmissions.length); i++) {
        feed.push({ ts: lc.recentSubmissions[i].timestamp, src: "LC", text: lc.recentSubmissions[i].title, status: "AC" });
      }
    }
    if (cf && cf.recentSubmissions) {
      for (i = 0; i < Math.min(5, cf.recentSubmissions.length); i++) {
        var cs = cf.recentSubmissions[i];
        feed.push({ ts: cs.timestamp, src: "CF", text: (cs.contestId || "") + cs.index + " " + cs.name, status: cs.verdict });
      }
    }
    if (gh && gh.recentEvents) {
      for (i = 0; i < Math.min(5, gh.recentEvents.length); i++) {
        var ge = gh.recentEvents[i];
        feed.push({ ts: new Date(ge.createdAt).getTime(), src: "GH", text: ge.type.replace("Event", "") + " · " + ge.repo, status: ge.commitCount ? ge.commitCount + "c" : "PUB" });
      }
    }
    feed.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    if (feed.length === 0) {
      html.push('<div class="muted small">No recent coding events loaded yet.</div>');
    } else {
      html.push('<table class="data-table"><tbody>');
      for (i = 0; i < Math.min(10, feed.length); i++) {
        var item = feed[i];
        html.push('<tr><td><span class="tag">' + item.src + '</span></td><td>' + u.esc(item.text) + '</td><td class="mono small">' + u.esc(item.status) + '</td><td class="mono small muted">' + u.formatTimestampShort(item.ts) + '</td></tr>');
      }
      html.push('</tbody></table>');
    }
    html.push('</div></div>');
    html.push('</div>');

    return html.join("");
  }

  function renderLeetCode(state) {
    var u = ORBIT.utils;
    var lc = ORBIT.api.getLeetCodeSummary(state);
    var manual = state.developer.manualLeetcode;
    var status = ORBIT.api.getStatus().leetcode;
    var i;

    var html = [];
    html.push('<div class="row">');
    html.push('<div class="col-7"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">LeetCode Profile · ' + u.esc(state.settings.lcUsername) + '</h2><button type="button" class="btn btn-sm right" data-refresh-provider="leetcode">Refresh LC</button></div>');

    if (lc.available) {
      html.push('<div class="row">');
      html.push('<div class="col-3"><div class="kpi-value accent-text">' + lc.totalSolved + '</div><div class="kpi-sub">TOTAL</div></div>');
      html.push('<div class="col-3"><div class="kpi-value">' + (lc.easySolved !== null ? lc.easySolved : '—') + '</div><div class="kpi-sub">EASY</div></div>');
      html.push('<div class="col-3"><div class="kpi-value">' + (lc.mediumSolved !== null ? lc.mediumSolved : '—') + '</div><div class="kpi-sub">MEDIUM</div></div>');
      html.push('<div class="col-3"><div class="kpi-value">' + (lc.hardSolved !== null ? lc.hardSolved : '—') + '</div><div class="kpi-sub">HARD</div></div>');
      html.push('</div>');
      html.push('<div class="small muted">Source: ' + u.esc(lc.source.toUpperCase()) + ' · Ranking: ' + (lc.ranking || '—') + ' · Streak: ' + (lc.streak !== null ? lc.streak + 'd' : '—') + ' · Updated: ' + u.formatTimestampShort(lc.fetchedAt) + '</div>');
    } else {
      html.push('<div class="tag tag-err">UNAVAILABLE</div> <span class="small muted">' + u.esc(status.error || 'Could not reach LeetCode public stats.') + '</span>');
    }

    html.push('<div class="panel-head mt-12"><h2 class="panel-title">Recent Accepted Submissions</h2><span class="panel-meta">' + lc.recentSubmissions.length + ' ITEMS</span></div>');
    if (lc.recentSubmissions.length === 0) {
      html.push('<div class="muted small">No recent submissions available.</div>');
    } else {
      html.push('<table class="data-table"><thead><tr><th>Problem</th><th>Accepted At</th></tr></thead><tbody>');
      for (i = 0; i < lc.recentSubmissions.length; i++) {
        var r = lc.recentSubmissions[i];
        html.push('<tr><td><a href="' + u.esc(r.url) + '" target="_blank" style="color:inherit;">' + u.esc(r.title) + '</a></td><td class="mono small muted">' + u.formatTimestampShort(r.timestamp) + '</td></tr>');
      }
      html.push('</tbody></table>');
    }
    html.push('</div></div>');

    // Manual Fallback Panel
    html.push('<div class="col-5"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Manual Fallback Override</h2><span class="panel-meta">' + (manual.enabled ? 'ACTIVE' : 'OFF') + '</span></div>');
    html.push('<div class="small muted mb-8">Use manual statistics only if LeetCode blocks public queries. Never mixes with live zeros.</div>');
    html.push('<form id="lc-manual-form">');
    html.push('<div class="mb-8"><label class="field-label">Total Solved</label><input type="number" class="input" id="lc-m-total" value="' + (manual.totalSolved !== null ? manual.totalSolved : '') + '"></div>');
    html.push('<div class="row">');
    html.push('<div class="col-4"><label class="field-label">Easy</label><input type="number" class="input" id="lc-m-easy" value="' + (manual.easySolved !== null ? manual.easySolved : '') + '"></div>');
    html.push('<div class="col-4"><label class="field-label">Medium</label><input type="number" class="input" id="lc-m-med" value="' + (manual.mediumSolved !== null ? manual.mediumSolved : '') + '"></div>');
    html.push('<div class="col-4"><label class="field-label">Hard</label><input type="number" class="input" id="lc-m-hard" value="' + (manual.hardSolved !== null ? manual.hardSolved : '') + '"></div>');
    html.push('</div>');
    html.push('<div class="btn-group mt-8">');
    html.push('<button type="submit" class="btn btn-primary">Save Manual Override</button>');
    html.push('<button type="button" class="btn" id="lc-manual-disable">Use Live API</button>');
    html.push('</div>');
    html.push('</form>');
    html.push('</div></div>');
    html.push('</div>');

    return html.join("");
  }

  function renderCodeforces(state) {
    var u = ORBIT.utils;
    var cf = state.developer.cache.codeforces;
    var status = ORBIT.api.getStatus().codeforces;
    var i;

    var html = [];
    html.push('<div class="row"><div class="col-12"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Codeforces · ' + u.esc(state.settings.cfHandle) + '</h2><button type="button" class="btn btn-sm right" data-refresh-provider="codeforces">Refresh CF</button></div>');

    if (!cf || !cf.ok) {
      html.push('<div class="tag tag-err">UNAVAILABLE</div> <span class="small muted">' + u.esc(status.error || 'Codeforces data unavailable.') + '</span>');
      html.push('</div></div></div>');
      return html.join("");
    }

    var p = cf.profile;
    html.push('<div class="row">');
    html.push('<div class="col-3"><div class="kpi-value accent-text">' + (p.rating !== null ? p.rating : 'UNRATED') + '</div><div class="kpi-sub">CURRENT RATING (' + u.esc(p.rank) + ')</div></div>');
    html.push('<div class="col-3"><div class="kpi-value">' + (p.maxRating !== null ? p.maxRating : '—') + '</div><div class="kpi-sub">MAX RATING (' + u.esc(p.maxRank) + ')</div></div>');
    html.push('<div class="col-3"><div class="kpi-value">' + cf.stats.problemsSolved + '</div><div class="kpi-sub">PROBLEMS SOLVED (LAST 500 SUBS)</div></div>');
    html.push('<div class="col-3"><div class="kpi-value">' + cf.stats.contestsCount + '</div><div class="kpi-sub">CONTESTS · UPDATED ' + u.formatTimestampShort(cf.fetchedAt) + '</div></div>');
    html.push('</div>');

    html.push('<div class="panel-head mt-8"><h2 class="panel-title">Rating Progression</h2><span class="panel-meta">' + cf.contests.length + ' CONTESTS</span></div>');
    html.push(buildRatingSvg(cf.contests));
    html.push('</div></div></div>');

    // Contests + Recent Submissions
    html.push('<div class="row">');
    html.push('<div class="col-6"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Contest History</h2><span class="panel-meta">LATEST FIRST</span></div>');
    if (cf.contests.length === 0) {
      html.push('<div class="muted small">No rated contests yet.</div>');
    } else {
      html.push('<table class="data-table"><thead><tr><th>Contest</th><th>Rank</th><th>Rating</th><th>Delta</th></tr></thead><tbody>');
      for (i = cf.contests.length - 1; i >= Math.max(0, cf.contests.length - 12); i--) {
        var c = cf.contests[i];
        var sign = c.delta >= 0 ? "+" : "";
        html.push('<tr><td>' + u.esc(c.contestName) + '</td><td class="mono">' + c.rank + '</td><td class="mono">' + c.newRating + '</td><td class="mono ' + (c.delta >= 0 ? 'accent-text' : 'muted') + '">' + sign + c.delta + '</td></tr>');
      }
      html.push('</tbody></table>');
    }
    html.push('</div></div>');

    html.push('<div class="col-6"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Recent Submissions</h2><span class="panel-meta">LATEST 15</span></div>');
    if (cf.recentSubmissions.length === 0) {
      html.push('<div class="muted small">No submissions found.</div>');
    } else {
      html.push('<table class="data-table"><thead><tr><th>Problem</th><th>Verdict</th><th>When</th></tr></thead><tbody>');
      for (i = 0; i < Math.min(15, cf.recentSubmissions.length); i++) {
        var s = cf.recentSubmissions[i];
        var vCls = s.verdict === "OK" ? "tag tag-ok" : "tag";
        html.push('<tr><td>' + u.esc((s.contestId || '') + s.index + ' ' + s.name) + '</td><td><span class="' + vCls + '">' + u.esc(s.verdict) + '</span></td><td class="mono small muted">' + u.formatTimestampShort(s.timestamp) + '</td></tr>');
      }
      html.push('</tbody></table>');
    }
    html.push('</div></div>');
    html.push('</div>');

    return html.join("");
  }

  function renderGitHub(state) {
    var u = ORBIT.utils;
    var gh = state.developer.cache.github;
    var status = ORBIT.api.getStatus().github;
    var i;

    var html = [];
    html.push('<div class="row"><div class="col-12"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">GitHub · ' + u.esc(state.settings.ghUsername) + '</h2><button type="button" class="btn btn-sm right" data-refresh-provider="github">Refresh GitHub</button></div>');
    if (!gh || !gh.ok) {
      html.push('<div class="tag tag-err">UNAVAILABLE</div> <span class="small muted">' + u.esc(status.error || 'GitHub data unavailable.') + '</span>');
      html.push('</div></div></div>');
      return html.join("");
    }
    var p = gh.profile;
    html.push('<div class="row">');
    html.push('<div class="col-3"><div class="kpi-value accent-text">' + p.publicRepos + '</div><div class="kpi-sub">PUBLIC REPOSITORIES</div></div>');
    html.push('<div class="col-3"><div class="kpi-value">' + gh.stats.recentCommitsCount + '</div><div class="kpi-sub">RECENT PUBLIC COMMITS</div></div>');
    html.push('<div class="col-3"><div class="kpi-value">' + p.followers + ' / ' + p.following + '</div><div class="kpi-sub">FOLLOWERS / FOLLOWING</div></div>');
    html.push('<div class="col-3"><div class="kpi-sub">' + u.esc(gh.scopeNote || 'Public API only') + '</div><div class="small muted">Updated: ' + u.formatTimestampShort(gh.fetchedAt) + '</div></div>');
    html.push('</div>');
    html.push('</div></div></div>');

    html.push('<div class="row">');
    html.push('<div class="col-7"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Public Repositories</h2><span class="panel-meta">' + gh.repos.length + ' SHOWN</span></div>');
    html.push('<table class="data-table"><thead><tr><th>Repository</th><th>Lang</th><th>Stars</th><th>Pushed</th></tr></thead><tbody>');
    for (i = 0; i < Math.min(12, gh.repos.length); i++) {
      var r = gh.repos[i];
      html.push('<tr><td><a href="' + u.esc(r.htmlUrl) + '" target="_blank" style="color:inherit;"><strong>' + u.esc(r.name) + '</strong></a><div class="small muted">' + u.esc(r.description) + '</div></td><td class="mono small">' + u.esc(r.language) + '</td><td class="mono">' + r.stars + '</td><td class="mono small muted">' + u.esc((r.pushedAt || '').slice(0, 10)) + '</td></tr>');
    }
    html.push('</tbody></table></div></div>');

    html.push('<div class="col-5"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Recent Public Events</h2><span class="panel-meta">' + gh.recentEvents.length + ' EVENTS</span></div>');
    if (gh.recentEvents.length === 0) {
      html.push('<div class="muted small">No recent public GitHub events.</div>');
    } else {
      html.push('<table class="data-table"><tbody>');
      for (i = 0; i < Math.min(12, gh.recentEvents.length); i++) {
        var ev = gh.recentEvents[i];
        html.push('<tr><td><span class="tag">' + u.esc(ev.type.replace("Event", "")) + '</span></td><td><div>' + u.esc(ev.repo) + '</div><div class="small muted">' + u.esc(ev.message || ev.ref || '') + '</div></td><td class="mono small muted">' + u.esc((ev.createdAt || '').slice(0, 10)) + '</td></tr>');
      }
      html.push('</tbody></table>');
    }
    html.push('</div></div>');
    html.push('</div>');

    return html.join("");
  }

  function renderRevisionQueue(state) {
    var u = ORBIT.utils;
    var q = state.developer.revisionQueue || [];
    var i;
    var html = [];
    html.push('<div class="row">');
    html.push('<div class="col-5"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Add to Revision Queue</h2></div>');
    html.push('<form id="rev-add-form">');
    html.push('<div class="mb-8"><label class="field-label">Problem Title</label><input type="text" class="input" id="rev-title" placeholder="e.g., LRU Cache / Tree DP"></div>');
    html.push('<div class="row"><div class="col-6"><label class="field-label">Platform</label><select class="select" id="rev-platform"><option value="LeetCode">LeetCode</option><option value="Codeforces">Codeforces</option><option value="Other">Other</option></select></div>');
    html.push('<div class="col-6"><label class="field-label">Difficulty</label><select class="select" id="rev-diff"><option value="Medium">Medium</option><option value="Hard">Hard</option><option value="Easy">Easy</option></select></div></div>');
    html.push('<div class="mb-8"><label class="field-label">Notes / Key Pattern</label><input type="text" class="input" id="rev-note" placeholder="Sliding window, monotonic stack..."></div>');
    html.push('<button type="submit" class="btn btn-primary">Queue Problem</button>');
    html.push('</form></div></div>');

    html.push('<div class="col-7"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Revision Queue</h2><span class="panel-meta">' + q.length + ' ITEMS</span></div>');
    if (q.length === 0) {
      html.push('<div class="muted small">Revision queue is empty. Add tricky problems to revisit later.</div>');
    } else {
      for (i = 0; i < q.length; i++) {
        var item = q[i];
        html.push('<div class="task-row">');
        html.push('<button type="button" class="task-check-btn' + (item.done ? ' is-done' : '') + '" data-rev-toggle="' + u.esc(item.id) + '">' + (item.done ? 'X' : '&nbsp;') + '</button>');
        html.push('<div class="task-actions"><button type="button" class="btn btn-sm" data-rev-del="' + u.esc(item.id) + '">DEL</button></div>');
        html.push('<div class="task-body"><div class="task-title' + (item.done ? ' is-done' : '') + '">' + u.esc(item.title) + ' <span class="tag">' + u.esc(item.platform) + '</span> <span class="tag">' + u.esc(item.difficulty) + '</span></div>');
        if (item.note) html.push('<div class="small muted">' + u.esc(item.note) + '</div>');
        html.push('</div></div>');
      }
    }
    html.push('</div></div>');
    html.push('</div>');
    return html.join("");
  }

  function render(state) {
    var html = [];
    html.push('<div class="tab-bar clearfix">');
    html.push('<button type="button" class="tab-btn' + (activeTab === "overview" ? ' is-active' : '') + '" data-dev-tab="overview">Overview</button>');
    html.push('<button type="button" class="tab-btn' + (activeTab === "leetcode" ? ' is-active' : '') + '" data-dev-tab="leetcode">LeetCode</button>');
    html.push('<button type="button" class="tab-btn' + (activeTab === "codeforces" ? ' is-active' : '') + '" data-dev-tab="codeforces">Codeforces</button>');
    html.push('<button type="button" class="tab-btn' + (activeTab === "github" ? ' is-active' : '') + '" data-dev-tab="github">GitHub</button>');
    html.push('<button type="button" class="tab-btn' + (activeTab === "revision" ? ' is-active' : '') + '" data-dev-tab="revision">Revision Queue</button>');
    html.push('<button type="button" class="btn btn-sm btn-primary right" id="dev-sync-all">Refresh All</button>');
    html.push('</div>');

    if (activeTab === "overview") html.push(renderOverview(state));
    else if (activeTab === "leetcode") html.push(renderLeetCode(state));
    else if (activeTab === "codeforces") html.push(renderCodeforces(state));
    else if (activeTab === "github") html.push(renderGitHub(state));
    else if (activeTab === "revision") html.push(renderRevisionQueue(state));

    return html.join("");
  }

  function bind(container, state) {
    var u = ORBIT.utils;

    var syncAllBtn = document.getElementById("dev-sync-all");
    if (syncAllBtn) {
      syncAllBtn.addEventListener("click", function () {
        ORBIT.showToast("Refreshing developer APIs...");
        ORBIT.api.syncAll(true, function () {
          ORBIT.render();
          ORBIT.showToast("Developer stats updated");
        });
      });
    }

    var lcForm = document.getElementById("lc-manual-form");
    if (lcForm) {
      lcForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var tot = u.numOrNull(document.getElementById("lc-m-total").value);
        if (tot === null) {
          ORBIT.showToast("Enter Total Solved count");
          return;
        }
        state.developer.manualLeetcode = {
          enabled: true,
          totalSolved: tot,
          easySolved: u.numOrNull(document.getElementById("lc-m-easy").value),
          mediumSolved: u.numOrNull(document.getElementById("lc-m-med").value),
          hardSolved: u.numOrNull(document.getElementById("lc-m-hard").value),
          updatedAt: new Date().getTime()
        };
        ORBIT.saveAndRender();
        ORBIT.showToast("Manual LeetCode fallback active");
      });
    }

    var lcDisable = document.getElementById("lc-manual-disable");
    if (lcDisable) {
      lcDisable.addEventListener("click", function () {
        state.developer.manualLeetcode.enabled = false;
        ORBIT.saveAndRender();
        ORBIT.api.fetchProvider("leetcode", true);
      });
    }

    var revForm = document.getElementById("rev-add-form");
    if (revForm) {
      revForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var title = document.getElementById("rev-title").value.replace(/^\s+|\s+$/g, "");
        if (!title) return;
        state.developer.revisionQueue.unshift({
          id: u.uid("rev"),
          title: title,
          platform: document.getElementById("rev-platform").value,
          difficulty: document.getElementById("rev-diff").value,
          note: document.getElementById("rev-note").value.replace(/^\s+|\s+$/g, ""),
          done: false,
          createdAt: new Date().getTime()
        });
        ORBIT.saveAndRender();
      });
    }

    container.addEventListener("click", function (e) {
      var el = e.target;
      var i;
      if (el.getAttribute("data-dev-tab")) {
        activeTab = el.getAttribute("data-dev-tab");
        ORBIT.render();
        return;
      }
      if (el.getAttribute("data-refresh-provider")) {
        var prov = el.getAttribute("data-refresh-provider");
        ORBIT.showToast("Refreshing " + prov + "...");
        ORBIT.api.fetchProvider(prov, true, function () {
          ORBIT.render();
        });
        return;
      }
      if (el.getAttribute("data-rev-toggle")) {
        var rid = el.getAttribute("data-rev-toggle");
        for (i = 0; i < state.developer.revisionQueue.length; i++) {
          if (state.developer.revisionQueue[i].id === rid) {
            state.developer.revisionQueue[i].done = !state.developer.revisionQueue[i].done;
            break;
          }
        }
        ORBIT.saveAndRender();
        return;
      }
      if (el.getAttribute("data-rev-del")) {
        var rdid = el.getAttribute("data-rev-del");
        state.developer.revisionQueue = state.developer.revisionQueue.filter(function (x) { return x.id !== rdid; });
        ORBIT.saveAndRender();
      }
    });
  }

  ORBIT.modules.developer = {
    render: render,
    bind: bind
  };
})(window);
