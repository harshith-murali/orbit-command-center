#!/usr/bin/env node
/**
 * Tests all Vercel serverless handlers locally against live APIs and error cases.
 */
const assert = require("assert");
const health = require("../api/health");
const leetcode = require("../api/leetcode");
const codeforces = require("../api/codeforces");
const github = require("../api/github");

function invoke(handler, query) {
  return new Promise((resolve) => {
    const headers = {};
    const res = {
      statusCode: 200,
      setHeader(k, v) {
        headers[k.toLowerCase()] = v;
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        resolve({ status: this.statusCode, headers, body: payload });
      },
      end() {
        resolve({ status: this.statusCode, headers, body: null });
      }
    };
    Promise.resolve(handler({ method: "GET", query: query || {} }, res)).catch((err) => {
      resolve({ status: 500, headers, body: { ok: false, error: err.message } });
    });
  });
}

(async () => {
  let passed = 0;

  // 1. Health
  const h = await invoke(health, {});
  assert.strictEqual(h.status, 200);
  assert.strictEqual(h.body.ok, true);
  console.log("PASS /api/health:", h.body.node);
  passed++;

  // 2. LeetCode live
  const lc = await invoke(leetcode, { username: "geekycoder11" });
  assert.strictEqual(lc.status, 200, "LeetCode status: " + JSON.stringify(lc.body));
  assert.strictEqual(lc.body.ok, true);
  assert.ok(lc.body.stats.totalSolved > 0, "Expected totalSolved > 0");
  console.log("PASS /api/leetcode (geekycoder11): solved =", lc.body.stats.totalSolved,
    "E/M/H =", lc.body.stats.easySolved + "/" + lc.body.stats.mediumSolved + "/" + lc.body.stats.hardSolved);
  passed++;

  // 3. Codeforces live
  const cf = await invoke(codeforces, { handle: "harsha_codes11" });
  assert.strictEqual(cf.status, 200, "Codeforces status: " + JSON.stringify(cf.body));
  assert.strictEqual(cf.body.ok, true);
  assert.strictEqual(cf.body.profile.handle, "harsha_codes11");
  assert.ok(cf.body.stats.problemsSolved >= 0);
  console.log("PASS /api/codeforces (harsha_codes11): rating =", cf.body.profile.rating,
    "max =", cf.body.profile.maxRating, "contests =", cf.body.contests.length);
  passed++;

  // 4. GitHub live
  const gh = await invoke(github, { username: "harshith-murali" });
  assert.strictEqual(gh.status, 200, "GitHub status: " + JSON.stringify(gh.body));
  assert.strictEqual(gh.body.ok, true);
  assert.strictEqual(gh.body.profile.login, "harshith-murali");
  assert.ok(gh.body.profile.publicRepos > 0);
  console.log("PASS /api/github (harshith-murali): publicRepos =", gh.body.profile.publicRepos,
    "recentEvents =", gh.body.recentEvents.length);
  passed++;

  // 5. Error cases must NOT return fake zeros with ok: true
  const lcErr = await invoke(leetcode, { username: "orbit_nonexistent_xyz_998877" });
  assert.notStrictEqual(lcErr.status, 200);
  assert.strictEqual(lcErr.body.ok, false);
  console.log("PASS /api/leetcode error handling:", lcErr.status, lcErr.body.error);
  passed++;

  const cfErr = await invoke(codeforces, { handle: "orbit_nonexistent_xyz_998877" });
  assert.notStrictEqual(cfErr.status, 200);
  assert.strictEqual(cfErr.body.ok, false);
  console.log("PASS /api/codeforces error handling:", cfErr.status, cfErr.body.error);
  passed++;

  const ghErr = await invoke(github, { username: "orbit-nonexistent-xyz-998877" });
  assert.notStrictEqual(ghErr.status, 200);
  assert.strictEqual(ghErr.body.ok, false);
  console.log("PASS /api/github error handling:", ghErr.status, ghErr.body.error);
  passed++;

  console.log("All", passed, "API integration & error-handling tests passed.");
})();
