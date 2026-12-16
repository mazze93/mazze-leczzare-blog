// src/utils/cathedral/plate.ts — the estate drawn as an astrolabe plate (sheet A-201).
//
// Harvested from /constellation's instrument (AstrolabeChrome.astro): a mater
// at the centre, rings, a graduated limb and an alhidade (the rule). The rule
// there is a reading, not an ornament, and so is everything here:
//
//   · centre (the mater)  the track with the most documented edges
//   · rings               track state: shipped nearest the centre, seeds and the
//                         predecessor out at the limb where things go quiet
//   · sectors             planes, sized by how many tracks each holds
//   · limb ticks          one per track, at its own angle; majors at plane bounds
//   · the rule            aimed at the unfinished track the most edges run
//                         through; its width is how decisively it leads
//
// Pure: structure in, coordinates out. Tested by plate.test.ts.

import type { Edge, EdgeStyle, Structure, TrackNode, TrackState } from "./types";

export const PLATE = 1200;
export const C = PLATE / 2;
export const RINGS: Record<TrackState, number> = { shipped: 230, progress: 340, seed: 440, reference: 440 };
export const LIMB_IN = 578;
export const LIMB_OUT = 600;

export interface PlacedNode {
  node: TrackNode;
  x: number;
  y: number;
  /** angle in degrees, 0 = three o'clock, clockwise (SVG convention) */
  angle: number;
  degree: number;
  centre: boolean;
}

export interface PlacedEdge {
  id: string;
  from: string;
  to: string;
  what: string;
  status: string;
  style: EdgeStyle;
  path: string;
  /** midpoint of the curve, for the edge's id label */
  lx: number;
  ly: number;
}

export interface Sector {
  plane: string;
  name: string;
  start: number;
  end: number;
  count: number;
}

export interface Reading {
  /** the node the rule is aimed at */
  target: string;
  degree: number;
  runnerUp: number;
  /** (lead − runner-up) / lead, 0–1 */
  confidence: number;
  blade: string;
}

export interface Plate {
  nodes: PlacedNode[];
  edges: PlacedEdge[];
  sectors: Sector[];
  ticks: { angle: number; major: boolean }[];
  rule: Reading | null;
  well: { id: string; degree: number; runnerUp: number };
}

const rad = (deg: number) => (deg * Math.PI) / 180;
const polar = (r: number, deg: number) => ({ x: C + r * Math.cos(rad(deg)), y: C + r * Math.sin(rad(deg)) });
const round = (n: number) => Math.round(n * 10) / 10;

/** Documented edges touching each node. A row listed twice (E11) counts twice: the map lists two edges. */
export function degrees(nodes: TrackNode[], edges: Edge[]): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(nodes.map((n) => [n.id, 0]));
  for (const [, a, b] of edges) {
    if (a in out) out[a]++;
    if (b in out) out[b]++;
  }
  return out;
}

/** The two highest values in a list, highest first. */
function topTwo(values: number[]): [number, number] {
  const sorted = [...values].sort((a, b) => b - a);
  return [sorted[0] ?? 0, sorted[1] ?? 0];
}

/** (lead − runner-up) / lead, clamped to 0–1. A tie reads as 0, not as a decisive lead. */
export function confidence(lead: number, runnerUp: number): number {
  if (lead <= 0) return 0;
  return Math.max(0, Math.min(1, (lead - runnerUp) / lead));
}

/**
 * A machined blade from the centre toward (tx, ty): wide at the mater, filed
 * to a point at the sight. Width scales with confidence and never drops below
 * 55%, so a marginal reading stays legible as a reading (AstrolabeChrome's rule).
 */
export function bladePath(tx: number, ty: number, conf: number): string {
  const dx = tx - C;
  const dy = ty - C;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const scale = 0.55 + conf * 0.45;
  const root = 7 * scale;
  const tip = 1.2 * scale;
  const x1 = C + ux * 44;
  const y1 = C + uy * 44;
  const x2 = tx - ux * 30;
  const y2 = ty - uy * 30;
  return [
    `M${round(x1 + px * root)} ${round(y1 + py * root)}`,
    `L${round(x2 + px * tip)} ${round(y2 + py * tip)}`,
    `L${round(x2 - px * tip)} ${round(y2 - py * tip)}`,
    `L${round(x1 - px * root)} ${round(y1 - py * root)}`,
    "Z",
  ].join(" ");
}

