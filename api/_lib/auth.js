/**
 * Server-side authentication guard for ORBIT personal data endpoints.
 * Requires ORBIT_API_KEY via Authorization: Bearer <key> or X-Orbit-Key: <key>.
 */
function extractKey(req) {
  const headers = (req && req.headers) || {};
  const xKey = headers["x-orbit-key"] || headers["X-Orbit-Key"];
  if (xKey) return String(xKey).trim();
  const auth = headers.authorization || headers.Authorization || "";
  if (auth.toLowerCase().indexOf("bearer ") === 0) {
    return auth.slice(7).trim();
  }
  return "";
}

function authorizeRequest(req, res) {
  const expected = process.env.ORBIT_API_KEY;
  if (!expected) {
    if (process.env.VERCEL === "1" && req.method !== "GET") {
      res.status(503).json({
        ok: false,
        error: "Server authentication (ORBIT_API_KEY) is not configured."
      });
      return false;
    }
    if (process.env.VERCEL === "1") {
      res.status(503).json({
        ok: false,
        error: "Server authentication (ORBIT_API_KEY) is not configured."
      });
      return false;
    }
    return true;
  }

  const provided = extractKey(req);
  if (!provided || provided !== expected) {
    res.status(401).json({
      ok: false,
      error: "Unauthorized: valid ORBIT_API_KEY required."
    });
    return false;
  }
  return true;
}

module.exports = { authorizeRequest };
