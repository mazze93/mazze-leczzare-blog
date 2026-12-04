// scripts/cathedral/lib.mjs — pure functions for the Cathedral drawing set.
// No I/O, no network: build.mjs does the fetching and file writes, and
// lib.test.mjs (`node --test scripts/cathedral/lib.test.mjs`) pins the behaviour here.

// The kinds classifyKind returns are labelled and toned by KINDS in
// src/utils/cathedral/bricks.ts; cathedral.test.ts checks the two agree.

const PREFIX = /^(feat|fix|docs|ci|chore|deps|deps-dev|refactor|test|perf|build|security|sec)\b/;
const PREFIX_MAP = { "deps-dev": "deps", build: "chore", perf: "feat", security: "fix", sec: "fix" };

/**
 * Classify a PR title or commit subject into a brick kind (a KINDS key in bricks.ts).
 * Conventional-commit prefixes win; otherwise a few plain-English cues; otherwise "work".
 * @param {string} title
 * @returns {string}
 */
export function classifyKind(title) {
  const t = String(title || "").toLowerCase().trim();
  if (t.startsWith("merge ")) return "chore";
  const m = t.match(PREFIX);
  if (m) {
    const k = m[1];
    if (k === "chore") return t.includes("bump") ? "deps" : "chore";
    return PREFIX_MAP[k] || k;
  }
  if (t.includes("bump") || t.includes("dependabot")) return "deps";
  if (/^(add|implement|require|verify)\b/.test(t)) return "feat";
  if (t.startsWith("refactor")) return "refactor";
  if (/\b(docs?|adr|readme)\b/.test(t) || t.startsWith("release")) return "docs";
  if (/^(data|trace|record)\b/.test(t) || t.includes("trace") || t.includes("journal")) return "record";
  if (/potential fix|\bfix\b|resolve/.test(t)) return "fix";
  return "work";
}

/**
 * Merged PRs → bricks. Unmerged and open PRs are dropped.
 * @param {string} repo
 * @param {Array<{number:number, title:string, merged_at:string|null}>} prs
 */
export function bricksFromPulls(repo, prs) {
  return prs
    .filter((p) => p.merged_at)
    .map((p) => ({ repo, ref: p.number, date: p.merged_at.slice(0, 10), kind: classifyKind(p.title), title: p.title }));
}

/**
 * Commits on main → bricks, for a repo whose history is mostly direct commits.
 * Merge commits are dropped (the change they merge is already a brick).
 * @param {string} repo
 * @param {Array<{sha:string, commit:{message:string, committer:{date:string}}}>} commits
 */
export function bricksFromCommits(repo, commits) {
  return commits
    .map((c) => ({ sha: c.sha, subject: c.commit.message.split("\n")[0], date: c.commit.committer.date.slice(0, 10) }))
    .filter((c) => !c.subject.startsWith("Merge pull request") && !c.subject.startsWith("Merge branch"))
    .map((c) => ({ repo, ref: c.sha.slice(0, 7), date: c.date, kind: classifyKind(c.subject), title: c.subject }));
}

/** Open PRs → "wet mortar" entries. */
export function wetFromPulls(repo, prs) {
  return prs
    .filter((p) => p.state === "open")
    .map((p) => ({ repo, ref: p.number, date: p.created_at.slice(0, 10), kind: classifyKind(p.title), title: p.title }));
}

/** Releases → keystones, newest first, drafts and prereleases excluded. */
export function keystonesFromReleases(repo, releases) {
  return releases
    .filter((r) => !r.draft && !r.prerelease && r.published_at)
    .map((r) => ({ repo, tag: r.tag_name, date: r.published_at.slice(0, 10) }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Stable order: date, then repo, then ref as text. */
export function sortBricks(bricks) {
  return [...bricks].sort((a, b) => a.date.localeCompare(b.date) || a.repo.localeCompare(b.repo) || String(a.ref).localeCompare(String(b.ref)));
}

/** Monday (UTC) of the week holding an ISO date, as YYYY-MM-DD. */
export function weekOf(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/**
 * Whether a freshly fetched snapshot should replace the committed one.
 * True when anything but `asOf` changed (a brick, open PR or release), or when
 * `asOf` has moved into a new week, so the pace chart still records quiet
 * weeks. A same-week refetch with nothing new is not a change: without this,
 * every scheduled run would commit and redeploy just to move the date.
 */
export function snapshotChanged(prev, next) {
  if (!prev) return true;
  const { asOf: a, ...restPrev } = prev;
  const { asOf: b, ...restNext } = next;
  if (JSON.stringify(restPrev) !== JSON.stringify(restNext)) return true;
  return weekOf(a) !== weekOf(b);
}
