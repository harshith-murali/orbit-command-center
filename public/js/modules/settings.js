/* Module 09: SETTINGS — Preferences, MongoDB Sync, Backup & Reset (Pure ES5) */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});
  ORBIT.modules = ORBIT.modules || {};

  var confirmResetArmed = false;
  var exportedPreview = "";
  var cloudStatusText = "";

  function render(state) {
    var u = ORBIT.utils;
    var s = state.settings;
    var apiKey = ORBIT.storage.getApiKey();
    var html = [];

    html.push('<div class="row">');

    // Left: Preferences & Handles (Dark Theme Only)
    html.push('<div class="col-6"><div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">System Preferences</h2><span class="panel-meta">DARK THEME ONLY</span></div>');
    html.push('<form id="settings-main-form">');

    html.push('<div class="row">');
    html.push('<div class="col-6"><label class="field-label">Operator Name</label><input type="text" class="input" id="set-name" value="' + u.esc(s.operatorName) + '"></div>');
    html.push('<div class="col-6"><label class="field-label">Clock Format</label><select class="select" id="set-clock"><option value="12"' + (!s.clock24h ? ' selected' : '') + '>12-Hour (AM/PM)</option><option value="24"' + (s.clock24h ? ' selected' : '') + '>24-Hour</option></select></div>');
    html.push('</div>');

    html.push('<div class="row">');
    html.push('<div class="col-3"><label class="field-label">Task Goal</label><input type="number" min="1" max="30" class="input" id="set-task-goal" value="' + s.dailyTaskTarget + '"></div>');
    html.push('<div class="col-3"><label class="field-label">Study Goal</label><input type="number" min="1" max="20" class="input" id="set-study-goal" value="' + s.dailyStudyTarget + '"></div>');
    html.push('<div class="col-3"><label class="field-label">Steps Goal</label><input type="number" min="500" max="50000" class="input" id="set-steps-goal" value="' + s.dailyStepsTarget + '"></div>');
    html.push('<div class="col-3"><label class="field-label">Water Goal</label><input type="number" min="1" max="25" class="input" id="set-water-goal" value="' + s.dailyWaterTarget + '"></div>');
    html.push('</div>');

    html.push('<div class="row">');
    html.push('<div class="col-4"><label class="field-label">Focus (m)</label><input type="number" min="1" max="180" class="input" id="set-pomo-f" value="' + s.focusMinutes + '"></div>');
    html.push('<div class="col-4"><label class="field-label">Short Brk (m)</label><input type="number" min="1" max="60" class="input" id="set-pomo-s" value="' + s.shortBreakMinutes + '"></div>');
    html.push('<div class="col-4"><label class="field-label">Long Brk (m)</label><input type="number" min="1" max="90" class="input" id="set-pomo-l" value="' + s.longBreakMinutes + '"></div>');
    html.push('</div>');

    html.push('<div class="row">');
    html.push('<div class="col-4"><label class="field-label">LeetCode User</label><input type="text" class="input" id="set-lc" value="' + u.esc(s.lcUsername) + '"></div>');
    html.push('<div class="col-4"><label class="field-label">Codeforces</label><input type="text" class="input" id="set-cf" value="' + u.esc(s.cfHandle) + '"></div>');
    html.push('<div class="col-4"><label class="field-label">GitHub User</label><input type="text" class="input" id="set-gh" value="' + u.esc(s.ghUsername) + '"></div>');
    html.push('</div>');

    html.push('<button type="submit" class="btn btn-primary mt-8">Save Settings</button>');
    html.push('</form></div></div>');

    // Right: MongoDB Cloud Sync + JSON Backup/Restore + Reset
    html.push('<div class="col-6">');

    html.push('<div class="panel mb-12">');
    html.push('<div class="panel-head"><h2 class="panel-title">MongoDB Cloud Sync &amp; Auth</h2><span class="panel-meta">' + u.esc(ORBIT.storage.getDbStatus()) + '</span></div>');
    html.push('<div class="mb-8"><label class="field-label">ORBIT API Key (matches server ORBIT_API_KEY)</label><input type="password" class="input" id="cfg-api-key" placeholder="Enter your ORBIT_API_KEY..." value="' + u.esc(apiKey) + '"></div>');
    html.push('<div class="btn-group">');
    html.push('<button type="button" class="btn btn-primary" id="cfg-save-key">Save Key &amp; Sync</button>');
    html.push('<button type="button" class="btn" id="cfg-pull-db">Pull From MongoDB</button>');
    html.push('<button type="button" class="btn" id="cfg-migrate-db">Migrate Local Data</button>');
    html.push('</div>');
    if (cloudStatusText) {
      html.push('<div class="small secondary mt-4">' + u.esc(cloudStatusText) + '</div>');
    }
    html.push('</div>');

    html.push('<div class="panel mb-12">');
    html.push('<div class="panel-head"><h2 class="panel-title">JSON Backup &amp; Restore</h2><span class="panel-meta">' + u.esc(ORBIT.storage.getStorageMode().toUpperCase()) + '</span></div>');
    html.push('<div class="btn-group mb-8">');
    html.push('<button type="button" class="btn btn-primary" id="cfg-export-btn">Export JSON</button>');
    html.push('<label class="btn" style="cursor:pointer;">Import JSON File<input type="file" id="cfg-import-file" accept=".json,application/json" style="display:none;"></label>');
    html.push('</div>');
    html.push('<div class="mb-8"><textarea class="textarea mono" id="cfg-json-box" style="min-height:110px;font-size:13px;" placeholder="Exported JSON appears here, or paste JSON and click Restore From Text.">' + u.esc(exportedPreview) + '</textarea></div>');
    html.push('<button type="button" class="btn" id="cfg-import-text-btn">Restore From Text</button>');
    html.push('</div>');

    html.push('<div class="panel">');
    html.push('<div class="panel-head"><h2 class="panel-title">Danger Zone &amp; Diagnostics</h2><span class="panel-meta">v2.0</span></div>');
    html.push('<div class="btn-group">');
    if (!confirmResetArmed) {
      html.push('<button type="button" class="btn btn-danger" id="cfg-reset-arm">Reset Local Data</button>');
    } else {
      html.push('<button type="button" class="btn btn-danger" id="cfg-reset-confirm">Confirm Wipe Local Data</button>');
      html.push('<button type="button" class="btn" id="cfg-reset-cancel">Cancel</button>');
    }
    html.push('<button type="button" class="btn" id="cfg-health-btn">Check API Health</button>');
    html.push('</div>');
    html.push('<div class="small muted mt-8" id="cfg-health-out">Storage: ' + u.esc(ORBIT.storage.getStorageMode()) + ' · Timezone: Asia/Kolkata</div>');
    html.push('</div>');

    html.push('</div></div>');
    return html.join("");
  }

  function bind(container, state) {
    var form = document.getElementById("settings-main-form");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var s = state.settings;
        s.operatorName = document.getElementById("set-name").value.replace(/^\s+|\s+$/g, "") || "Harshith";
        s.clock24h = document.getElementById("set-clock").value === "24";
        s.dailyTaskTarget = Math.max(1, parseInt(document.getElementById("set-task-goal").value, 10) || 5);
        s.dailyStudyTarget = Math.max(1, parseInt(document.getElementById("set-study-goal").value, 10) || 4);
        s.dailyStepsTarget = Math.max(500, parseInt(document.getElementById("set-steps-goal").value, 10) || 8000);
        s.dailyWaterTarget = Math.max(1, parseInt(document.getElementById("set-water-goal").value, 10) || 8);
        s.focusMinutes = Math.max(1, parseInt(document.getElementById("set-pomo-f").value, 10) || 25);
        s.shortBreakMinutes = Math.max(1, parseInt(document.getElementById("set-pomo-s").value, 10) || 5);
        s.longBreakMinutes = Math.max(1, parseInt(document.getElementById("set-pomo-l").value, 10) || 15);
        s.lcUsername = document.getElementById("set-lc").value.replace(/^\s+|\s+$/g, "") || "geekycoder11";
        s.cfHandle = document.getElementById("set-cf").value.replace(/^\s+|\s+$/g, "") || "harsha_codes11";
        s.ghUsername = document.getElementById("set-gh").value.replace(/^\s+|\s+$/g, "") || "harshith-murali";

        if (!state.focus.running && state.focus.mode === "focus") {
          state.focus.durationMs = s.focusMinutes * 60 * 1000;
          state.focus.remainingMs = state.focus.durationMs;
        }
        ORBIT.saveAndRender();
        ORBIT.showToast("Settings saved");
      });
    }

    var saveKeyBtn = document.getElementById("cfg-save-key");
    if (saveKeyBtn) {
      saveKeyBtn.addEventListener("click", function () {
        var k = document.getElementById("cfg-api-key").value.replace(/^\s+|\s+$/g, "");
        ORBIT.storage.setApiKey(k);
        cloudStatusText = "Syncing to MongoDB...";
        ORBIT.render();
        ORBIT.storage.syncToCloud(state, function (err) {
          cloudStatusText = err ? ("Sync error: " + err.message) : "Synced to MongoDB successfully.";
          ORBIT.render();
        });
      });
    }

    var pullBtn = document.getElementById("cfg-pull-db");
    if (pullBtn) {
      pullBtn.addEventListener("click", function () {
        cloudStatusText = "Pulling from MongoDB...";
        ORBIT.render();
        ORBIT.storage.loadFromCloud(function (err, updated) {
          if (err || !updated) {
            cloudStatusText = "Pull failed: " + (err ? err.message : "No data");
          } else {
            ORBIT.state = updated;
            cloudStatusText = "Loaded latest state from MongoDB.";
          }
          ORBIT.render();
        });
      });
    }

    var migBtn = document.getElementById("cfg-migrate-db");
    if (migBtn) {
      migBtn.addEventListener("click", function () {
        cloudStatusText = "Migrating localStorage records to MongoDB...";
        ORBIT.render();
        ORBIT.storage.migrateToCloud(state, function (err, res) {
          if (err || !res || !res.ok) {
            cloudStatusText = "Migration failed: " + (err ? err.message : "Unknown error");
          } else {
            cloudStatusText = "Migrated (" + res.migrated.tasks + " tasks, " + res.migrated.notes + " notes, " + res.migrated.calendarEvents + " events). Verified in DB: " + res.verified.tasks + " tasks, " + res.verified.notes + " notes.";
          }
          ORBIT.render();
        });
      });
    }

    var expBtn = document.getElementById("cfg-export-btn");
    if (expBtn) {
      expBtn.addEventListener("click", function () {
        var jsonStr = ORBIT.storage.exportJson(state);
        exportedPreview = jsonStr;
        var box = document.getElementById("cfg-json-box");
        if (box) box.value = jsonStr;
        try {
          var blob = new Blob([jsonStr], { type: "application/json" });
          var url = URL.createObjectURL(blob);
          var a = document.createElement("a");
          a.href = url;
          a.download = "orbit-backup-" + ORBIT.utils.todayKey() + ".json";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        } catch (err) {}
        ORBIT.showToast("Backup JSON generated");
      });
    }

    var fileInp = document.getElementById("cfg-import-file");
    if (fileInp) {
      fileInp.addEventListener("change", function () {
        var file = fileInp.files && fileInp.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            ORBIT.state = ORBIT.storage.importJson(String(reader.result || ""));
            ORBIT.render();
            ORBIT.showToast("Backup restored from file");
          } catch (err) {
            ORBIT.showToast("Import failed: " + err.message);
          }
        };
        reader.readAsText(file);
      });
    }

    var impTextBtn = document.getElementById("cfg-import-text-btn");
    if (impTextBtn) {
      impTextBtn.addEventListener("click", function () {
        var box = document.getElementById("cfg-json-box");
        var txt = box ? box.value.replace(/^\s+|\s+$/g, "") : "";
        if (!txt) {
          ORBIT.showToast("Paste JSON backup into the box first");
          return;
        }
        try {
          ORBIT.state = ORBIT.storage.importJson(txt);
          exportedPreview = "";
          ORBIT.render();
          ORBIT.showToast("Backup restored from JSON text");
        } catch (err) {
          ORBIT.showToast("Invalid JSON: " + err.message);
        }
      });
    }

    var armBtn = document.getElementById("cfg-reset-arm");
    if (armBtn) {
      armBtn.addEventListener("click", function () {
        confirmResetArmed = true;
        ORBIT.render();
      });
    }
    var cancelReset = document.getElementById("cfg-reset-cancel");
    if (cancelReset) {
      cancelReset.addEventListener("click", function () {
        confirmResetArmed = false;
        ORBIT.render();
      });
    }
    var confirmReset = document.getElementById("cfg-reset-confirm");
    if (confirmReset) {
      confirmReset.addEventListener("click", function () {
        confirmResetArmed = false;
        exportedPreview = "";
        ORBIT.state = ORBIT.storage.resetAll();
        ORBIT.render();
        ORBIT.showToast("Local ORBIT data reset");
      });
    }

    var healthBtn = document.getElementById("cfg-health-btn");
    if (healthBtn) {
      healthBtn.addEventListener("click", function () {
        var out = document.getElementById("cfg-health-out");
        if (out) out.textContent = "Checking /api/health...";
        ORBIT.utils.xhrJson("/api/health", function (err, data) {
          if (err || !data || !data.ok) {
            if (out) out.textContent = "API Health: UNAVAILABLE (" + (err ? err.message : "error") + ")";
          } else {
            if (out) out.textContent = "API Health: OK · Node " + data.node + " · TS " + data.timestamp;
          }
        });
      });
    }
  }

  ORBIT.modules.settings = {
    render: render,
    bind: bind
  };
})(window);
