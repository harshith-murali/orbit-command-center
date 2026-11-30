const https = require("https");

const DEFAULT_HANDLE = "harsha_codes11";
const REQUEST_TIMEOUT_MS = 9000;

function sanitizeHandle(raw, fallback) {
  const clean = String(raw || "").trim().replace(/[^a-zA-Z0-9_.-]/g, "");
  return clean || fallback;
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const req = https.request(
      {
        hostname: parsed.hostname,
        path: parsed.pathname + parsed.search,
        method: "GET",
        headers: {
          "User-Agent": "ORBIT-Command-Center/1.0"
        },
        timeout: REQUEST_TIMEOUT_MS
      },
      (resp) => {
        let data = "";
        resp.on("data", (chunk) => {
          data += chunk;
        });
        resp.on("end", () => {
          let json;
          try {
            json = JSON.parse(data);
          } catch (err) {
            return reject(new Error("Invalid JSON from Codeforces (HTTP " + resp.statusCode + ")"));
          }
          if (resp.statusCode < 200 || resp.statusCode >= 300 || json.status !== "OK") {
            return reject(new Error(json.comment || "Codeforces HTTP " + resp.statusCode));
          }
          resolve(json.result);
        });
      }
    );
    req.on("timeout", () => {
      req.destroy(new Error("Codeforces request timed out"));
    });
    req.on("error", reject);
    req.end();
  });
}

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  const handle = sanitizeHandle(req.query && req.query.handle, DEFAULT_HANDLE);
  const fresh = req.query && req.query.fresh === "1";

  res.setHeader(
    "Cache-Control",
    fresh ? "no-store" : "s-maxage=300, stale-while-revalidate=600"
  );

  const encoded = encodeURIComponent(handle);

  try {
    const [infoRes, ratingRes, statusRes] = await Promise.all([
      getJson("https://codeforces.com/api/user.info?handles=" + encoded),
      getJson("https://codeforces.com/api/user.rating?handle=" + encoded).catch(() => []),
      getJson("https://codeforces.com/api/user.status?handle=" + encoded + "&from=1&count=500")
    ]);

    const user = infoRes && infoRes[0];
    if (!user) {
      return res.status(404).json({
        ok: false,
        source: "codeforces-api",
        handle,
        fetchedAt: Date.now(),
        error: "Codeforces handle not found"
      });
    }

    const contests = (Array.isArray(ratingRes) ? ratingRes : []).map((c) => ({
      contestId: c.contestId,
      contestName: c.contestName,
      rank: c.rank,
      oldRating: c.oldRating,
      newRating: c.newRating,
      delta: c.newRating - c.oldRating,
      timestamp: c.ratingUpdateTimeSeconds * 1000
    }));

    const submissions = Array.isArray(statusRes) ? statusRes : [];
    const solvedMap = {};
    const activityByDay = {};

    for (let i = 0; i < submissions.length; i++) {
      const s = submissions[i];
      const day = new Date(s.creationTimeSeconds * 1000).toISOString().slice(0, 10);
      activityByDay[day] = (activityByDay[day] || 0) + 1;
      if (s.verdict === "OK" && s.problem) {
        const key = (s.problem.contestId || "x") + "-" + (s.problem.index || s.problem.name);
        solvedMap[key] = true;
      }
    }

    const recentSubmissions = submissions.slice(0, 20).map((s) => ({
      id: s.id,
      contestId: s.problem ? s.problem.contestId : s.contestId,
      index: s.problem ? s.problem.index : "",
      name: s.problem ? s.problem.name : "Unknown",
      problemRating: s.problem && s.problem.rating ? s.problem.rating : null,
      tags: s.problem && Array.isArray(s.problem.tags) ? s.problem.tags.slice(0, 3) : [],
      verdict: s.verdict || "UNKNOWN",
      language: s.programmingLanguage || "",
      timestamp: s.creationTimeSeconds * 1000
    }));

    return res.status(200).json({
      ok: true,
      source: "codeforces-api",
      handle: user.handle,
      profileUrl: "https://codeforces.com/profile/" + encodeURIComponent(user.handle),
      fetchedAt: Date.now(),
      profile: {
        handle: user.handle,
        rating: typeof user.rating === "number" ? user.rating : null,
        maxRating: typeof user.maxRating === "number" ? user.maxRating : null,
        rank: user.rank || "unrated",
        maxRank: user.maxRank || "unrated",
        contribution: user.contribution || 0,
        lastOnlineMs: user.lastOnlineTimeSeconds ? user.lastOnlineTimeSeconds * 1000 : null
      },
      stats: {
        problemsSolved: Object.keys(solvedMap).length,
        submissionsFetched: submissions.length,
        contestsCount: contests.length
      },
      contests,
      activityByDay,
      recentSubmissions
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      source: "codeforces-api",
      handle,
      fetchedAt: Date.now(),
      error: err && err.message ? err.message : "Failed to fetch Codeforces statistics"
    });
  }
};
