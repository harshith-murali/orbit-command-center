/* Module 06: NOTES — Quick Capture with Auto-Save (Pure ES5) */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});
  ORBIT.modules = ORBIT.modules || {};

  var selectedNoteId = null;
  var searchQuery = "";
  var saveDebounce = null;

  function sortedNotes(notes, query) {
    var q = (query || "").toLowerCase().replace(/^\s+|\s+$/g, "");
    var filtered = [];
    var i;
    for (i = 0; i < notes.length; i++) {
      var n = notes[i];
      if (!q || (n.title || "").toLowerCase().indexOf(q) !== -1 || (n.body || "").toLowerCase().indexOf(q) !== -1) {
        filtered.push(n);
      }
    }
    filtered.sort(function (a, b) {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) {
        return a.pinned ? -1 : 1;
      }
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
    return filtered;
  }

  function findNote(notes, id) {
    var i;
    for (i = 0; i < notes.length; i++) {
      if (notes[i].id === id) return notes[i];
    }
    return null;
  }

  function render(state) {
    var u = ORBIT.utils;
    var list = sortedNotes(state.notes || [], searchQuery);
    var active = findNote(state.notes || [], selectedNoteId);
    if (!active && list.length > 0) {
      active = list[0];
      selectedNoteId = active.id;
    }
    var i;

    var html = [];
    html.push('<div class="row">');

    // Left: Search, New Note, Note List
    html.push('<div class="col-4"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Notes Index</h2><button type="button" class="btn btn-sm btn-primary right" id="note-new-btn">+ New</button></div>');
    html.push('<div class="mb-8"><input type="text" class="input" id="note-search-input" placeholder="Search notes..." value="' + u.esc(searchQuery) + '"></div>');

    html.push('<div id="notes-list-container">');
    if (list.length === 0) {
      html.push('<div class="muted small">No notes match. Tap + New to capture a note.</div>');
    } else {
      for (i = 0; i < list.length; i++) {
        var n = list[i];
        var selCls = active && active.id === n.id ? ' is-selected' : '';
        html.push('<button type="button" class="note-item' + selCls + '" data-note-select="' + u.esc(n.id) + '">');
        html.push('<div class="clearfix"><strong>' + u.esc(n.title || 'Untitled Note') + '</strong>' + (n.pinned ? ' <span class="tag accent-border accent-text right">PIN</span>' : '') + '</div>');
        html.push('<div class="small muted mt-4">' + u.esc((n.body || '').slice(0, 64)) + '</div>');
        html.push('<div class="mono small muted mt-4">' + u.formatTimestampShort(n.updatedAt) + '</div>');
        html.push('</button>');
      }
    }
    html.push('</div></div></div>');

    // Right: Editor
    html.push('<div class="col-8"><div class="panel">');
    if (!active) {
      html.push('<div class="panel-head"><h2 class="panel-title">Quick Capture</h2><span class="panel-meta">AUTO-SAVE</span></div>');
      html.push('<div class="muted">Create a note on the left to start capturing ideas, snippets, or study summaries.</div>');
    } else {
      html.push('<div class="panel-head"><h2 class="panel-title">Editor</h2><span class="panel-meta" id="note-save-status">SAVED · ' + u.formatTimestampShort(active.updatedAt) + '</span></div>');
      html.push('<div class="mb-8"><label class="field-label">Title</label><input type="text" class="input" id="note-edit-title" value="' + u.esc(active.title) + '" placeholder="Note title..."></div>');
      html.push('<div class="mb-8"><label class="field-label">Content</label><textarea class="textarea" id="note-edit-body" style="min-height:280px;" placeholder="Start writing... Auto-saves to localStorage.">' + u.esc(active.body) + '</textarea></div>');
      html.push('<div class="btn-group clearfix">');
      html.push('<button type="button" class="btn" id="note-pin-btn">' + (active.pinned ? 'Unpin Note' : 'Pin Note') + '</button>');
      html.push('<button type="button" class="btn btn-danger right" id="note-del-btn">Delete Note</button>');
      html.push('</div>');
    }
    html.push('</div></div>');

    html.push('</div>');
    return html.join("");
  }

  function bind(container, state) {
    var u = ORBIT.utils;

    var newBtn = document.getElementById("note-new-btn");
    if (newBtn) {
      newBtn.addEventListener("click", function () {
        var now = new Date().getTime();
        var item = {
          id: u.uid("note"),
          title: "Untitled Note",
          body: "",
          pinned: false,
          createdAt: now,
          updatedAt: now
        };
        state.notes.unshift(item);
        selectedNoteId = item.id;
        ORBIT.saveAndRender();
      });
    }

    var searchEl = document.getElementById("note-search-input");
    if (searchEl) {
      searchEl.addEventListener("input", function () {
        searchQuery = searchEl.value;
        // Re-render only list container to preserve typing focus on iOS 9 Safari
        var listBox = document.getElementById("notes-list-container");
        if (!listBox) return;
        var list = sortedNotes(state.notes || [], searchQuery);
        var out = [];
        var i;
        if (list.length === 0) {
          out.push('<div class="muted small">No notes match.</div>');
        } else {
          for (i = 0; i < list.length; i++) {
            var n = list[i];
            var selCls = selectedNoteId === n.id ? ' is-selected' : '';
            out.push('<button type="button" class="note-item' + selCls + '" data-note-select="' + u.esc(n.id) + '">');
            out.push('<div class="clearfix"><strong>' + u.esc(n.title || 'Untitled Note') + '</strong>' + (n.pinned ? ' <span class="tag accent-border accent-text right">PIN</span>' : '') + '</div>');
            out.push('<div class="small muted mt-4">' + u.esc((n.body || '').slice(0, 64)) + '</div>');
            out.push('</button>');
          }
        }
        listBox.innerHTML = out.join("");
      });
    }

    var titleEl = document.getElementById("note-edit-title");
    var bodyEl = document.getElementById("note-edit-body");

    function persistCurrentEdit() {
      var active = findNote(state.notes || [], selectedNoteId);
      if (!active) return;
      if (titleEl) active.title = titleEl.value;
      if (bodyEl) active.body = bodyEl.value;
      active.updatedAt = new Date().getTime();
      ORBIT.storage.saveState(state);
      var st = document.getElementById("note-save-status");
      if (st) st.textContent = "SAVED · " + u.formatTimestampShort(active.updatedAt);
      var activeBtn = container.querySelector('[data-note-select="' + active.id + '"] strong');
      if (activeBtn) activeBtn.textContent = active.title || "Untitled Note";
    }

    function scheduleAutoSave() {
      var st = document.getElementById("note-save-status");
      if (st) st.textContent = "SAVING...";
      if (saveDebounce) clearTimeout(saveDebounce);
      saveDebounce = setTimeout(persistCurrentEdit, 250);
    }

    if (titleEl) {
      titleEl.addEventListener("input", scheduleAutoSave);
      titleEl.addEventListener("blur", persistCurrentEdit);
    }
    if (bodyEl) {
      bodyEl.addEventListener("input", scheduleAutoSave);
      bodyEl.addEventListener("blur", persistCurrentEdit);
    }

    var pinBtn = document.getElementById("note-pin-btn");
    if (pinBtn) {
      pinBtn.addEventListener("click", function () {
        var active = findNote(state.notes || [], selectedNoteId);
        if (!active) return;
        active.pinned = !active.pinned;
        active.updatedAt = new Date().getTime();
        ORBIT.saveAndRender();
      });
    }

    var delBtn = document.getElementById("note-del-btn");
    if (delBtn) {
      delBtn.addEventListener("click", function () {
        state.notes = state.notes.filter(function (n) { return n.id !== selectedNoteId; });
        selectedNoteId = null;
        ORBIT.saveAndRender();
        ORBIT.showToast("Note deleted");
      });
    }

    container.addEventListener("click", function (e) {
      var el = e.target;
      while (el && el !== container) {
        if (el.getAttribute && el.getAttribute("data-note-select")) {
          persistCurrentEdit();
          selectedNoteId = el.getAttribute("data-note-select");
          ORBIT.render();
          return;
        }
        el = el.parentNode;
      }
    });
  }

  ORBIT.modules.notes = {
    render: render,
    bind: bind
  };
})(window);
