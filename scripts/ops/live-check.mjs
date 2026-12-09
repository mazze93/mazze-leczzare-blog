#!/usr/bin/env node
// scripts/ops/live-check.mjs — smoke-check the deployed site.
//
//   node scripts/ops/live-check.mjs                     checks https://mazzeleczzare.com
//   node scripts/ops/live-check.mjs https://x.pages.dev checks a preview instead
//
// Run by .github/workflows/live-check.yml after every production deploy. The
// rules and the page list live in live-check-lib.mjs. Read-only: GET and HEAD
// requests only, no credentials. Exits 1 and prints every problem when any
// check fails, so one red run shows the whole picture.

import { PAGES, SITE, fontUrls, isChallenge, pageProblems, routeProblems, stylesheetUrls } from "./live-check-lib.mjs";

const base = (process.argv[2] ?? SITE).replace(/\/$/, "");
const origin = new URL(base).origin;
// The Access rule on /login/ exists on the production hostname only, so a
// preview run skips that one expectation instead of reporting it as broken.
const pages = base === SITE ? PAGES : PAGES.filter((p) => p.expect !== "access");
const HEADERS = { "User-Agent": "mazzeleczzare-live-check (+https://github.com/mazze93/mazze-leczzare-blog)" };

/** fetch with three tries and exponential backoff; a deploy can take a moment to reach every edge. */
async function get(url, init = {}, attempt = 0) {
  try {
    const res = await fetch(url, { headers: HEADERS, redirect: "manual", ...init });
    if (res.status >= 500 && attempt < 2) throw new Error(`HTTP ${res.status}`);
    return res;
  } catch (err) {
    if (attempt >= 2) throw err;
    await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
    return get(url, init, attempt + 1);
  }
}

/** Follow same-origin redirects (Pages adds trailing slashes); stop at anything else. */
async function follow(url, hops = 0) {
  const res = await get(url);
  const location = res.headers.get("location");
  if (res.status >= 300 && res.status < 400 && location && hops < 3) {
    const next = new URL(location, url);
    if (next.origin === origin) return follow(next.href, hops + 1);
  }
  return res;
}

/** Fonts a page needs, from its inline styles and its same-origin stylesheets. */
async function fontsOf(html, pageUrl) {
  const urls = new Set(fontUrls(html, pageUrl, origin));
  for (const css of stylesheetUrls(html, pageUrl, origin)) {
    const res = await get(css);
    if (res.ok) for (const f of fontUrls(await res.text(), css, origin)) urls.add(f);
  }
  return [...urls];
}

/** A Cloudflare bot challenge: the request never reached the site, so there is nothing to judge. */
const challenged = (page) => ({ problems: [], fonts: [], skipped: `${page.path} was not checked: Cloudflare answered with a bot challenge` });

async function checkPage(page) {
  const url = base + page.path;
  const first = await get(url);
  if (isChallenge(first.headers)) return challenged(page);
  const problems = routeProblems(page, { status: first.status, location: first.headers.get("location") });
  if (page.expect !== "page" || problems.length) return { problems, fonts: [] };

  const res = await follow(url);
  if (isChallenge(res.headers)) return challenged(page);
  const html = res.status === 200 ? await res.text() : "";
  problems.push(...pageProblems(page, { status: res.status, headers: res.headers, html }));
  return { problems, fonts: html ? await fontsOf(html, res.url || url) : [] };
}

async function main() {
  const problems = [];
  const skipped = [];
  const fonts = new Set();
  for (const page of pages) {
    const result = await checkPage(page);
    problems.push(...result.problems);
    if (result.skipped) skipped.push(result.skipped);
    for (const f of result.fonts) fonts.add(f);
  }
  // GET, not HEAD: Cloudflare Fonts answers HEAD on /cf-fonts/ with 404 while
  // serving the same file to GET. The body is discarded unread.
  for (const font of fonts) {
    const res = await get(font);
    await res.body?.cancel();
    if (isChallenge(res.headers)) skipped.push(`font ${new URL(font).pathname} was not checked: bot challenge`);
    else if (res.status !== 200) problems.push(`font ${new URL(font).pathname} answered ${res.status}`);
  }

  // A challenge proves nothing either way: say so, as a warning in the run.
  const warn = process.env.GITHUB_ACTIONS ? "::warning::" : "! ";
  for (const s of skipped) console.log(`${warn}${s}`);
  if (skipped.length === pages.length) problems.push("every route was challenged, so nothing on the live site was checked");

  if (!problems.length) {
    const checked = pages.length - skipped.filter((s) => !s.startsWith("font ")).length;
    console.log(`live-check: ${base} — ${checked} of ${pages.length} routes and ${fonts.size} fonts healthy`);
    return;
  }
  for (const p of problems) console.error(`✗ ${p}`);
  console.error(`\nlive-check: ${problems.length} problem(s) on ${base}`);
  process.exit(1);
}

main().catch((err) => {
  console.error(`live-check: could not finish: ${err.message}`);
  process.exit(1);
});
