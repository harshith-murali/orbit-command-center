#!/usr/bin/env node
/**
 * Strict ES5 Compatibility Validator for public/js/
 * Strips comments and string literals, checks for ES6+ constructs/APIs,
 * and compiles each file with vm.Script.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const JS_ROOT = path.join(__dirname, "..", "public", "js");

function collectJsFiles(dir) {
  let out = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      out = out.concat(collectJsFiles(full));
    } else if (ent.name.endsWith(".js")) {
      out.push(full);
    }
  }
  return out;
}

function stripStringsAndComments(code) {
  let out = "";
  let i = 0;
  const n = code.length;
  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];
    // Line comment
    if (ch === "/" && next === "/") {
      while (i < n && code[i] !== "\n") i++;
      out += " ";
      continue;
    }
    // Block comment
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < n && !(code[i] === "*" && code[i + 1] === "/")) {
        if (code[i] === "\n") out += "\n";
        i++;
      }
      i += 2;
      out += " ";
      continue;
    }
    // String literal (' or ")
    if (ch === "'" || ch === '"') {
      const q = ch;
      i++;
      out += q;
      while (i < n && code[i] !== q) {
        if (code[i] === "\\") i += 2;
        else i++;
      }
      i++;
      out += q;
      continue;
    }
    // Template literal check
    if (ch === "`") {
      out += "`";
      i++;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

const FORBIDDEN_PATTERNS = [
  { name: "let declaration", re: /\blet\s+[a-zA-Z_$]/ },
  { name: "const declaration", re: /\bconst\s+[a-zA-Z_$]/ },
  { name: "arrow function", re: /=>/ },
  { name: "template literal backtick", re: /`/ },
  { name: "ES6 class", re: /\bclass\s+[a-zA-Z_$]/ },
  { name: "async/await", re: /\b(async|await)\b/ },
  { name: "spread/rest operator", re: /\.\.\./ },
  { name: "fetch API", re: /\bfetch\s*\(/ },
  { name: "Promise", re: /\bPromise\b/ },
  { name: "Object.assign", re: /\bObject\.assign\b/ },
  { name: "Array/String .includes", re: /\.includes\s*\(/ },
  { name: "String .startsWith/.endsWith", re: /\.(startsWith|endsWith)\s*\(/ },
  { name: "Array .find/.findIndex", re: /\.(find|findIndex)\s*\(/ },
  { name: "for..of loop", re: /\bfor\s*\([^;)]*\bof\b/ }
];

const files = collectJsFiles(JS_ROOT);
let failures = 0;

for (const file of files) {
  const rel = path.relative(path.join(__dirname, ".."), file);
  const src = fs.readFileSync(file, "utf8");

  try {
    new vm.Script(src, { filename: rel });
  } catch (err) {
    console.error("FAIL [syntax]:", rel, err.message);
    failures++;
    continue;
  }

  const stripped = stripStringsAndComments(src);
  const lines = stripped.split("\n");
  for (let ln = 0; ln < lines.length; ln++) {
    for (const pat of FORBIDDEN_PATTERNS) {
      if (pat.re.test(lines[ln])) {
        console.error("FAIL [ES6+]:", rel + ":" + (ln + 1), "contains", pat.name);
        failures++;
      }
    }
  }
  console.log("OK [ES5]:", rel);
}

if (failures > 0) {
  console.error("ES5 validation failed with", failures, "issue(s).");
  process.exit(1);
}
console.log("All", files.length, "frontend JS files passed strict ES5 validation.");
