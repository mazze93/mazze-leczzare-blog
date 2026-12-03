#!/usr/bin/env node
// csp-hashes.mjs — the script lock's allowlist, derived from the build.
//
// The site CSP (functions/utils/csp.ts) allows an inline <script> only when its
// SHA-256 is listed in functions/utils/csp-hashes.generated.ts. This script
// reads every built page in dist/ and either writes that list (--write) or
// fails when the committed list no longer matches the build (--check, the
// default; run by `npm run check` and CI).
//
// Why the list is committed and never regenerated during the deploy build:
// a list rebuilt at deploy time would trust whatever ended up in the HTML,
// including a script that arrived through content (/api/ingest commits
// straight to main). A committed list means a new inline script ships only
// when someone reviews the diff that adds its hash. Anything else is blocked
// in production: the break lands in the right place.
//
// Why the list is site-wide rather than per page: <ClientRouter /> swaps pages
// without a new response, so the CSP of the page a visitor landed on must
// already allow the inline scripts of every page they can navigate to.
//
// /artifacts/* is excluded: those pages run under ARTIFACT_CSP, which still
// allows inline script (tessera-class-closure uses onclick= attributes).
//
// --check also fails on inline event handlers (onclick=, onerror=, ...) and
// javascript: URLs outside /artifacts/, because no hash can allow those.
//
// Usage (repo root, after `npm run build`):
//   node scripts/ops/csp-hashes.mjs --write   # update the committed list
//   node scripts/ops/csp-hashes.mjs           # verify it (exit 1 on drift)

import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

// ── Paths ────────────────────────────────────────────────────────────────────

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const DIST = join(ROOT, "dist");
const OUT = join(ROOT, "functions", "utils", "csp-hashes.generated.ts");

// ── HTML scanning (pure) ─────────────────────────────────────────────────────

// Attributes may hold quoted ">" characters, so match quoted runs explicitly.
// The end tag follows the HTML tokenizer: "</script" ends the element when the
// next character is whitespace, "/" or ">", and anything up to ">" is ignored
// (so "</script\t\n bar>" closes it too).
const SCRIPT_RE = /<script\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/script(?=[\s/>])[^>]*>/gi;
const HANDLER_RE = /<[a-z][a-z0-9-]*\b(?:[^>"']|"[^"]*"|'[^']*')*?\s(on[a-z]+)\s*=/gi;
const JS_URL_RE = /\b(?:href|src|action|formaction)\s*=\s*["']?\s*javascript:/gi;
// Types the browser never executes as script, so CSP never evaluates them.
const DATA_TYPES = new Set(["application/ld+json", "application/json", "text/template", "text/plain"]);

/** sha256-<base64> of a script body, as a browser computes it for CSP. */
function cspHash(body) {
  // The HTML parser normalises CRLF and lone CR to LF before hashing.
  const normalised = body.replace(/\r\n?/g, "\n");
  return `sha256-${createHash("sha256").update(normalised, "utf8").digest("base64")}`;
}

/** Hashes of every executable inline script in one HTML document. */
function inlineScriptHashes(html) {
  const hashes = new Set();
  for (const [, attrs, body] of html.matchAll(SCRIPT_RE)) {
    if (/\bsrc\s*=/i.test(attrs)) continue;
    const type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs)?.[1]?.toLowerCase();
    if (type && DATA_TYPES.has(type)) continue;
    if (!body.trim()) continue;
    hashes.add(cspHash(body));
  }
  return hashes;
}

/** Inline handler attribute names and javascript: URL count in one document. */
function unhashableScript(html) {
  const handlers = [...html.matchAll(HANDLER_RE)].map((m) => m[1].toLowerCase());
  const jsUrls = [...html.matchAll(JS_URL_RE)].length;
  return { handlers, jsUrls };
}

// ── File walking ─────────────────────────────────────────────────────────────

function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.name.endsWith(".html") ? [path] : [];
  });
}

function isArtifact(file) {
  return relative(DIST, file).split(sep)[0] === "artifacts";
}

// ── Main ─────────────────────────────────────────────────────────────────────

function scan() {
  const hashes = new Map(); // hash -> pages
  const problems = [];
  let files;
  try {
    files = htmlFiles(DIST).filter((f) => !isArtifact(f));
  } catch {
    console.error("csp-hashes: dist/ not found. Run `npm run build` first.");
    process.exit(2);
  }
  for (const file of files) {
    const html = readFileSync(file, "utf8");
    const page = relative(DIST, file);
    for (const h of inlineScriptHashes(html)) hashes.set(h, [...(hashes.get(h) ?? []), page]);
    const { handlers, jsUrls } = unhashableScript(html);
    if (handlers.length) problems.push(`${page}: inline handler(s) ${[...new Set(handlers)].join(", ")}`);
    if (jsUrls) problems.push(`${page}: ${jsUrls} javascript: URL(s)`);
  }
  return { hashes, problems, pages: files.length };
}

function render(hashes) {
  const lines = [...hashes.keys()].sort().map((h) => `  "'${h}'",`);
  return [
    "// GENERATED by scripts/ops/csp-hashes.mjs --write. Do not edit by hand.",
    "//",
    "// SHA-256 of every inline <script> the build ships outside /artifacts/.",
    "// functions/utils/csp.ts puts these in script-src; an inline script whose",
    "// hash is missing here is blocked in production. After changing an inline",
    "// script (or bumping Astro/Vite, which can change minified output), run",
    "// `npm run build && npm run csp:hashes` and commit this file.",
    "",
    "export const SCRIPT_HASHES: readonly string[] = [",
    ...lines,
    "];",
    "",
  ].join("\n");
}

const mode = process.argv.includes("--write") ? "write" : "check";
const { hashes, problems, pages } = scan();

if (problems.length) {
  console.error("csp-hashes: script the lock cannot allow by hash:");
  for (const p of problems) console.error(`  - ${p}`);
  console.error("Move the handler into a <script> (addEventListener) instead.");
  process.exit(1);
}

const expected = render(hashes);
if (mode === "write") {
  writeFileSync(OUT, expected);
  console.log(`csp-hashes: wrote ${hashes.size} hashes from ${pages} pages to ${relative(ROOT, OUT)}`);
  process.exit(0);
}

let committed = "";
try {
  committed = readFileSync(OUT, "utf8");
} catch {
  // Missing file is drift like any other.
}
if (committed !== expected) {
  const have = new Set(committed.match(/sha256-[A-Za-z0-9+/=]+/g) ?? []);
  const want = [...hashes.keys()];
  const missing = want.filter((h) => !have.has(h));
  const stale = [...have].filter((h) => !hashes.has(h));
  console.error("csp-hashes: the committed allowlist does not match this build.");
  for (const h of missing) console.error(`  + ${h}  (${hashes.get(h).slice(0, 3).join(", ")})`);
  for (const h of stale) console.error(`  - ${h}  (no longer in the build)`);
  console.error("Review the scripts above, then: npm run csp:hashes && git add functions/utils/csp-hashes.generated.ts");
  process.exit(1);
}
console.log(`csp-hashes: ${hashes.size} hashes match ${pages} pages`);