/** Lay out the whole plate. */
export function layPlate(structure: Structure): Plate {
  const { nodes, edges, planes } = structure;
  const deg = degrees(nodes, edges);

  // the mater: most edges wins; ties resolve to map order (stable)
  const well = nodes.reduce((best, n) => (deg[n.id] > deg[best.id] ? n : best), nodes[0]);
  const [, wellRunnerUp] = topTwo(nodes.map((n) => deg[n.id]));

  // sectors: every plane that has a track off-centre, in the map's plane order.
  // One empty slot is kept at twelve o'clock so the ring captions have a clear strip.
  const around = nodes.filter((n) => n.id !== well.id);
  const planeOrder = Object.keys(planes).filter((p) => around.some((n) => n.plane === p));
  const ordered = planeOrder.flatMap((p) => around.filter((n) => n.plane === p));
  const step = 360 / (ordered.length + 1);
  const angleAt = (slot: number) => -90 + step * (slot + 1);

  const placed: PlacedNode[] = [
    { node: well, x: C, y: C, angle: 0, degree: deg[well.id], centre: true },
    ...ordered.map((node, slot) => {
      const angle = angleAt(slot);
      const p = polar(RINGS[node.state], angle);
      return { node, x: round(p.x), y: round(p.y), angle, degree: deg[node.id], centre: false };
    }),
  ];
  const at = Object.fromEntries(placed.map((p) => [p.node.id, p]));

  let slot = 0;
  const sectors: Sector[] = planeOrder.map((plane) => {
    const count = ordered.filter((n) => n.plane === plane).length;
    const start = -90 + step * (slot + 0.5);
    slot += count;
    return { plane, name: planes[plane].name, start, end: start + step * count, count };
  });

  const ticks = [
    ...placed.filter((p) => !p.centre).map((p) => ({ angle: p.angle, major: false })),
    ...sectors.flatMap((s) => [{ angle: s.start, major: true }]),
    { angle: sectors.length ? sectors[sectors.length - 1].end : 0, major: true },
  ];

  const placedEdges: PlacedEdge[] = edges.map(([id, a, b, what, status], k) => {
    const A = at[a];
    const B = at[b];
    // Bow every edge toward the mater, like an ecliptic arc. A second edge
    // between the same pair (E11 lists two targets, but a repeat pair is
    // possible) bows further so the two never coincide.
    const repeat = edges.slice(0, k).some(([, x, y]) => (x === a && y === b) || (x === b && y === a));
    const pull = A.centre || B.centre ? 0 : repeat ? 0.62 : 0.34;
    const mx = (A.x + B.x) / 2;
    const my = (A.y + B.y) / 2;
    const cx = mx + (C - mx) * pull;
    const cy = my + (C - my) * pull;
    return {
      id,
      from: a,
      to: b,
      what,
      status,
      style: structure.edgeStyles[status] ?? "built",
      path: `M${A.x} ${A.y} Q${round(cx)} ${round(cy)} ${B.x} ${B.y}`,
      lx: round(0.25 * A.x + 0.5 * cx + 0.25 * B.x),
      ly: round(0.25 * A.y + 0.5 * cy + 0.25 * B.y),
    };
  });

  // the rule: the unfinished track the most edges run through
  const unfinished = placed.filter((p) => p.node.state !== "shipped" && !p.centre);
  let rule: Reading | null = null;
  if (unfinished.length) {
    const target = unfinished.reduce((best, p) => (p.degree > best.degree ? p : best), unfinished[0]);
    const [, runnerUp] = topTwo(unfinished.map((p) => p.degree));
    const conf = confidence(target.degree, runnerUp);
    rule = { target: target.node.id, degree: target.degree, runnerUp, confidence: conf, blade: bladePath(target.x, target.y, conf) };
  }

  return { nodes: placed, edges: placedEdges, sectors, ticks, rule, well: { id: well.id, degree: deg[well.id], runnerUp: wellRunnerUp } };
}

/** An SVG arc path along radius r from start to end degrees (clockwise), for textPath captions. */
export function arcPath(r: number, start: number, end: number): string {
  const a = polar(r, start);
  const b = polar(r, end);
  const large = end - start > 180 ? 1 : 0;
  return `M${round(a.x)} ${round(a.y)} A${r} ${r} 0 ${large} 1 ${round(b.x)} ${round(b.y)}`;
}

/**
 * Like arcPath, but for a caption: on the lower half of the plate the arc runs
 * counter-clockwise, so text along it reads left to right instead of upside down.
 */
export function readableArcPath(r: number, start: number, end: number): string {
  const mid = (((start + end) / 2) % 360 + 360) % 360;
  if (!(mid > 0 && mid < 180)) return arcPath(r, start, end);
  const a = polar(r, end);
  const b = polar(r, start);
  const large = end - start > 180 ? 1 : 0;
  return `M${round(a.x)} ${round(a.y)} A${r} ${r} 0 ${large} 0 ${round(b.x)} ${round(b.y)}`;
}

/** Point on the plate at radius r and angle deg — exported for tick marks and labels. */
export function pointAt(r: number, deg: number): { x: number; y: number } {
  const p = polar(r, deg);
  return { x: round(p.x), y: round(p.y) };
}
