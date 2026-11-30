const https = require("https");

const DEFAULT_USERNAME = "harshith-murali";
const REQUEST_TIMEOUT_MS = 9000;

function sanitizeHandle(raw, fallback) {
  const clean = String(raw || "").trim().replace(/[^a-zA-Z0-9-]/g, "");
  return clean || fallback;
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const headers = {
      "User-Agent": "ORBIT-Command-Center/1.0",
      Accept: "application/vnd.github+json"
    };
    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = "Bearer " + process.env.GITHUB_TOKEN;
    }

    const req = https.request(
      {
        hostname: parsed.hostname,
        path: parsed.pathname + parsed.search,
        method: "GET",
        headers,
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
            return reject(new Error("Invalid JSON from GitHub (HTTP " + resp.statusCode + ")"));
          }
          if (resp.statusCode < 200 || resp.statusCode >= 300) {
            return reject(new Error((json && json.message) || "GitHub HTTP " + resp.statusCode));
          }
          resolve(json);
        });
      }
    );
    req.on("timeout", () => {
      req.destroy(new Error("GitHub request timed out"));
    });
    req.on("error", reject);
    req.end();
  });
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

  const encoded = encodeURIComponent(username);

  try {
    const [user, reposRaw, eventsRaw] = await Promise.all([
      getJson("https://api.github.com/users/" + encoded),
      getJson("https://api.github.com/users/" + encoded + "/repos?sort=pushed&per_page=30"),
      getJson("https://api.github.com/users/" + encoded + "/events/public?per_page=30").catch(() => [])
    ]);

    const repos = (Array.isArray(reposRaw) ? reposRaw : []).slice(0, 20).map((r) => ({
      id: r.id,
      name: r.name,
      fullName: r.full_name,
      description: r.description || "",
      language: r.language || "—",
      stars: r.stargazers_count || 0,
      forks: r.forks_count || 0,
      pushedAt: r.pushed_at,
      updatedAt: r.updated_at,
      htmlUrl: r.html_url,
      isFork: Boolean(r.fork)
    }));

    const eventsArr = Array.isArray(eventsRaw) ? eventsRaw : [];
    const activityByDay = {};
    let recentCommitsCount = 0;

    const recentEvents = eventsArr.slice(0, 20).map((ev) => {
      const day = ev.created_at ? ev.created_at.slice(0, 10) : "";
      if (day) {
        activityByDay[day] = (activityByDay[day] || 0) + 1;
      }
      const commits =
        ev.payload && Array.isArray(ev.payload.commits) ? ev.payload.commits : [];
      const commitCount =
        ev.type === "PushEvent"
          ? (typeof ev.payload.size === "number" ? ev.payload.size : commits.length || 1)
          : 0;
      recentCommitsCount += commitCount;
      return {
        id: ev.id,
        type: ev.type,
        repo: ev.repo ? ev.repo.name : "",
        createdAt: ev.created_at,
        commitCount,
        message: commits[0] && commits[0].message ? commits[0].message.split("\n")[0] : "",
        ref: ev.payload && ev.payload.ref ? ev.payload.ref.replace("refs/heads/", "") : ""
      };
    });

    return res.status(200).json({
      ok: true,
      source: "github-rest-public",
      username: user.login,
      profileUrl: user.html_url,
      fetchedAt: Date.now(),
      scopeNote: "Public GitHub repositories and public events only.",
      profile: {
        login: user.login,
        name: user.name || user.login,
        bio: user.bio || "",
        publicRepos: user.public_repos,
        followers: user.followers,
        following: user.following,
        createdAt: user.created_at
      },
      stats: {
        publicRepos: user.public_repos,
        recentEventsCount: eventsArr.length,
        recentCommitsCount
      },
      repos,
      activityByDay,
      recentEvents
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      source: "github-rest-public",
      username,
      fetchedAt: Date.now(),
      error: err && err.message ? err.message : "Failed to fetch GitHub statistics"
    });
  }
};
