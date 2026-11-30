/* Pure ES5 Utilities with Asia/Kolkata Timezone Support for ORBIT */
(function (global) {
  "use strict";

  var ORBIT = global.ORBIT || (global.ORBIT = {});
  var IST_OFFSET_MS = 330 * 60 * 1000;

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function toKolkataDate(dateObj) {
    var base = dateObj ? new Date(dateObj.getTime ? dateObj.getTime() : dateObj) : new Date();
    return new Date(base.getTime() + IST_OFFSET_MS);
  }

  function todayKey(dateObj) {
    var ist = toKolkataDate(dateObj);
    return ist.getUTCFullYear() + "-" + pad2(ist.getUTCMonth() + 1) + "-" + pad2(ist.getUTCDate());
  }

  function shiftDayKey(daysAgo) {
    var nowMs = new Date().getTime();
    return todayKey(new Date(nowMs - daysAgo * 86400000));
  }

  function formatTime(dateObj, use24h) {
    var ist = toKolkataDate(dateObj);
    var h = ist.getUTCHours();
    var m = pad2(ist.getUTCMinutes());
    var s = pad2(ist.getUTCSeconds());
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
    var ist = toKolkataDate(dateObj);
    var days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    var months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    return days[ist.getUTCDay()] + " · " + pad2(ist.getUTCDate()) + " " + months[ist.getUTCMonth()] + " " + ist.getUTCFullYear() + " IST";
  }

  function formatTimestampShort(ms) {
    if (!ms) return "NEVER";
    var ist = toKolkataDate(new Date(ms));
    if (isNaN(ist.getTime())) return "UNKNOWN";
    return pad2(ist.getUTCMonth() + 1) + "/" + pad2(ist.getUTCDate()) + " " + pad2(ist.getUTCHours()) + ":" + pad2(ist.getUTCMinutes());
  }

  function formatDurationMMSS(ms) {
    var totalSec = Math.max(0, Math.ceil(ms / 1000));
    var mins = Math.floor(totalSec / 60);
    var secs = totalSec % 60;
    return pad2(mins) + ":" + pad2(secs);
  }

  function greetingForHour(hour) {
    if (hour < 5) return "Late Night Ops";
    if (hour < 12) return "Good Morning";
    if (hour < 17) return "Good Afternoon";
    if (hour < 22) return "Good Evening";
    return "Night Shift";
  }

  function getKolkataHour(dateObj) {
    return toKolkataDate(dateObj).getUTCHours();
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

  function xhrRequest(method, url, bodyObj, headersObj, callback) {
    var xhr = new XMLHttpRequest();
    var done = false;
    function finish(err, data, status) {
      if (done) return;
      done = true;
      callback(err, data, status);
    }
    try {
      xhr.open(method, url, true);
      xhr.timeout = 12000;
      if (bodyObj !== null && typeof bodyObj !== "undefined") {
        xhr.setRequestHeader("Content-Type", "application/json");
      }
      if (headersObj) {
        var k;
        for (k in headersObj) {
          if (headersObj.hasOwnProperty(k) && headersObj[k]) {
            xhr.setRequestHeader(k, headersObj[k]);
          }
        }
      }
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) return;
        var parsed = null;
        try {
          parsed = JSON.parse(xhr.responseText || "{}");
        } catch (e) {
          parsed = null;
        }
        if (xhr.status >= 200 && xhr.status < 300 && parsed) {
          finish(null, parsed, xhr.status);
        } else {
          var msg = (parsed && parsed.error) ? parsed.error : ("HTTP " + (xhr.status || "NETWORK_ERR"));
          finish(new Error(msg), parsed, xhr.status);
        }
      };
      xhr.ontimeout = function () {
        finish(new Error("Request timed out"), null, 0);
      };
      xhr.onerror = function () {
        finish(new Error("Network error"), null, 0);
      };
      xhr.send(bodyObj !== null && typeof bodyObj !== "undefined" ? JSON.stringify(bodyObj) : null);
    } catch (err) {
      finish(err, null, 0);
    }
  }

  function xhrJson(url, callback) {
    xhrRequest("GET", url, null, null, function (err, data) {
      callback(err, data);
    });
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
    getKolkataHour: getKolkataHour,
    esc: esc,
    uid: uid,
    clone: clone,
    xhrRequest: xhrRequest,
    xhrJson: xhrJson,
    numOrNull: numOrNull
  };
})(window);
