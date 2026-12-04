#!/usr/bin/env node
// scripts/cathedral/build.mjs — refresh the Cathedral's brick snapshot.
//
//   node scripts/cathedral/build.mjs            fetch GitHub, write src/data/cathedral/bricks.json
//   node scripts/cathedral/build.mjs --offline  re-classify the committed snapshot only (no network)
//
// The page itself (/cathedral/) is an Astro route: src/pages/cathedral/index.astro
// reads bricks.json and structure.json at build time, so `npm run build` after
// this script is what reaches the site. Reads only public GitHub data;
// GITHUB_TOKEN is optional and only raises the rate limit.
// Side effect: writes src/data/cathedral/bricks.json, but only when something
// changed (see snapshotChanged in lib.mjs), so a scheduled run with nothing new
// leaves the tree clean and .github/workflows/refresh-cathedral.yml commits nothing.
// --offline always rewrites (it exists to apply a classification change).

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { classifyKind, bricksFromPulls, bricksFromCommits, wetFromPulls, keystonesFromReleases, sortBricks, snapshotChanged } from "./lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const SNAPSHOT = path.join(ROOT, "src/data/cathedral/bricks.json");
const OWNER = "mazze93";
/** Which repos are drawn, and what one brick means in each. */
const REPOS = [
  { repo: "stele", unit: "pull" },
  { repo: "stratum", unit: "pull" },
  { repo: "temenos", unit: "commit" }, // 3 PRs only; its history is direct commits on main
];

/* ---------- GitHub ---------- */
async function gh(pathAndQuery, attempt = 0) {
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "cathedral-build" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com/${pathAndQuery}`, { headers });
  if (res.ok) return res.json();
  if (attempt < 3 && (res.status >= 500 || res.status === 429)) {
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt)); // exponential backoff
    return gh(pathAndQuery, attempt + 1);
  }
  throw new Error(`GitHub ${res.status} for ${pathAndQuery}`);
}

/** Every page of a list endpoint. Stops on a short page; never trusts --paginate-style links. */
async function all(endpoint) {
  const out = [];
  for (let page = 1; page < 50; page++) {
    const sep = endpoint.includes("?") ? "&" : "?";
    const batch = await gh(`${endpoint}${sep}per_page=100&page=${page}`);
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}

async function fetchSnapshot() {
  let bricks = [], wet = [], keystones = [];
  for (const { repo, unit } of REPOS) {
    const base = `repos/${OWNER}/${repo}`;
    const pulls = await all(`${base}/pulls?state=all`);
    bricks.push(...(unit === "pull" ? bricksFromPulls(repo, pulls) : bricksFromCommits(repo, await all(`${base}/commits?sha=main`))));
    wet.push(...wetFromPulls(repo, pulls));
    keystones.push(...keystonesFromReleases(repo, await all(`${base}/releases`)));
    console.log(`${repo}: ${pulls.length} PRs read`);
  }
  return {
    asOf: new Date().toISOString().slice(0, 10),
    units: Object.fromEntries(REPOS.map((r) => [r.repo, r.unit])),
    bricks: sortBricks(bricks),
    wet: sortBricks(wet),
    keystones: keystones.sort((a, b) => a.date.localeCompare(b.date)),
  };
}

/* ---------- main ---------- */
/** The committed snapshot, or null on a first run. */
async function readSnapshot() {
  try {
    return JSON.parse(await readFile(SNAPSHOT, "utf8"));
  } catch (err) {
    if (err.code === "ENOENT") return null;
    throw err; // a corrupt snapshot is a failure, never a silent refetch
  }
}

/** Re-classify in place so a rule change in lib.mjs reaches the page without a refetch. */
function reclassify(snapshot) {
  for (const list of [snapshot.bricks, snapshot.wet]) for (const b of list) b.kind = classifyKind(b.title);
  return snapshot;
}

async function main() {
  const offline = process.argv.slice(2).includes("--offline");
  const prev = await readSnapshot();
  if (offline && !prev) throw new Error(`--offline needs ${SNAPSHOT}`);
  const next = reclassify(offline ? structuredClone(prev) : await fetchSnapshot());
  const summary = `${next.bricks.length} bricks, ${next.wet.length} open, ${next.keystones.length} keystones`;

  if (!offline && !snapshotChanged(prev && reclassify(prev), next)) {
    console.log(`cathedral: unchanged since ${prev.asOf} (${summary}); snapshot left as is`);
    return;
  }
  await writeFile(SNAPSHOT, JSON.stringify(next, null, 1) + "\n");
  console.log(`cathedral: ${summary}, as of ${next.asOf}`);
}

main().catch((err) => { console.error(err.message); process.exit(1); });
