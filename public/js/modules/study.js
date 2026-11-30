/* Module 02: STUDY — Academic Productivity (Pure ES5) */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});
  ORBIT.modules = ORBIT.modules || {};

  var selectedCategory = "ALL";
  var editingTaskId = null;

  function syncDailyHistory(state) {
    var today = ORBIT.utils.todayKey();
    var tasks = state.study.tasks || [];
    var doneToday = 0;
    var i;

    for (i = 0; i < tasks.length; i++) {
      var t = tasks[i];
      if (t.done && t.completedAt && ORBIT.utils.todayKey(new Date(t.completedAt)) === today) {
        doneToday += 1;
      }
    }
    state.study.dailyHistory[today] = {
      completed: doneToday,
      target: state.settings.dailyStudyTarget || 4
    };
  }

  function render(state) {
    var u = ORBIT.utils;
    var today = u.todayKey();
    var cats = state.study.categories || [];
    var tasks = state.study.tasks || [];
    var dailyTarget = state.settings.dailyStudyTarget || 4;
    var i;

    syncDailyHistory(state);

    var totalTasks = tasks.length;
    var totalDone = 0;
    var todayDone = 0;
    var catCounts = {};

    for (i = 0; i < cats.length; i++) {
      catCounts[cats[i]] = { total: 0, done: 0 };
    }

    for (i = 0; i < tasks.length; i++) {
      var t = tasks[i];
      if (t.done) totalDone += 1;
      if (t.done && t.completedAt && u.todayKey(new Date(t.completedAt)) === today) {
        todayDone += 1;
      }
      if (!catCounts[t.category]) catCounts[t.category] = { total: 0, done: 0 };
      catCounts[t.category].total += 1;
      if (t.done) catCounts[t.category].done += 1;
    }

    var overallPct = totalTasks > 0 ? Math.round((totalDone / totalTasks) * 100) : 0;
    var targetPct = Math.min(100, Math.round((todayDone / Math.max(1, dailyTarget)) * 100));

    var filtered = [];
    for (i = 0; i < tasks.length; i++) {
      if (selectedCategory === "ALL" || tasks[i].category === selectedCategory) {
        filtered.push(tasks[i]);
      }
    }

    var html = [];

    // Summary Strip
    html.push('<div class="row">');
    html.push('<div class="col-4"><div class="panel"><div class="panel-head"><h2 class="panel-title">Daily Study Target</h2><span class="panel-meta">' + todayDone + ' / ' + dailyTarget + '</span></div>');
    html.push('<div class="kpi-value accent-text">' + targetPct + '%</div>');
    html.push('<div class="progress-track mt-8"><div class="progress-fill" style="width:' + targetPct + '%"></div></div>');
    html.push('<div class="mt-8 clearfix"><span class="small muted left">Daily target:</span><div class="right"><button type="button" class="btn btn-sm" id="study-target-dec">-</button> <strong class="mono">' + dailyTarget + '</strong> <button type="button" class="btn btn-sm" id="study-target-inc">+</button></div></div>');
    html.push('</div></div>');

    html.push('<div class="col-4"><div class="panel"><div class="panel-head"><h2 class="panel-title">Curriculum Completion</h2><span class="panel-meta">' + totalDone + ' / ' + totalTasks + '</span></div>');
    html.push('<div class="kpi-value">' + overallPct + '%</div>');
    html.push('<div class="progress-track mt-8"><div class="progress-fill" style="width:' + overallPct + '%"></div></div>');
    html.push('<div class="kpi-sub mt-8">Active filter: ' + u.esc(selectedCategory) + '</div>');
    html.push('</div></div>');

    html.push('<div class="col-4"><div class="panel"><div class="panel-head"><h2 class="panel-title">Weekly Study Output</h2><span class="panel-meta">LAST 7 DAYS</span></div>');
    var maxBar = Math.max(1, dailyTarget);
    for (i = 6; i >= 0; i--) {
      var dk = u.shiftDayKey(i);
      var entry = state.study.dailyHistory[dk];
      var cnt = entry ? entry.completed : 0;
      if (cnt > maxBar) maxBar = cnt;
    }
    for (i = 6; i >= 0; i--) {
      var dk2 = u.shiftDayKey(i);
      var entry2 = state.study.dailyHistory[dk2];
      var cnt2 = entry2 ? entry2.completed : 0;
      var w = Math.round((cnt2 / maxBar) * 100);
      html.push('<div class="bar-row"><span class="bar-label">' + dk2.slice(5) + '</span><span class="bar-val">' + cnt2 + '</span><div class="bar-track-wrap"><div class="progress-track"><div class="progress-fill" style="width:' + w + '%"></div></div></div></div>');
    }
    html.push('</div></div>');
    html.push('</div>');

    // Categories + Task Creation + Daily Checklist
    html.push('<div class="row">');
    html.push('<div class="col-8"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Study Tasks &amp; Daily Checklist</h2><span class="panel-meta">' + filtered.length + ' ITEMS</span></div>');

    // Category filter pills
    html.push('<div class="mb-8">');
    html.push('<button type="button" class="cat-pill' + (selectedCategory === "ALL" ? ' is-active' : '') + '" data-cat="ALL">ALL (' + totalTasks + ')</button>');
    for (i = 0; i < cats.length; i++) {
      var c = cats[i];
      var stat = catCounts[c] || { total: 0, done: 0 };
      html.push('<button type="button" class="cat-pill' + (selectedCategory === c ? ' is-active' : '') + '" data-cat="' + u.esc(c) + '">' + u.esc(c) + ' (' + stat.done + '/' + stat.total + ')</button>');
    }
    html.push('</div>');

    // Create task form
    html.push('<form id="study-add-form" class="row mb-8">');
    html.push('<div class="col-6" style="margin-bottom:6px;"><input type="text" class="input" id="study-task-title" placeholder="New study task (e.g., Solve 3 Graph BFS problems)" maxlength="120"></div>');
    html.push('<div class="col-4" style="margin-bottom:6px;"><select class="select" id="study-task-cat">');
    for (i = 0; i < cats.length; i++) {
      var selAttr = (selectedCategory === cats[i]) ? ' selected' : '';
      html.push('<option value="' + u.esc(cats[i]) + '"' + selAttr + '>' + u.esc(cats[i]) + '</option>');
    }
    html.push('</select></div>');
    html.push('<div class="col-2" style="float:left;width:16.6666%;padding:0 6px;margin-bottom:6px;"><button type="submit" class="btn btn-primary" style="width:100%;">Add</button></div>');
    html.push('</form>');

    // Task List
    if (filtered.length === 0) {
      html.push('<div class="muted small">No study tasks in this category yet.</div>');
    } else {
      for (i = 0; i < filtered.length; i++) {
        var item = filtered[i];
        if (editingTaskId === item.id) {
          html.push('<div class="task-row">');
          html.push('<form class="study-edit-form clearfix" data-edit-id="' + u.esc(item.id) + '">');
          html.push('<div class="mb-8"><input type="text" class="input study-edit-title" value="' + u.esc(item.title) + '"></div>');
          html.push('<div class="clearfix"><select class="select left study-edit-cat" style="width:55%;">');
          var j;
          for (j = 0; j < cats.length; j++) {
            html.push('<option value="' + u.esc(cats[j]) + '"' + (cats[j] === item.category ? ' selected' : '') + '>' + u.esc(cats[j]) + '</option>');
          }
          html.push('</select><div class="right"><button type="submit" class="btn btn-sm btn-primary">Save</button> <button type="button" class="btn btn-sm" id="study-edit-cancel">Cancel</button></div></div>');
          html.push('</form></div>');
        } else {
          html.push('<div class="task-row">');
          html.push('<button type="button" class="task-check-btn' + (item.done ? ' is-done' : '') + '" data-study-toggle="' + u.esc(item.id) + '">' + (item.done ? 'X' : '&nbsp;') + '</button>');
          html.push('<div class="task-actions"><button type="button" class="btn btn-sm" data-study-edit="' + u.esc(item.id) + '">EDIT</button> <button type="button" class="btn btn-sm" data-study-del="' + u.esc(item.id) + '">DEL</button></div>');
          html.push('<div class="task-body"><div class="task-title' + (item.done ? ' is-done' : '') + '">' + u.esc(item.title) + '</div><div class="small muted">' + u.esc(item.category) + ' · ' + u.esc(item.targetDate || today) + '</div></div>');
          html.push('</div>');
        }
      }
    }
    html.push('</div></div>');

    // Right column: Custom Categories + Daily History
    html.push('<div class="col-4">');
    html.push('<div class="panel mb-12">');
    html.push('<div class="panel-head"><h2 class="panel-title">Custom Categories</h2><span class="panel-meta">' + cats.length + ' TOTAL</span></div>');
    html.push('<form id="study-cat-form" class="clearfix mb-8">');
    html.push('<div style="margin-right:76px;"><input type="text" class="input" id="study-cat-input" placeholder="New category name..." maxlength="48"></div>');
    html.push('<button type="submit" class="btn" style="float:right;margin-top:-40px;width:68px;">Add</button>');
    html.push('</form>');
    var defaultSet = ORBIT.storage.DEFAULT_CATEGORIES;
    for (i = 0; i < cats.length; i++) {
      var isDef = defaultSet.indexOf(cats[i]) !== -1;
      if (!isDef) {
        html.push('<div class="task-row"><span class="small">' + u.esc(cats[i]) + '</span><button type="button" class="btn btn-sm right" data-cat-del="' + u.esc(cats[i]) + '">DEL</button></div>');
      }
    }
    html.push('</div>');

    html.push('<div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Daily History</h2><span class="panel-meta">RECENT</span></div>');
    var hKeys = Object.keys(state.study.dailyHistory || {}).sort().reverse().slice(0, 7);
    if (hKeys.length === 0) {
      html.push('<div class="muted small">Complete study tasks to log daily history.</div>');
    } else {
      html.push('<table class="data-table"><thead><tr><th>Date</th><th>Done</th><th>Target</th></tr></thead><tbody>');
      for (i = 0; i < hKeys.length; i++) {
        var hk = hKeys[i];
        var hd = state.study.dailyHistory[hk];
        html.push('<tr><td class="mono">' + u.esc(hk) + '</td><td class="mono">' + hd.completed + '</td><td class="mono">' + hd.target + '</td></tr>');
      }
      html.push('</tbody></table>');
    }
    html.push('</div>');
    html.push('</div>');

    html.push('</div>');
    return html.join("");
  }

  function bind(container, state) {
    var u = ORBIT.utils;

    var addForm = document.getElementById("study-add-form");
    if (addForm) {
      addForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var titleEl = document.getElementById("study-task-title");
        var catEl = document.getElementById("study-task-cat");
        var title = titleEl ? titleEl.value.replace(/^\s+|\s+$/g, "") : "";
        var cat = catEl ? catEl.value : state.study.categories[0];
        if (!title) return;
        state.study.tasks.unshift({
          id: u.uid("st"),
          title: title,
          category: cat,
          targetDate: u.todayKey(),
          done: false,
          completedAt: null,
          createdAt: new Date().getTime()
        });
        syncDailyHistory(state);
        ORBIT.saveAndRender();
      });
    }

    var catForm = document.getElementById("study-cat-form");
    if (catForm) {
      catForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var inp = document.getElementById("study-cat-input");
        var name = inp ? inp.value.replace(/^\s+|\s+$/g, "") : "";
        if (!name) return;
        if (state.study.categories.indexOf(name) === -1) {
          state.study.categories.push(name);
          selectedCategory = name;
          ORBIT.saveAndRender();
          ORBIT.showToast("Category added");
        }
      });
    }

    var inc = document.getElementById("study-target-inc");
    var dec = document.getElementById("study-target-dec");
    if (inc) {
      inc.addEventListener("click", function () {
        state.settings.dailyStudyTarget = Math.min(20, (state.settings.dailyStudyTarget || 4) + 1);
        syncDailyHistory(state);
        ORBIT.saveAndRender();
      });
    }
    if (dec) {
      dec.addEventListener("click", function () {
        state.settings.dailyStudyTarget = Math.max(1, (state.settings.dailyStudyTarget || 4) - 1);
        syncDailyHistory(state);
        ORBIT.saveAndRender();
      });
    }

    var cancelBtn = document.getElementById("study-edit-cancel");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", function () {
        editingTaskId = null;
        ORBIT.render();
      });
    }

    var editForms = container.querySelectorAll(".study-edit-form");
    var k;
    for (k = 0; k < editForms.length; k++) {
      editForms[k].addEventListener("submit", function (e) {
        e.preventDefault();
        var form = e.target;
        var tid = form.getAttribute("data-edit-id");
        var newTitle = form.querySelector(".study-edit-title").value.replace(/^\s+|\s+$/g, "");
        var newCat = form.querySelector(".study-edit-cat").value;
        if (!newTitle) return;
        var idx;
        for (idx = 0; idx < state.study.tasks.length; idx++) {
          if (state.study.tasks[idx].id === tid) {
            state.study.tasks[idx].title = newTitle;
            state.study.tasks[idx].category = newCat;
            break;
          }
        }
        editingTaskId = null;
        ORBIT.saveAndRender();
      });
    }

    container.addEventListener("click", function (e) {
      var el = e.target;
      var i;
      if (el.getAttribute("data-cat")) {
        selectedCategory = el.getAttribute("data-cat");
        editingTaskId = null;
        ORBIT.render();
        return;
      }
      if (el.getAttribute("data-study-toggle")) {
        var tid = el.getAttribute("data-study-toggle");
        for (i = 0; i < state.study.tasks.length; i++) {
          if (state.study.tasks[i].id === tid) {
            state.study.tasks[i].done = !state.study.tasks[i].done;
            state.study.tasks[i].completedAt = state.study.tasks[i].done ? new Date().getTime() : null;
            break;
          }
        }
        syncDailyHistory(state);
        ORBIT.saveAndRender();
        return;
      }
      if (el.getAttribute("data-study-edit")) {
        editingTaskId = el.getAttribute("data-study-edit");
        ORBIT.render();
        return;
      }
      if (el.getAttribute("data-study-del")) {
        var did = el.getAttribute("data-study-del");
        state.study.tasks = state.study.tasks.filter(function (t) { return t.id !== did; });
        syncDailyHistory(state);
        ORBIT.saveAndRender();
        return;
      }
      if (el.getAttribute("data-cat-del")) {
        var cname = el.getAttribute("data-cat-del");
        state.study.categories = state.study.categories.filter(function (c) { return c !== cname; });
        if (selectedCategory === cname) selectedCategory = "ALL";
        ORBIT.saveAndRender();
      }
    });
  }

  ORBIT.modules.study = {
    render: render,
    bind: bind,
    syncDailyHistory: syncDailyHistory
  };
})(window);
