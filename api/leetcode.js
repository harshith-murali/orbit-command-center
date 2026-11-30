const https = require("https");

const DEFAULT_USERNAME = "geekycoder11";
const REQUEST_TIMEOUT_MS = 9000;

function sanitizeHandle(raw, fallback) {
  const clean = String(raw || "").trim().replace(/[^a-zA-Z0-9_-]/g, "");
  return clean || fallback;
}

function postJson(url, payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const parsed = new URL(url);
    const req = https.request(
      {
        hostname: parsed.hostname,
        path: parsed.pathname + parsed.search,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
          "User-Agent": "Mozilla/5.0 (compatible; ORBIT-Dashboard/1.0)",
          Referer: "https://leetcode.com"
        },
        timeout: REQUEST_TIMEOUT_MS
      },
      (resp) => {
        let data = "";
        resp.on("data", (chunk) => {
          data += chunk;
        });
        resp.on("end", () => {
          if (resp.statusCode < 200 || resp.statusCode >= 300) {
            return reject(new Error("LeetCode HTTP " + resp.statusCode));
          }
          try {
            resolve(JSON.parse(data));
          } catch (err) {
            reject(new Error("Invalid JSON from LeetCode"));
          }
        });
      }
    );
    req.on("timeout", () => {
      req.destroy(new Error("LeetCode request timed out"));
    });
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

function parseCalendar(rawCalendar) {
  const byDay = {};
  if (!rawCalendar) return byDay;
  try {
    const obj = typeof rawCalendar === "string" ? JSON.parse(rawCalendar) : rawCalendar;
    const keys = Object.keys(obj || {});
    for (let i = 0; i < keys.length; i++) {
      const tsSec = parseInt(keys[i], 10);
      const count = Number(obj[keys[i]]) || 0;
      if (!isNaN(tsSec) && count > 0) {
        const d = new Date(tsSec * 1000);
        const day = d.toISOString().slice(0, 10);
        byDay[day] = (byDay[day] || 0) + count;
      }
    }
  } catch (e) {
    // Ignore malformed calendar string
  }
  return byDay;
}

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  const username = sanitizeHandle(req.query && req.query.username, DEFAULT_USERNAME);
  const fresh = req.query && req.query.fresh === "1";

  res.setHeader(
    "Cache-Control",
    fresh ? "no-store" : "s-maxage=300, stale-while-revalidate=600"
  );

  const query = [
    "query getLeetCodeProfile($username: String!) {",
    "  matchedUser(username: $username) {",
    "    username",
    "    profile { ranking reputation realName }",
    "    submitStats {",
    "      acSubmissionNum { difficulty count submissions }",
    "      totalSubmissionNum { difficulty count submissions }",
    "    }",
    "    userCalendar { streak totalActiveDays submissionCalendar }",
    "  }",
    "  recentAcSubmissionList(username: $username, limit: 15) {",
    "    id title titleSlug timestamp",
    "  }",
    "}"
  ].join("\n");

  try {
    const json = await postJson("https://leetcode.com/graphql", {
      query,
      variables: { username }
    });

    if (json.errors && !json.data) {
      return res.status(502).json({
        ok: false,
        source: "leetcode-graphql",
        username,
        fetchedAt: Date.now(),
        error: json.errors[0] && json.errors[0].message ? json.errors[0].message : "GraphQL error"
      });
    }

    const user = json.data && json.data.matchedUser;
    if (!user) {
      return res.status(404).json({
        ok: false,
        source: "leetcode-graphql",
        username,
        fetchedAt: Date.now(),
        error: "LeetCode user not found"
      });
    }

    const acList = (user.submitStats && user.submitStats.acSubmissionNum) || [];
    const byDiff = {};
    for (let i = 0; i < acList.length; i++) {
      byDiff[acList[i].difficulty] = acList[i];
    }

    const recentRaw = (json.data && json.data.recentAcSubmissionList) || [];
    const recentSubmissions = recentRaw.map((item) => ({
      id: item.id,
      title: item.title,
      titleSlug: item.titleSlug,
      timestamp: Number(item.timestamp) * 1000,
      url: "https://leetcode.com/problems/" + item.titleSlug + "/"
    }));

    const cal = user.userCalendar || {};
    const activityByDay = parseCalendar(cal.submissionCalendar);

    return res.status(200).json({
      ok: true,
      source: "leetcode-graphql",
      username: user.username,
      profileUrl: "https://leetcode.com/u/" + encodeURIComponent(user.username) + "/",
      fetchedAt: Date.now(),
      stats: {
        totalSolved: byDiff.All ? byDiff.All.count : null,
        easySolved: byDiff.Easy ? byDiff.Easy.count : null,
        mediumSolved: byDiff.Medium ? byDiff.Medium.count : null,
        hardSolved: byDiff.Hard ? byDiff.Hard.count : null,
        totalSubmissions: byDiff.All ? byDiff.All.submissions : null,
        ranking: user.profile ? user.profile.ranking : null,
        streak: typeof cal.streak === "number" ? cal.streak : null,
        totalActiveDays: typeof cal.totalActiveDays === "number" ? cal.totalActiveDays : null
      },
      activityByDay,
      recentSubmissions
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      source: "leetcode-graphql",
      username,
      fetchedAt: Date.now(),
      error: err && err.message ? err.message : "Failed to fetch LeetCode statistics"
    });
  }
};
