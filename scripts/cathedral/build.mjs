#!/usr/bin/env node
// scripts/cathedral/build.mjs — regenerate the Cathedral drawing set.
//
//   node scripts/cathedral/build.mjs              fetch GitHub, write bricks.json + public/artifacts/cathedral.html
//   node scripts/cathedral/build.mjs --offline    rebuild the page from the committed bricks.json (no network)
//   node scripts/cathedral/build.mjs --preview F  also write F with Google Fonts instead of self-hosted ones
//                                                 (for previewing the page outside this site)
//
// Reads only public GitHub data. GITHUB_TOKEN is optional and only raises the rate limit.
// Side effects: writes scripts/cathedral/bricks.json (refreshed kinds even when --offline) and public/artifacts/cathedral.html.

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { classifyKind, bricksFromPulls, bricksFromCommits, wetFromPulls, keystonesFromReleases, sortBricks, render } from "./lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const OWNER = "mazze93";
/** Which repos are drawn, and what one brick means in each. */
const REPOS = [
  { repo: "stele", unit: "pull" },
  { repo: "stratum", unit: "pull" },
  { repo: "temenos", unit: "commit" }, // 3 PRs only; its history is direct commits on main
];

/* ---------- fonts: self-hosted on the site, Google Fonts for an off-site preview ---------- */
const SELF_HOSTED = `<style>
@font-face { font-family: "Fraunces"; font-style: normal; font-weight: 300 600; font-display: swap; src: url("/cognitive-topology/fonts/Fraunces-300-600-normal.woff2") format("woff2"); }
@font-face { font-family: "Fraunces"; font-style: italic; font-weight: 300 600; font-display: swap; src: url("/cognitive-topology/fonts/Fraunces-300-600-italic.woff2") format("woff2"); }
@font-face { font-family: "Archivo"; font-style: normal; font-weight: 400 700; font-display: swap; src: url("/cognitive-topology/fonts/Archivo-400-700-normal.woff2") format("woff2"); }
@font-face { font-family: "IBM Plex Mono"; font-style: normal; font-weight: 400; font-display: swap; src: url("/cognitive-topology/fonts/IBMPlexMono-400-normal.woff2") format("woff2"); }
@font-face { font-family: "IBM Plex Mono"; font-style: normal; font-weight: 500; font-display: swap; src: url("/cognitive-topology/fonts/IBMPlexMono-500-normal.woff2") format("woff2"); }
</style>`;
const GOOGLE = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400..700&family=Fraunces:ital,opsz,wght@0,9..144,300..600;1,9..144,300..600&family=IBM+Plex+Mono:wght@400;500&display=swap">`;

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
async function main() {
  const args = process.argv.slice(2);
  const offline = args.includes("--offline");
  const previewAt = args.includes("--preview") ? args[args.indexOf("--preview") + 1] : null;
  const snapPath = path.join(HERE, "bricks.json");

  const snapshot = offline ? JSON.parse(await readFile(snapPath, "utf8")) : await fetchSnapshot();
  // Re-classify on every build so a rule change in lib.mjs reaches the page without a refetch.
  for (const list of [snapshot.bricks, snapshot.wet]) for (const b of list) b.kind = classifyKind(b.title);
  await writeFile(snapPath, JSON.stringify(snapshot, null, 1) + "\n");

  const structure = JSON.parse(await readFile(path.join(HERE, "structure.json"), "utf8"));
  const template = await readFile(path.join(HERE, "template.html"), "utf8");

  const site = render(template, { fonts: SELF_HOSTED, bricks: snapshot, structure });
  await writeFile(path.join(ROOT, "public/artifacts/cathedral.html"), site);
  if (previewAt) await writeFile(path.resolve(previewAt), render(template, { fonts: GOOGLE, bricks: snapshot, structure }));

  console.log(`cathedral: ${snapshot.bricks.length} bricks, ${snapshot.wet.length} open, ${snapshot.keystones.length} keystones, as of ${snapshot.asOf}`);
}

main().catch((err) => { console.error(err.message); process.exit(1); });
