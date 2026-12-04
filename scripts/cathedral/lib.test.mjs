// node --test scripts/cathedral/lib.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyKind, bricksFromPulls, bricksFromCommits, keystonesFromReleases, weekOf, snapshotChanged } from "./lib.mjs";

test("conventional prefixes win", () => {
  assert.equal(classifyKind("feat(scripts): mint a token"), "feat");
  assert.equal(classifyKind("fix(security): gate responses"), "fix");
  assert.equal(classifyKind("chore(deps): bump the actions group"), "deps");
  assert.equal(classifyKind("deps-dev: bump vitest"), "deps");
  assert.equal(classifyKind("chore: tidy"), "chore");
  assert.equal(classifyKind("ci: bump sigstore/cosign-installer"), "ci");
});

test("plain-English fallbacks", () => {
  assert.equal(classifyKind("Add Semgrep CI"), "feat");
  assert.equal(classifyKind("data: append wt-007 to workspace-trace.jsonl"), "record");
  assert.equal(classifyKind("Potential fix for code scanning alert no. 7"), "fix");
  assert.equal(classifyKind("Record the R2 anchor as live and tick R2"), "record");
  assert.equal(classifyKind("Cognitive topology"), "work");
  assert.equal(classifyKind("Merge pull request #3"), "chore");
});

test("only merged PRs become bricks", () => {
  const b = bricksFromPulls("stele", [
    { number: 1, title: "feat: a", merged_at: "2026-05-06T10:00:00Z" },
    { number: 2, title: "feat: b", merged_at: null },
  ]);
  assert.deepEqual(b, [{ repo: "stele", ref: 1, date: "2026-05-06", kind: "feat", title: "feat: a" }]);
});

test("merge commits are dropped and SHAs shortened", () => {
  const c = (sha, message) => ({ sha, commit: { message, committer: { date: "2026-12-03T00:00:00Z" } } });
  const b = bricksFromCommits("temenos", [c("8afdb75aaaa", "Add Semgrep CI\n\nbody"), c("1234567bbb", "Merge pull request #3 from x")]);
  assert.equal(b.length, 1);
  assert.equal(b[0].ref, "8afdb75");
  assert.equal(b[0].title, "Add Semgrep CI");
});

test("keystones skip drafts and prereleases, newest first", () => {
  const k = keystonesFromReleases("stratum", [
    { tag_name: "v0.4.0", published_at: "2026-09-09T00:00:00Z" },
    { tag_name: "v0.5.0", published_at: "2026-11-13T00:00:00Z" },
    { tag_name: "v0.6.0-rc", published_at: "2026-12-01T00:00:00Z", prerelease: true },
  ]);
  assert.deepEqual(k.map((x) => x.tag), ["v0.5.0", "v0.4.0"]);
});

test("weeks start on Monday", () => {
  assert.equal(weekOf("2026-12-04"), "2026-11-30"); // Friday
  assert.equal(weekOf("2026-11-30"), "2026-11-30"); // Monday
  assert.equal(weekOf("2026-12-06"), "2026-11-30"); // Sunday
});

test("a refetch with nothing new in the same week is not a change", () => {
  const base = { asOf: "2026-12-01", units: {}, bricks: [{ ref: 1 }], wet: [], keystones: [] };
  assert.equal(snapshotChanged(base, { ...base, asOf: "2026-12-04" }), false);
  assert.equal(snapshotChanged(base, { ...base, asOf: "2026-12-07" }), true, "new week");
  assert.equal(snapshotChanged(base, { ...base, asOf: "2026-12-02", bricks: [{ ref: 1 }, { ref: 2 }] }), true, "new brick");
  assert.equal(snapshotChanged(null, base), true, "no previous snapshot");
});
