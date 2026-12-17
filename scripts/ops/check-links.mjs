#!/usr/bin/env node
// scripts/ops/check-links.mjs — fail the build on an internal link that leads nowhere.
//
//   npm run build && npm run links:check
//
// Reads every .html file in dist/ (Astro pages and the standalone pages copied
// from public/), resolves each href/src/srcset against its page, and checks a
// file in dist/ or a rule in dist/_redirects answers it. Outbound links are not
// checked here (see links-lib.mjs). Read-only; exits 1 when anything is broken.

import { readFile, readdir, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findBroken, parseRedirects } from "./links-lib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIST = path.join(ROOT, "dist");

/** Every .html file under a directory, as paths relative to it. */
async function htmlFiles(dir, base = dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await htmlFiles(full, base)));
    else if (entry.name.endsWith(".html")) out.push(path.relative(base, full));
  }
  return out;
}

async function main() {
  if (!existsSync(DIST) || !(await stat(DIST)).isDirectory()) {
    throw new Error("dist/ not found: run `npm run build` first");
  }
  const files = await htmlFiles(DIST);
  const pages = await Promise.all(files.map(async (file) => ({ file, html: await readFile(path.join(DIST, file), "utf8") })));
  const redirectsFile = path.join(DIST, "_redirects");
  const redirects = existsSync(redirectsFile) ? parseRedirects(await readFile(redirectsFile, "utf8")) : new Set();
  const exists = (rel) => existsSync(path.join(DIST, rel));

  const broken = findBroken(pages, exists, redirects);
  if (!broken.length) {
    console.log(`links: ${pages.length} pages, every internal link resolves`);
    return;
  }
  for (const { page, ref } of broken) console.error(`${page}  →  ${ref}`);
  console.error(`\nlinks: ${broken.length} broken internal link(s) across ${new Set(broken.map((b) => b.page)).size} page(s)`);
  process.exit(1);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
