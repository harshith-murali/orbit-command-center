/* Pure ES5 Utilities for ORBIT */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function todayKey(dateObj) {
    var d = dateObj || new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function shiftDayKey(daysAgo) {
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - daysAgo);
    return todayKey(d);
  }

  function formatTime(dateObj, use24h) {
    var d = dateObj || new Date();
    var h = d.getHours();
    var m = pad2(d.getMinutes());
    var s = pad2(d.getSeconds());
    var suffix = "";
    if (!use24h) {
      suffix = h >= 12 ? " PM" : " AM";
      h = h % 12;
      if (h === 0) h = 12;
    }
    return {
      hm: pad2(h) + ":" + m,
      sec: s,
      suffix: suffix,
      full: pad2(h) + ":" + m + ":" + s + suffix
    };
  }

  function formatDateDisplay(dateObj) {
    var d = dateObj || new Date();
    var days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    var months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    return days[d.getDay()] + " · " + pad2(d.getDate()) + " " + months[d.getMonth()] + " " + d.getFullYear();
  }

  function formatTimestampShort(ms) {
    if (!ms) return "NEVER";
    var d = new Date(ms);
    if (isNaN(d.getTime())) return "UNKNOWN";
    return pad2(d.getMonth() + 1) + "/" + pad2(d.getDate()) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }

  function formatDurationMMSS(ms) {
    var totalSec = Math.max(0, Math.ceil(ms / 1000));
    var mins = Math.floor(totalSec / 60);
    var secs = totalSec % 60;
    return pad2(mins) + ":" + pad2(secs);
  }

  function greetingForHour(hour) {
    if (hour < 5) return "LATE NIGHT OPS";
    if (hour < 12) return "GOOD MORNING";
    if (hour < 17) return "GOOD AFTERNOON";
    if (hour < 22) return "GOOD EVENING";
    return "NIGHT SHIFT";
  }

  function esc(str) {
    if (str === null || typeof str === "undefined") return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function uid(prefix) {
    return (prefix || "id") + "_" + (new Date().getTime()).toString(36) + "_" + Math.floor(Math.random() * 10000).toString(36);
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function xhrJson(url, callback) {
    var xhr = new XMLHttpRequest();
    var done = false;
    function finish(err, data) {
      if (done) return;
      done = true;
      callback(err, data);
    }
    try {
      xhr.open("GET", url, true);
      xhr.timeout = 12000;
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) return;
        var parsed = null;
        try {
          parsed = JSON.parse(xhr.responseText || "{}");
        } catch (e) {
          parsed = null;
        }
        if (xhr.status >= 200 && xhr.status < 300 && parsed) {
          finish(null, parsed);
        } else {
          var msg = (parsed && parsed.error) ? parsed.error : ("HTTP " + (xhr.status || "NETWORK_ERR"));
          finish(new Error(msg), parsed);
        }
      };
      xhr.ontimeout = function () {
        finish(new Error("Request timed out"), null);
      };
      xhr.onerror = function () {
        finish(new Error("Network error"), null);
      };
      xhr.send();
    } catch (err) {
      finish(err, null);
    }
  }

  function clamp(num, min, max) {
    return Math.max(min, Math.min(max, num));
  }

  function numOrNull(v) {
    if (v === null || typeof v === "undefined" || v === "") return null;
    var n = Number(v);
    return isNaN(n) ? null : n;
  }

  ORBIT.utils = {
    pad2: pad2,
    todayKey: todayKey,
    shiftDayKey: shiftDayKey,
    formatTime: formatTime,
    formatDateDisplay: formatDateDisplay,
    formatTimestampShort: formatTimestampShort,
    formatDurationMMSS: formatDurationMMSS,
    greetingForHour: greetingForHour,
    esc: esc,
    uid: uid,
    clone: clone,
    xhrJson: xhrJson,
    clamp: clamp,
    numOrNull: numOrNull
  };
})(window);
