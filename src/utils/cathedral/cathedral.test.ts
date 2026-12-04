// Tests for the Cathedral's pure geometry: src/utils/cathedral/{bricks,elevation,plate,pace}.ts.
// Run: npx vitest run src/utils/cathedral/
import { describe, expect, it } from "vitest";
import { KINDS, brickUrl, dayNumber, figures, formatDate, kindOf, refLabel } from "./bricks";
import { GROUND, PITCH_X, PITCH_Y, brickSlot, layElevation, levelsFor } from "./elevation";
import { C, RINGS, bladePath, confidence, degrees, layPlate } from "./plate";
import { mondayOf, rhythm, weeklyBins } from "./pace";
import type { Brick, Snapshot, Structure } from "./types";
import snapshotJson from "../../data/cathedral/bricks.json";
import structureJson from "../../data/cathedral/structure.json";

const SNAP = snapshotJson as unknown as Snapshot;
const S = structureJson as unknown as Structure;
const brick = (repo: Brick["repo"], date: string, kind: Brick["kind"] = "feat", ref: number | string = 1): Brick => ({
  repo,
  ref,
  date,
  kind,
  title: `${kind} ${ref}`,
});

describe("bricks", () => {
  it("dims filler and falls back to Build for unknown kinds", () => {
    expect(kindOf("deps").tone).toBe("f");
    expect(kindOf("docs").tone).toBe("d");
    expect(kindOf("nonsense").label).toBe("Build");
  });

  it("knows every kind the generator wrote into the snapshot", () => {
    // scripts/cathedral/lib.mjs classifies; KINDS labels. A kind added on one
    // side only would silently draw as "Build", so the snapshot is checked here.
    const unknown = [...SNAP.bricks, ...SNAP.wet].map((b) => b.kind).filter((k) => !(k in KINDS));
    expect(unknown).toEqual([]);
  });

  it("links pull requests and commits differently", () => {
    const units = { stele: "pull", stratum: "pull", temenos: "commit" } as const;
    expect(brickUrl({ units }, brick("stele", "2026-05-06", "feat", 12))).toBe("https://github.com/mazze93/stele/pull/12");
    expect(brickUrl({ units }, brick("temenos", "2026-05-06", "feat", "8afdb75"))).toBe("https://github.com/mazze93/temenos/commit/8afdb75");
    expect(refLabel({ units }, brick("stele", "2026-05-06", "feat", 12))).toBe("#12");
  });

  it("formats dates in UTC whatever the machine's zone", () => {
    expect(formatDate("2026-12-04")).toBe("4 Dec 2026");
    expect(dayNumber("1970-01-02")).toBe(1);
  });

  it("counts figures from the snapshot, never from copy", () => {
    const f = figures(SNAP, S.nodes.length, S.edges.length);
    expect(f.bricks).toBe(SNAP.bricks.length);
    expect(f.structural + f.filler).toBeLessThanOrEqual(f.bricks);
    expect(f.tracks).toBe(S.nodes.length);
  });
});

describe("elevation", () => {
  it("lays a running bond: odd courses shift half a brick", () => {
    expect(brickSlot(0, 100, 5)).toEqual({ x: 100, y: GROUND - PITCH_Y, course: 1 });
    expect(brickSlot(5, 100, 5)).toEqual({ x: 100 + PITCH_X / 2, y: GROUND - 2 * PITCH_Y, course: 2 });
  });

  it("lays every brick exactly once, in its own building", () => {
    const towers = layElevation(SNAP, S);
    const laid = towers.flatMap((t) => t.bricks);
    expect(laid).toHaveLength(SNAP.bricks.length);
    expect(new Set(laid.map((b) => b.i)).size).toBe(SNAP.bricks.length);
    for (const t of towers) expect(t.bricks.every((b) => b.brick.repo === t.repo)).toBe(true);
  });

  it("puts open PRs on top of the wall, after the laid bricks", () => {
    for (const t of layElevation(SNAP, S)) {
      const highest = Math.min(...t.bricks.map((b) => b.y));
      for (const w of t.wet) expect(w.y).toBeLessThanOrEqual(highest);
    }
  });

  it("never overprints two release labels", () => {
    const bricks = [brick("stele", "2026-05-01"), brick("stele", "2026-05-02")];
    const levels = levelsFor(
      [
        { repo: "stele", tag: "v1.0.0", date: "2026-05-01" },
        { repo: "stele", tag: "v1.1.0", date: "2026-05-01" },
      ],
      bricks,
      5,
    );
    expect(levels[1].labelY).toBeLessThanOrEqual(levels[0].labelY - 12);
  });
});

