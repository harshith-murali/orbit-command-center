/* Module 05: FITNESS — Gym, Exercises, Steps & Water Tracker (Pure ES5) */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});
  ORBIT.modules = ORBIT.modules || {};

  var editingWorkoutId = null;
  var draftWorkout = null;

  function ensureDraft(state) {
    if (!draftWorkout) {
      draftWorkout = {
        date: ORBIT.utils.todayKey(),
        type: "Push",
        notes: "",
        exercises: [{ name: "", sets: 3, reps: 10, weight: 0 }]
      };
    }
    return draftWorkout;
  }

  function computeExerciseRecords(workouts) {
    var records = {};
    var i, j;
    for (i = 0; i < workouts.length; i++) {
      var w = workouts[i];
      var exs = w.exercises || [];
      for (j = 0; j < exs.length; j++) {
        var ex = exs[j];
        var key = (ex.name || "").replace(/^\s+|\s+$/g, "");
        if (!key) continue;
        var norm = key.toLowerCase();
        var wt = Number(ex.weight) || 0;
        var vol = (Number(ex.sets) || 0) * (Number(ex.reps) || 0) * wt;
        if (!records[norm] || wt > records[norm].maxWeight || (wt === records[norm].maxWeight && vol > records[norm].volume)) {
          records[norm] = {
            name: key,
            maxWeight: wt,
            sets: ex.sets,
            reps: ex.reps,
            volume: vol,
            date: w.date
          };
        }
      }
    }
    var list = [];
    var k;
    for (k in records) {
      if (records.hasOwnProperty(k)) list.push(records[k]);
    }
    list.sort(function (a, b) { return b.maxWeight - a.maxWeight; });
    return list;
  }

  function getWeeklyFitnessStats(state) {
    var u = ORBIT.utils;
    var logs = state.fitness.dailyLogs || {};
    var gymDays = 0;
    var totalSteps = 0;
    var totalWater = 0;
    var i;
    for (i = 0; i < 7; i++) {
      var dk = u.shiftDayKey(i);
      var l = logs[dk];
      if (l) {
        if (l.attended) gymDays += 1;
        totalSteps += Number(l.steps) || 0;
        totalWater += Number(l.water) || 0;
      }
    }
    return {
      gymDays: gymDays,
      consistencyPct: Math.round((gymDays / 7) * 100),
      avgSteps: Math.round(totalSteps / 7),
      avgWater: (totalWater / 7).toFixed(1)
    };
  }

  function render(state) {
    var u = ORBIT.utils;
    var today = u.todayKey();
    var todayLog = state.fitness.dailyLogs[today] || { attended: false, workoutType: "Push", steps: 0, water: 0 };
    var weekly = getWeeklyFitnessStats(state);
    var workouts = state.fitness.workouts || [];
    var records = computeExerciseRecords(workouts);
    var draft = ensureDraft(state);
    var i, j;

    var html = [];

    // Row 1: Daily Activity + Weekly Consistency
    html.push('<div class="row">');
    html.push('<div class="col-4"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Today Attendance</h2><span class="panel-meta">' + today + '</span></div>');
    html.push('<div class="kpi-value ' + (todayLog.attended ? 'accent-text' : '') + '">' + (todayLog.attended ? 'CHECKED IN' : 'REST / OUT') + '</div>');
    html.push('<div class="mt-8"><button type="button" class="btn btn-primary" id="fit-toggle-gym">' + (todayLog.attended ? 'Mark Rest Day' : 'Mark Gym Attended') + '</button></div>');
    html.push('<div class="kpi-sub mt-8">Weekly consistency: ' + weekly.gymDays + '/7 days (' + weekly.consistencyPct + '%)</div>');
    html.push('</div></div>');

    html.push('<div class="col-4"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Daily Steps</h2><span class="panel-meta">TARGET ' + state.settings.dailyStepsTarget + '</span></div>');
    html.push('<div class="kpi-value mono">' + (todayLog.steps || 0) + '</div>');
    var stepPct = Math.min(100, Math.round(((todayLog.steps || 0) / Math.max(1, state.settings.dailyStepsTarget || 8000)) * 100));
    html.push('<div class="progress-track mt-8"><div class="progress-fill" style="width:' + stepPct + '%"></div></div>');
    html.push('<div class="mt-8 clearfix"><button type="button" class="btn btn-sm left" id="fit-steps-add1k">+1000</button>');
    html.push('<form id="fit-steps-form" class="right"><input type="number" id="fit-steps-val" class="input" style="width:92px;display:inline-block;min-height:34px;" value="' + (todayLog.steps || 0) + '"> <button type="submit" class="btn btn-sm">Set</button></form></div>');
    html.push('</div></div>');

    html.push('<div class="col-4"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Water Intake</h2><span class="panel-meta">TARGET ' + state.settings.dailyWaterTarget + ' GLASSES</span></div>');
    html.push('<div class="kpi-value mono">' + (todayLog.water || 0) + ' / ' + state.settings.dailyWaterTarget + '</div>');
    var waterPct = Math.min(100, Math.round(((todayLog.water || 0) / Math.max(1, state.settings.dailyWaterTarget || 8)) * 100));
    html.push('<div class="progress-track mt-8"><div class="progress-fill" style="width:' + waterPct + '%"></div></div>');
    html.push('<div class="mt-8 btn-group"><button type="button" class="btn btn-sm" id="fit-water-dec">-1</button><button type="button" class="btn btn-sm btn-primary" id="fit-water-inc">+1 Glass</button></div>');
    html.push('<div class="kpi-sub">7d avg: ' + weekly.avgSteps + ' steps · ' + weekly.avgWater + ' glasses</div>');
    html.push('</div></div>');
    html.push('</div>');

    // Row 2: Log / Edit Workout + Workout History & Exercise Records
    html.push('<div class="row">');
    html.push('<div class="col-6"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">' + (editingWorkoutId ? 'Edit Workout' : 'Log Workout Session') + '</h2><span class="panel-meta">' + draft.exercises.length + ' EXERCISES</span></div>');
    html.push('<form id="fit-workout-form">');
    html.push('<div class="row">');
    html.push('<div class="col-6"><label class="field-label">Date</label><input type="date" class="input" id="fw-date" value="' + u.esc(draft.date) + '"></div>');
    html.push('<div class="col-6"><label class="field-label">Workout Type</label><select class="select" id="fw-type">');
    var types = ["Push", "Pull", "Legs", "Upper", "Lower", "Full Body", "Cardio", "Mobility", "Other"];
    for (i = 0; i < types.length; i++) {
      html.push('<option value="' + types[i] + '"' + (draft.type === types[i] ? ' selected' : '') + '>' + types[i] + '</option>');
    }
    html.push('</select></div></div>');

    html.push('<div class="field-label">Exercises (Name / Sets / Reps / Weight kg)</div>');
    for (i = 0; i < draft.exercises.length; i++) {
      var ex = draft.exercises[i];
      html.push('<div class="row" data-ex-idx="' + i + '">');
      html.push('<div class="col-5" style="margin-bottom:6px;"><input type="text" class="input ex-name" placeholder="Bench Press" value="' + u.esc(ex.name) + '"></div>');
      html.push('<div class="col-2" style="float:left;width:16.6666%;padding:0 4px;margin-bottom:6px;"><input type="number" class="input ex-sets" placeholder="Sets" value="' + ex.sets + '"></div>');
      html.push('<div class="col-2" style="float:left;width:16.6666%;padding:0 4px;margin-bottom:6px;"><input type="number" class="input ex-reps" placeholder="Reps" value="' + ex.reps + '"></div>');
      html.push('<div class="col-3" style="margin-bottom:6px;"><input type="number" step="0.5" class="input ex-wt" placeholder="kg" value="' + ex.weight + '"></div>');
      html.push('</div>');
    }

    html.push('<div class="btn-group mb-8">');
    html.push('<button type="button" class="btn btn-sm" id="fw-add-ex">+ Add Exercise Row</button>');
    if (draft.exercises.length > 1) {
      html.push('<button type="button" class="btn btn-sm" id="fw-rem-ex">- Remove Last</button>');
    }
    html.push('</div>');
    html.push('<div class="mb-8"><label class="field-label">Session Notes</label><input type="text" class="input" id="fw-notes" placeholder="Energy, PR notes..." value="' + u.esc(draft.notes) + '"></div>');
    html.push('<div class="btn-group">');
    html.push('<button type="submit" class="btn btn-primary">' + (editingWorkoutId ? 'Update Workout' : 'Save Workout') + '</button>');
    if (editingWorkoutId) {
      html.push('<button type="button" class="btn" id="fw-cancel-edit">Cancel Edit</button>');
    }
    html.push('</div>');
    html.push('</form>');
    html.push('</div></div>');

    // History & Records
    html.push('<div class="col-6">');
    html.push('<div class="panel mb-12">');
    html.push('<div class="panel-head"><h2 class="panel-title">Workout History</h2><span class="panel-meta">' + workouts.length + ' LOGGED</span></div>');
    if (workouts.length === 0) {
      html.push('<div class="muted small">No workouts logged yet.</div>');
    } else {
      for (i = 0; i < Math.min(8, workouts.length); i++) {
        var wk = workouts[i];
        html.push('<div class="task-row">');
        html.push('<div class="task-actions"><button type="button" class="btn btn-sm" data-wk-edit="' + u.esc(wk.id) + '">EDIT</button> <button type="button" class="btn btn-sm" data-wk-del="' + u.esc(wk.id) + '">DEL</button></div>');
        html.push('<div class="task-body"><strong>' + u.esc(wk.type) + '</strong> <span class="mono small muted">' + u.esc(wk.date) + '</span>');
        var exSummary = [];
        for (j = 0; j < (wk.exercises || []).length; j++) {
          var eItem = wk.exercises[j];
          if (eItem.name) {
            exSummary.push(u.esc(eItem.name) + ' ' + eItem.sets + 'x' + eItem.reps + (eItem.weight ? '@' + eItem.weight + 'kg' : ''));
          }
        }
        html.push('<div class="small muted">' + (exSummary.length ? exSummary.join(' · ') : 'No exercises listed') + '</div>');
        if (wk.notes) html.push('<div class="small">' + u.esc(wk.notes) + '</div>');
        html.push('</div></div>');
      }
    }
    html.push('</div>');

    html.push('<div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Exercise Records (PR)</h2><span class="panel-meta">' + records.length + ' TRACKED</span></div>');
    if (records.length === 0) {
      html.push('<div class="muted small">Log exercises with weights to build PR records.</div>');
    } else {
      html.push('<table class="data-table"><thead><tr><th>Exercise</th><th>Best</th><th>Scheme</th><th>Date</th></tr></thead><tbody>');
      for (i = 0; i < Math.min(10, records.length); i++) {
        var rec = records[i];
        html.push('<tr><td>' + u.esc(rec.name) + '</td><td class="mono accent-text">' + rec.maxWeight + ' kg</td><td class="mono">' + rec.sets + 'x' + rec.reps + '</td><td class="mono small muted">' + u.esc(rec.date) + '</td></tr>');
      }
      html.push('</tbody></table>');
    }
    html.push('</div>');
    html.push('</div>');

    html.push('</div>');
    return html.join("");
  }

  function syncDraftFromDom(container) {
    if (!draftWorkout) return;
    var dateEl = document.getElementById("fw-date");
    var typeEl = document.getElementById("fw-type");
    var notesEl = document.getElementById("fw-notes");
    if (dateEl) draftWorkout.date = dateEl.value || ORBIT.utils.todayKey();
    if (typeEl) draftWorkout.type = typeEl.value;
    if (notesEl) draftWorkout.notes = notesEl.value;

    var rows = container.querySelectorAll("[data-ex-idx]");
    var list = [];
    var i;
    for (i = 0; i < rows.length; i++) {
      var r = rows[i];
      list.push({
        name: r.querySelector(".ex-name").value,
        sets: parseInt(r.querySelector(".ex-sets").value, 10) || 0,
        reps: parseInt(r.querySelector(".ex-reps").value, 10) || 0,
        weight: parseFloat(r.querySelector(".ex-wt").value) || 0
      });
    }
    if (list.length > 0) draftWorkout.exercises = list;
  }

  function bind(container, state) {
    var u = ORBIT.utils;
    var today = u.todayKey();

    function getTodayLog() {
      if (!state.fitness.dailyLogs[today]) {
        state.fitness.dailyLogs[today] = { attended: false, workoutType: "General", steps: 0, water: 0 };
      }
      return state.fitness.dailyLogs[today];
    }

    var gymToggle = document.getElementById("fit-toggle-gym");
    if (gymToggle) {
      gymToggle.addEventListener("click", function () {
        var l = getTodayLog();
        l.attended = !l.attended;
        ORBIT.saveAndRender();
      });
    }

    var add1k = document.getElementById("fit-steps-add1k");
    if (add1k) {
      add1k.addEventListener("click", function () {
        var l = getTodayLog();
        l.steps = (Number(l.steps) || 0) + 1000;
        ORBIT.saveAndRender();
      });
    }

    var stepsForm = document.getElementById("fit-steps-form");
    if (stepsForm) {
      stepsForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var l = getTodayLog();
        l.steps = Math.max(0, parseInt(document.getElementById("fit-steps-val").value, 10) || 0);
        ORBIT.saveAndRender();
      });
    }

    var wInc = document.getElementById("fit-water-inc");
    var wDec = document.getElementById("fit-water-dec");
    if (wInc) {
      wInc.addEventListener("click", function () {
        var l = getTodayLog();
        l.water = (Number(l.water) || 0) + 1;
        ORBIT.saveAndRender();
      });
    }
    if (wDec) {
      wDec.addEventListener("click", function () {
        var l = getTodayLog();
        l.water = Math.max(0, (Number(l.water) || 0) - 1);
        ORBIT.saveAndRender();
      });
    }

    var addEx = document.getElementById("fw-add-ex");
    if (addEx) {
      addEx.addEventListener("click", function () {
        syncDraftFromDom(container);
        draftWorkout.exercises.push({ name: "", sets: 3, reps: 10, weight: 0 });
        ORBIT.render();
      });
    }

    var remEx = document.getElementById("fw-rem-ex");
    if (remEx) {
      remEx.addEventListener("click", function () {
        syncDraftFromDom(container);
        if (draftWorkout.exercises.length > 1) draftWorkout.exercises.pop();
        ORBIT.render();
      });
    }

    var cancelEdit = document.getElementById("fw-cancel-edit");
    if (cancelEdit) {
      cancelEdit.addEventListener("click", function () {
        editingWorkoutId = null;
        draftWorkout = null;
        ORBIT.render();
      });
    }

    var fwForm = document.getElementById("fit-workout-form");
    if (fwForm) {
      fwForm.addEventListener("submit", function (e) {
        e.preventDefault();
        syncDraftFromDom(container);
        var cleanEx = [];
        var i;
        for (i = 0; i < draftWorkout.exercises.length; i++) {
          var item = draftWorkout.exercises[i];
          if (item.name && item.name.replace(/^\s+|\s+$/g, "")) {
            cleanEx.push({
              name: item.name.replace(/^\s+|\s+$/g, ""),
              sets: item.sets,
              reps: item.reps,
              weight: item.weight
            });
          }
        }
        if (cleanEx.length === 0) {
          ORBIT.showToast("Enter at least one exercise name");
          return;
        }
        if (editingWorkoutId) {
          for (i = 0; i < state.fitness.workouts.length; i++) {
            if (state.fitness.workouts[i].id === editingWorkoutId) {
              state.fitness.workouts[i].date = draftWorkout.date;
              state.fitness.workouts[i].type = draftWorkout.type;
              state.fitness.workouts[i].notes = draftWorkout.notes;
              state.fitness.workouts[i].exercises = cleanEx;
              break;
            }
          }
          editingWorkoutId = null;
          ORBIT.showToast("Workout updated");
        } else {
          state.fitness.workouts.unshift({
            id: u.uid("wk"),
            date: draftWorkout.date,
            type: draftWorkout.type,
            notes: draftWorkout.notes,
            exercises: cleanEx
          });
          // Mark day's gym attendance automatically when logging a workout for that date
          if (!state.fitness.dailyLogs[draftWorkout.date]) {
            state.fitness.dailyLogs[draftWorkout.date] = { attended: true, workoutType: draftWorkout.type, steps: 0, water: 0 };
          } else {
            state.fitness.dailyLogs[draftWorkout.date].attended = true;
            state.fitness.dailyLogs[draftWorkout.date].workoutType = draftWorkout.type;
          }
          ORBIT.showToast("Workout logged");
        }
        draftWorkout = null;
        ORBIT.saveAndRender();
      });
    }

    container.addEventListener("click", function (e) {
      var el = e.target;
      var i;
      if (el.getAttribute("data-wk-edit")) {
        var wid = el.getAttribute("data-wk-edit");
        for (i = 0; i < state.fitness.workouts.length; i++) {
          if (state.fitness.workouts[i].id === wid) {
            editingWorkoutId = wid;
            draftWorkout = u.clone(state.fitness.workouts[i]);
            break;
          }
        }
        ORBIT.render();
        return;
      }
      if (el.getAttribute("data-wk-del")) {
        var wdid = el.getAttribute("data-wk-del");
        state.fitness.workouts = state.fitness.workouts.filter(function (w) { return w.id !== wdid; });
        if (editingWorkoutId === wdid) {
          editingWorkoutId = null;
          draftWorkout = null;
        }
        ORBIT.saveAndRender();
      }
    });
  }

  ORBIT.modules.fitness = {
    render: render,
    bind: bind,
    getWeeklyFitnessStats: getWeeklyFitnessStats
  };
})(window);
