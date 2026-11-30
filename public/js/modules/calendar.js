/* Module 04: CALENDAR — Personal Scheduler (Asia/Kolkata, Pure ES5) */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});
  ORBIT.modules = ORBIT.modules || {};

  var CATEGORIES = ["Study", "Competitive programming", "Gym", "Development", "Personal"];
  var CAT_CLASS = {
    "Study": "cal-cat-study",
    "Competitive programming": "cal-cat-cp",
    "Gym": "cal-cat-gym",
    "Development": "cal-cat-dev",
    "Personal": "cal-cat-pers"
  };

  var viewMode = "month"; // "month" | "week"
  var viewYear = null;
  var viewMonth = null; // 0..11
  var selectedDate = null;
  var editingEventId = null;

  function ensureViewCursor() {
    var today = ORBIT.utils.todayKey();
    if (!selectedDate) selectedDate = today;
    if (viewYear === null || viewMonth === null) {
      var parts = today.split("-");
      viewYear = parseInt(parts[0], 10);
      viewMonth = parseInt(parts[1], 10) - 1;
    }
  }

  function eventsForDate(events, dateKey) {
    var out = [];
    var i;
    for (i = 0; i < events.length; i++) {
      if (events[i].date === dateKey) out.push(events[i]);
    }
    out.sort(function (a, b) {
      return (a.startTime || "00:00").localeCompare(b.startTime || "00:00");
    });
    return out;
  }

  function dateKeyFromYMD(y, mZero, d) {
    var dt = new Date(Date.UTC(y, mZero, d, 12, 0, 0));
    var u = ORBIT.utils;
    return dt.getUTCFullYear() + "-" + u.pad2(dt.getUTCMonth() + 1) + "-" + u.pad2(dt.getUTCDate());
  }

  function renderMonthGrid(events, today) {
    var firstDay = new Date(Date.UTC(viewYear, viewMonth, 1, 12, 0, 0));
    var startDow = firstDay.getUTCDay(); // 0=Sun..6=Sat
    var daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0, 12, 0, 0)).getUTCDate();
    var weeks = Math.ceil((startDow + daysInMonth) / 7);
    var u = ORBIT.utils;

    var html = ['<table class="cal-table"><thead><tr><th>SUN</th><th>MON</th><th>TUE</th><th>WED</th><th>THU</th><th>FRI</th><th>SAT</th></tr></thead><tbody>'];
    var cellIdx = 0;
    var w, d;
    for (w = 0; w < weeks; w++) {
      html.push('<tr>');
      for (d = 0; d < 7; d++) {
        var dayNum = cellIdx - startDow + 1;
        var dk = dateKeyFromYMD(viewYear, viewMonth, dayNum);
        var isOther = dayNum < 1 || dayNum > daysInMonth;
        var dispNum = new Date(Date.UTC(viewYear, viewMonth, dayNum, 12, 0, 0)).getUTCDate();
        var cls = "cal-cell";
        if (isOther) cls += " is-other";
        if (dk === today) cls += " is-today";
        if (dk === selectedDate) cls += " is-selected";

        var dayEvents = eventsForDate(events, dk);
        html.push('<td class="' + cls + '" data-cal-date="' + dk + '">');
        html.push('<div class="cal-day-num">' + dispNum + '</div>');
        var k;
        for (k = 0; k < Math.min(2, dayEvents.length); k++) {
          var ev = dayEvents[k];
          var catCls = CAT_CLASS[ev.category] || "cal-cat-pers";
          html.push('<span class="cal-ev-pill ' + catCls + '">' + (ev.completed ? '[x] ' : '') + u.esc(ev.title) + '</span>');
        }
        if (dayEvents.length > 2) {
          html.push('<span class="small muted">+' + (dayEvents.length - 2) + ' more</span>');
        }
        html.push('</td>');
        cellIdx += 1;
      }
      html.push('</tr>');
    }
    html.push('</tbody></table>');
    return html.join("");
  }

  function renderWeekGrid(events, today) {
    var u = ORBIT.utils;
    var parts = selectedDate.split("-");
    var selDt = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0));
    var dow = selDt.getUTCDay();
    var names = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    var i, k;

    var html = ['<table class="cal-table"><thead><tr>'];
    for (i = 0; i < 7; i++) {
      html.push('<th>' + names[i] + '</th>');
    }
    html.push('</tr></thead><tbody><tr>');
    for (i = 0; i < 7; i++) {
      var d = new Date(selDt.getTime() + (i - dow) * 86400000);
      var dk = d.getUTCFullYear() + "-" + u.pad2(d.getUTCMonth() + 1) + "-" + u.pad2(d.getUTCDate());
      var cls = "cal-cell";
      if (dk === today) cls += " is-today";
      if (dk === selectedDate) cls += " is-selected";
      var dayEvents = eventsForDate(events, dk);
      html.push('<td class="' + cls + '" style="height:180px;" data-cal-date="' + dk + '">');
      html.push('<div class="cal-day-num">' + u.pad2(d.getUTCDate()) + '</div>');
      for (k = 0; k < dayEvents.length; k++) {
        var ev = dayEvents[k];
        var catCls = CAT_CLASS[ev.category] || "cal-cat-pers";
        html.push('<span class="cal-ev-pill ' + catCls + '">' + u.esc(ev.startTime) + ' ' + u.esc(ev.title) + '</span>');
      }
      html.push('</td>');
    }
    html.push('</tr></tbody></table>');
    return html.join("");
  }

  function render(state) {
    ensureViewCursor();
    var u = ORBIT.utils;
    var today = u.todayKey();
    var events = state.calendarEvents || [];
    var months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    var dayEvents = eventsForDate(events, selectedDate);
    var editEv = null;
    var i;

    if (editingEventId) {
      for (i = 0; i < events.length; i++) {
        if (events[i].id === editingEventId) {
          editEv = events[i];
          break;
        }
      }
    }

    var html = [];
    html.push('<div class="row">');

    // Left: Calendar View (Month / Week)
    html.push('<div class="col-7"><div class="panel">');
    html.push('<div class="panel-head">');
    html.push('<h2 class="panel-title">' + months[viewMonth] + ' ' + viewYear + '</h2>');
    html.push('<div class="right btn-group">');
    html.push('<button type="button" class="btn btn-sm" id="cal-prev">&lt;</button>');
    html.push('<button type="button" class="btn btn-sm" id="cal-today">Today</button>');
    html.push('<button type="button" class="btn btn-sm" id="cal-next">&gt;</button>');
    html.push('<button type="button" class="btn btn-sm' + (viewMode === "month" ? ' btn-primary' : '') + '" id="cal-mode-month">Month</button>');
    html.push('<button type="button" class="btn btn-sm' + (viewMode === "week" ? ' btn-primary' : '') + '" id="cal-mode-week">Week</button>');
    html.push('</div></div>');

    if (viewMode === "month") {
      html.push(renderMonthGrid(events, today));
    } else {
      html.push(renderWeekGrid(events, today));
    }
    html.push('<div class="small muted mt-8">Timezone: Asia/Kolkata (IST) · Tap any date to view or add events.</div>');
    html.push('</div></div>');

    // Right: Daily Agenda + Add/Edit Event Form
    html.push('<div class="col-5">');
    html.push('<div class="panel mb-12">');
    html.push('<div class="panel-head"><h2 class="panel-title">Agenda · ' + u.esc(selectedDate) + '</h2><span class="panel-meta">' + dayEvents.length + ' EVENTS</span></div>');
    if (dayEvents.length === 0) {
      html.push('<div class="muted small">No events scheduled for ' + u.esc(selectedDate) + '.</div>');
    } else {
      for (i = 0; i < dayEvents.length; i++) {
        var ev = dayEvents[i];
        html.push('<div class="task-row">');
        html.push('<button type="button" class="task-check-btn' + (ev.completed ? ' is-done' : '') + '" data-ev-toggle="' + u.esc(ev.id) + '">' + (ev.completed ? 'X' : '&nbsp;') + '</button>');
        html.push('<div class="task-actions"><button type="button" class="btn btn-sm" data-ev-edit="' + u.esc(ev.id) + '">EDIT</button> <button type="button" class="btn btn-sm" data-ev-del="' + u.esc(ev.id) + '">DEL</button></div>');
        html.push('<div class="task-body"><div class="task-title' + (ev.completed ? ' is-done' : '') + '">' + u.esc(ev.title) + '</div>');
        html.push('<div class="small muted">' + u.esc(ev.startTime) + '–' + u.esc(ev.endTime) + ' · <span class="tag">' + u.esc(ev.category) + '</span></div>');
        if (ev.description) html.push('<div class="small secondary mt-4">' + u.esc(ev.description) + '</div>');
        html.push('</div></div>');
      }
    }
    html.push('</div>');

    html.push('<div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">' + (editEv ? 'Edit Event' : 'Add Event') + '</h2></div>');
    html.push('<form id="cal-event-form">');
    html.push('<div class="mb-8"><label class="field-label">Title</label><input type="text" class="input" id="ev-title" placeholder="Event title..." value="' + u.esc(editEv ? editEv.title : '') + '"></div>');
    html.push('<div class="row">');
    html.push('<div class="col-6"><label class="field-label">Date</label><input type="date" class="input" id="ev-date" value="' + u.esc(editEv ? editEv.date : selectedDate) + '"></div>');
    html.push('<div class="col-6"><label class="field-label">Category</label><select class="select" id="ev-cat">');
    for (i = 0; i < CATEGORIES.length; i++) {
      var sel = editEv && editEv.category === CATEGORIES[i] ? ' selected' : '';
      html.push('<option value="' + u.esc(CATEGORIES[i]) + '"' + sel + '>' + u.esc(CATEGORIES[i]) + '</option>');
    }
    html.push('</select></div></div>');
    html.push('<div class="row">');
    html.push('<div class="col-6"><label class="field-label">Start Time</label><input type="time" class="input" id="ev-start" value="' + u.esc(editEv ? editEv.startTime : '09:00') + '"></div>');
    html.push('<div class="col-6"><label class="field-label">End Time</label><input type="time" class="input" id="ev-end" value="' + u.esc(editEv ? editEv.endTime : '10:00') + '"></div>');
    html.push('</div>');
    html.push('<div class="mb-8"><label class="field-label">Description</label><input type="text" class="input" id="ev-desc" placeholder="Optional details..." value="' + u.esc(editEv ? editEv.description : '') + '"></div>');
    html.push('<div class="btn-group">');
    html.push('<button type="submit" class="btn btn-primary">' + (editEv ? 'Update Event' : 'Create Event') + '</button>');
    if (editEv) {
      html.push('<button type="button" class="btn" id="ev-cancel-edit">Cancel</button>');
    }
    html.push('</div></form></div>');

    html.push('</div></div>');
    return html.join("");
  }

  function bind(container, state) {
    var u = ORBIT.utils;

    var prev = document.getElementById("cal-prev");
    var next = document.getElementById("cal-next");
    var todayBtn = document.getElementById("cal-today");
    var mMonth = document.getElementById("cal-mode-month");
    var mWeek = document.getElementById("cal-mode-week");

    if (prev) {
      prev.addEventListener("click", function () {
        if (viewMonth === 0) { viewMonth = 11; viewYear -= 1; }
        else viewMonth -= 1;
        ORBIT.render();
      });
    }
    if (next) {
      next.addEventListener("click", function () {
        if (viewMonth === 11) { viewMonth = 0; viewYear += 1; }
        else viewMonth += 1;
        ORBIT.render();
      });
    }
    if (todayBtn) {
      todayBtn.addEventListener("click", function () {
        var tk = u.todayKey();
        var p = tk.split("-");
        viewYear = parseInt(p[0], 10);
        viewMonth = parseInt(p[1], 10) - 1;
        selectedDate = tk;
        ORBIT.render();
      });
    }
    if (mMonth) mMonth.addEventListener("click", function () { viewMode = "month"; ORBIT.render(); });
    if (mWeek) mWeek.addEventListener("click", function () { viewMode = "week"; ORBIT.render(); });

    var cancelBtn = document.getElementById("ev-cancel-edit");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", function () {
        editingEventId = null;
        ORBIT.render();
      });
    }

    var form = document.getElementById("cal-event-form");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var title = document.getElementById("ev-title").value.replace(/^\s+|\s+$/g, "");
        var date = document.getElementById("ev-date").value || selectedDate;
        var cat = document.getElementById("ev-cat").value;
        var startTime = document.getElementById("ev-start").value || "09:00";
        var endTime = document.getElementById("ev-end").value || "10:00";
        var desc = document.getElementById("ev-desc").value.replace(/^\s+|\s+$/g, "");
        if (!title) {
          ORBIT.showToast("Event title is required");
          return;
        }
        var i;
        if (editingEventId) {
          for (i = 0; i < state.calendarEvents.length; i++) {
            if (state.calendarEvents[i].id === editingEventId) {
              state.calendarEvents[i].title = title;
              state.calendarEvents[i].date = date;
              state.calendarEvents[i].category = cat;
              state.calendarEvents[i].startTime = startTime;
              state.calendarEvents[i].endTime = endTime;
              state.calendarEvents[i].description = desc;
              break;
            }
          }
          editingEventId = null;
          ORBIT.showToast("Event updated");
        } else {
          state.calendarEvents.push({
            id: u.uid("ev"),
            title: title,
            date: date,
            category: cat,
            startTime: startTime,
            endTime: endTime,
            description: desc,
            completed: false
          });
          ORBIT.showToast("Event created");
        }
        selectedDate = date;
        ORBIT.saveAndRender();
      });
    }

    container.addEventListener("click", function (e) {
      var el = e.target;
      var i;
      while (el && el !== container) {
        if (el.getAttribute && el.getAttribute("data-cal-date")) {
          selectedDate = el.getAttribute("data-cal-date");
          editingEventId = null;
          ORBIT.render();
          return;
        }
        if (el.getAttribute && el.getAttribute("data-ev-toggle")) {
          var tid = el.getAttribute("data-ev-toggle");
          for (i = 0; i < state.calendarEvents.length; i++) {
            if (state.calendarEvents[i].id === tid) {
              state.calendarEvents[i].completed = !state.calendarEvents[i].completed;
              break;
            }
          }
          ORBIT.saveAndRender();
          return;
        }
        if (el.getAttribute && el.getAttribute("data-ev-edit")) {
          editingEventId = el.getAttribute("data-ev-edit");
          ORBIT.render();
          return;
        }
        if (el.getAttribute && el.getAttribute("data-ev-del")) {
          var did = el.getAttribute("data-ev-del");
          state.calendarEvents = state.calendarEvents.filter(function (x) { return x.id !== did; });
          if (editingEventId === did) editingEventId = null;
          ORBIT.saveAndRender();
          return;
        }
        el = el.parentNode;
      }
    });
  }

  ORBIT.modules.calendar = {
    render: render,
    bind: bind
  };
})(window);
