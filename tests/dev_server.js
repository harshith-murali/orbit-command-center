#!/usr/bin/env node
/**
 * Local full-stack test & preview server for ORBIT.
 * Serves public/ statically and routes /api/* through api/*.js handlers.
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const url = require("url");

const PUBLIC_DIR = path.join(__dirname, "..", "public");
const API_DIR = path.join(__dirname, "..", "api");
const PORT = parseInt(process.env.PORT || "4173", 10);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function readBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => { raw += chunk; });
    req.on("end", () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); }
      catch (e) { resolve(raw); }
    });
  });
}

function createServer() {
  return http.createServer(async (req, res) => {
    const parsed = url.parse(req.url, true);
    const pathname = parsed.pathname || "/";

    if (pathname.indexOf("/api/") === 0) {
      const fnName = pathname.slice(5).replace(/[^a-zA-Z0-9_-]/g, "");
      if (fnName.indexOf("_") === 0) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Not found" }));
        return;
      }
      const handlerPath = path.join(API_DIR, fnName + ".js");
      if (!fs.existsSync(handlerPath)) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Not found" }));
        return;
      }
      const handler = require(handlerPath);
      const body = await readBody(req);
      const mockReq = {
        method: req.method,
        query: parsed.query || {},
        headers: req.headers,
        body
      };
      const headers = {};
      const mockRes = {
        statusCode: 200,
        setHeader(k, v) { headers[k] = v; },
        status(code) { this.statusCode = code; return this; },
        json(payload) {
          headers["Content-Type"] = "application/json; charset=utf-8";
          res.writeHead(this.statusCode, headers);
          res.end(JSON.stringify(payload));
        },
        end(bodyText) {
          res.writeHead(this.statusCode, headers);
          res.end(bodyText || "");
        }
      };
      Promise.resolve(handler(mockReq, mockRes)).catch((err) => {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
      return;
    }

    let filePath = path.join(PUBLIC_DIR, pathname === "/" ? "index.html" : pathname);
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(PUBLIC_DIR, "index.html");
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
  });
}

if (require.main === module) {
  const srv = createServer();
  srv.listen(PORT, "127.0.0.1", () => {
    console.log("ORBIT local server running at http://127.0.0.1:" + PORT);
  });
}

module.exports = { createServer };
