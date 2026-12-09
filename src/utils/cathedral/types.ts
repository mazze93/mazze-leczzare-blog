// src/utils/cathedral/types.ts — the shapes of the Cathedral's two data files.
//
// src/data/cathedral/bricks.json    written by scripts/cathedral/build.mjs (public GitHub data)
// src/data/cathedral/structure.json hand-curated, transcribed from stratum's tracks map
//
// Types only; no runtime code lives here.

/** The three systems drawn as buildings. */
export type Repo = "stratum" | "stele" | "temenos";

/** Brick kinds, as classified by scripts/cathedral/lib.mjs classifyKind(). */
export type Kind = "feat" | "fix" | "refactor" | "work" | "record" | "test" | "docs" | "deps" | "ci" | "chore";

/** One merged change (a PR in stele/stratum, a non-merge commit on main in temenos). */
export interface Brick {
  repo: Repo;
  /** PR number, or a 7-character commit SHA */
  ref: number | string;
  /** YYYY-MM-DD */
  date: string;
  kind: Kind;
  title: string;
}

export interface Keystone {
  repo: Repo;
  tag: string;
  date: string;
}

export interface Snapshot {
  asOf: string;
  units: Record<Repo, "pull" | "commit">;
  bricks: Brick[];
  /** open pull requests: work laid but not yet set */
  wet: Brick[];
  keystones: Keystone[];
}

export type TrackState = "shipped" | "progress" | "seed" | "reference";

export interface TrackNode {
  id: string;
  label: string;
  plane: string;
  state: TrackState;
  /** legacy rectangular-plan coordinates; the plate ignores them */
  x?: number;
  y?: number;
  repo?: Repo;
  purpose: string;
  href?: string;
}

/** [id, from, to, what, status] — transcribed row of the tracks map's edge table. */
export type Edge = [string, string, string, string, string];

export interface Structure {
  set: {
    title: string;
    project: string;
    architect: string;
    revision: string;
    scale: string;
    mapSource: string;
    mapCheckedAt: string;
    mapUpdatedAt: string;
  };
  statement: string[];
  systems: {
    repo: Repo;
    name: string;
    role: string;
    version: string;
    license: string;
    stack: string;
    live?: string;
    proofs: { text: string; href: string }[];
  }[];
  practices: string[];
  planes: Record<string, { name: string }>;
  states: Record<TrackState, { label: string; note: string }>;
  nodes: TrackNode[];
  edges: Edge[];
  edgeStyles: Record<string, EdgeStyle>;
  unbuilt: { where: Repo; text: string }[];
  keystones: { title: string; body: string; source: string }[];
  details: { id: string; repo: Repo; title: string; caption: string; source: string; href: string }[];
}

/** How an edge is drawn: continuous, hidden line, dotted, or chain line. */
export type EdgeStyle = "built" | "proposed" | "inferred" | "out";
