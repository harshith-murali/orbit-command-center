/**
 * Health check endpoint for ORBIT diagnostics.
 */
module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    ok: true,
    service: "orbit-api",
    timestamp: Date.now(),
    node: process.version
  });
};
