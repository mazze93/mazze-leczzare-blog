// src/utils/cathedral/elevation.ts — geometry for the elevation (sheet A-101).
//
// Pure: snapshot + structure in, coordinates out. Elevation.astro draws what
// this returns and adds nothing of its own, so every mark on the drawing is a
// counted thing. Tested by elevation.test.ts.
//
// Units are the SVG viewBox (ELEV_W × ELEV_H). A brick is PITCH_X wide with a
// 2-unit mortar joint; odd courses are offset half a brick (running bond).

import { BUILDINGS, kindOf, type Tone } from "./bricks";
import type { Brick, Keystone, Repo, Snapshot, Structure } from "./types";

export const ELEV_W = 1230;
export const ELEV_H = 580;
export const GROUND = 486;
export const PITCH_X = 21;
export const PITCH_Y = 13;
export const BRICK_W = 19;
export const BRICK_H = 11;

/**
 * Where each building stands and how it is proportioned. Columns set the wall width.
 * The buildings stand right of centre on purpose: the left of the sky is kept
 * clear for the page title and lede, which overlap it on wide screens. Spacing
 * is set so no release label meets the neighbouring building's detail bubble.
 */
const PLAN: Record<Repo, { x: number; cols: number; roof: number }> = {
  temenos: { x: 360, cols: 5, roof: 44 },
  stratum: { x: 650, cols: 10, roof: 76 },
  stele: { x: 1040, cols: 5, roof: 128 },
};

export interface LaidBrick {
  /** index in snapshot.bricks (date order): drives the load stagger and the scrubber */
  i: number;
  x: number;
  y: number;
  tone: Tone;
  brick: Brick;
  /** 1-based course number within its building */
  course: number;
}

export interface Level {
  tag: string;
  date: string;
  /** the course line the release sits on */
  y: number;
  /** label baseline, nudged up so consecutive releases never overprint */
  labelY: number;
}

export interface Tower {
  repo: Repo;
  name: string;
  role: string;
  version: string;
  x: number;
  width: number;
  mid: number;
  top: number;
  courses: number;
  bricks: LaidBrick[];
  wet: { x: number; y: number; brick: Brick }[];
  levels: Level[];
  roof: { path: string; apexY: number; caption: string | null };
  /** x of the height dimension line, right of the wall */
  dimX: number;
  detail: { id: string; title: string; x: number; y: number } | null;
}

/** Position of the n-th brick in a wall that starts at x0 with `cols` columns. */
export function brickSlot(n: number, x0: number, cols: number): { x: number; y: number; course: number } {
  const row = Math.floor(n / cols);
  const col = n % cols;
  const offset = row % 2 ? PITCH_X / 2 : 0;
  return { x: x0 + col * PITCH_X + offset, y: GROUND - (row + 1) * PITCH_Y, course: row + 1 };
}

/**
 * Release level marks for one building. A release sits on the course line under
 * the first brick laid on or after its date. Labels are walked oldest first and
 * pushed up 12 units whenever they would sit on the previous one.
 */
export function levelsFor(keystones: Keystone[], bricks: Brick[], cols: number): Level[] {
  let lastLabel = Infinity;
  return [...keystones]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((k) => {
      const idx = bricks.findIndex((b) => b.date >= k.date);
      const laid = idx < 0 ? bricks.length : idx;
      const y = GROUND - Math.floor(laid / cols) * PITCH_Y;
      const labelY = Math.min(y - 1, lastLabel - 12);
      lastLabel = labelY;
      return { tag: k.tag, date: k.date, y, labelY };
    });
}

/** Lay every building. Order of the result follows BUILDINGS (left to right). */
export function layElevation(snap: Snapshot, structure: Structure): Tower[] {
  return BUILDINGS.map(({ repo, name, role }) => {
    const { x, cols, roof } = PLAN[repo];
    const own = snap.bricks.map((b, i) => ({ b, i })).filter(({ b }) => b.repo === repo);
    const courses = Math.max(1, Math.ceil(own.length / cols));
    const width = cols * PITCH_X + PITCH_X / 2;
    const top = GROUND - courses * PITCH_Y;
    const mid = x + width / 2;

    const bricks: LaidBrick[] = own.map(({ b, i }, n) => {
      const slot = brickSlot(n, x, cols);
      return { i, x: slot.x, y: slot.y, course: slot.course, tone: kindOf(b.kind).tone, brick: b };
    });
    const wet = snap.wet
      .filter((w) => w.repo === repo)
      .map((w, j) => ({ ...brickSlot(own.length + j, x, cols), brick: w }));

    const apexY = top - 4 - roof;
    const det = structure.details.find((d) => d.repo === repo);
    const dimX = x + width + 16;
    return {
      repo,
      name,
      role,
      version: structure.systems.find((s) => s.repo === repo)?.version ?? "",
      x,
      width,
      mid,
      top,
      courses,
      bricks,
      wet,
      levels: levelsFor(snap.keystones.filter((k) => k.repo === repo), own.map(({ b }) => b), cols),
      roof: {
        path: `M${x - 8} ${top - 4} L${mid} ${apexY} L${x + width + 8} ${top - 4}`,
        apexY,
        caption: structure.unbuilt.find((u) => u.where === repo)?.text ?? null,
      },
      dimX,
      detail: det ? { id: det.id, title: det.title, x: dimX + 30, y: top + 30 } : null,
    };
  });
}