describe("plate", () => {
  it("counts a repeated edge row twice", () => {
    const d = degrees(S.nodes, [
      ["E1", "ST", "STE", "", "built"],
      ["E1", "ST", "STE", "", "built"],
    ]);
    expect(d.ST).toBe(2);
  });

  it("puts the most-connected track at the mater and the rest on their state's ring", () => {
    const p = layPlate(S);
    const centre = p.nodes.find((n) => n.centre)!;
    expect(centre.degree).toBe(Math.max(...p.nodes.map((n) => n.degree)));
    for (const n of p.nodes.filter((x) => !x.centre)) {
      expect(Math.round(Math.hypot(n.x - C, n.y - C))).toBe(RINGS[n.node.state]);
    }
  });

  it("gives every track its own angle, leaving twelve o'clock clear", () => {
    const angles = layPlate(S).nodes.filter((n) => !n.centre).map((n) => n.angle);
    expect(new Set(angles).size).toBe(angles.length);
    expect(angles.some((a) => Math.abs(a + 90) < 1)).toBe(false);
  });

  it("aims the rule at the unfinished track with the most edges", () => {
    const p = layPlate(S);
    const target = p.nodes.find((n) => n.node.id === p.rule!.target)!;
    expect(target.node.state).not.toBe("shipped");
    const others = p.nodes.filter((n) => !n.centre && n.node.state !== "shipped");
    expect(target.degree).toBe(Math.max(...others.map((n) => n.degree)));
  });

  it("reads a tie as no confidence, and never draws a blade thinner than 55%", () => {
    expect(confidence(5, 5)).toBe(0);
    expect(confidence(5, 3)).toBeCloseTo(0.4);
    expect(confidence(0, 0)).toBe(0);
    const thin = bladePath(C + 300, C, 0);
    const thick = bladePath(C + 300, C, 1);
    const rootHalf = (d: string) => Math.abs(Number(d.split(" ")[1]) - C);
    expect(rootHalf(thin) / rootHalf(thick)).toBeCloseTo(0.55, 1);
  });

  it("draws one curve per documented edge", () => {
    expect(layPlate(S).edges).toHaveLength(S.edges.length);
  });
});

describe("pace", () => {
  it("aligns weeks to Monday", () => {
    // 2026-12-04 is a Friday; its Monday is 2026-11-30
    expect(new Date(mondayOf(dayNumber("2026-12-04")) * 864e5).toISOString().slice(0, 10)).toBe("2026-11-30");
  });

  it("keeps empty weeks and ends on a running total equal to the brick count", () => {
    const weeks = weeklyBins([brick("stele", "2026-11-02"), brick("stratum", "2026-11-20")], "2026-11-20");
    expect(weeks.map((w) => w.total)).toEqual([1, 0, 1]);
    expect(weeks.at(-1)!.running).toBe(2);
    expect(rhythm(weeks).quietWeeks).toBe(1);
  });

  it("bins the real snapshot without losing a brick", () => {
    const weeks = weeklyBins(SNAP.bricks, SNAP.asOf);
    expect(weeks.at(-1)!.running).toBe(SNAP.bricks.length);
  });
});
