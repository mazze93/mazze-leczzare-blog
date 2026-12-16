// src/utils/cathedral/bricks.ts — pure helpers over the brick snapshot.
// No DOM, no astro:content: unit-tested by bricks.test.ts.

import type { Brick, Kind, Repo, Snapshot } from "./types";

/**
 * How strongly a kind is drawn.
 *   s = structural (full colour)   d = docs (mid)   f = filler (dim: bumps, CI, chores)
 * Filler is drawn dim so a dependency bump can never pass for structure.
 */
export type Tone = "s" | "d" | "f";

export const KINDS: Record<Kind, { label: string; tone: Tone }> = {
  feat: { label: "Feature", tone: "s" },
  fix: { label: "Fix", tone: "s" },
  refactor: { label: "Refactor", tone: "s" },
  work: { label: "Build", tone: "s" },
  record: { label: "Ledger record", tone: "s" },
  test: { label: "Test", tone: "s" },
  docs: { label: "Docs", tone: "d" },
  deps: { label: "Dependency bump", tone: "f" },
  ci: { label: "CI", tone: "f" },
  chore: { label: "Chore", tone: "f" },
};

/** Kind → its entry, falling back to "work" for anything the classifier never emits. */
export function kindOf(kind: string): { label: string; tone: Tone } {
  return KINDS[kind as Kind] ?? KINDS.work;
}

/** The three buildings, in the order they stand on the elevation. */
export const BUILDINGS: { repo: Repo; name: string; role: string }[] = [
  { repo: "temenos", name: "Temenos", role: "chapel" },
  { repo: "stratum", name: "Stratum", role: "nave" },
  { repo: "stele", name: "Stele", role: "bell tower" },
];

export const nameOf = (repo: Repo): string => BUILDINGS.find((b) => b.repo === repo)?.name ?? repo;

/** True when a brick is a commit rather than a pull request. */
export const isCommit = (snap: Pick<Snapshot, "units">, b: Brick): boolean => snap.units[b.repo] === "commit";

/** GitHub URL of the change a brick stands for. */
export function brickUrl(snap: Pick<Snapshot, "units">, b: Brick): string {
  return `https://github.com/mazze93/${b.repo}/${isCommit(snap, b) ? "commit" : "pull"}/${b.ref}`;
}

/** "#42" for a pull request, the short SHA for a commit. */
export function refLabel(snap: Pick<Snapshot, "units">, b: Brick): string {
  return isCommit(snap, b) ? String(b.ref) : `#${b.ref}`;
}

/** Days since the Unix epoch for a YYYY-MM-DD date (UTC). */
export function dayNumber(date: string): number {
  return Math.round(Date.parse(`${date}T00:00:00Z`) / 864e5);
}

/** "4 Dec 2026" — fixed locale and zone so build output never depends on the machine. */
export function formatDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Headline figures for the cover. Every number is counted, none is chosen. */
export function figures(snap: Snapshot, nodeCount: number, edgeCount: number) {
  const structural = snap.bricks.filter((b) => kindOf(b.kind).tone === "s").length;
  return {
    bricks: snap.bricks.length,
    structural,
    filler: snap.bricks.filter((b) => kindOf(b.kind).tone === "f").length,
    releases: snap.keystones.length,
    open: snap.wet.length,
    tracks: nodeCount,
    edges: edgeCount,
    firstDate: snap.bricks[0]?.date ?? snap.asOf,
  };
}
