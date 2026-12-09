// src/utils/cathedral/pace.ts — bricks per week (sheet S-401). Pure; tested by pace.test.ts.

import { dayNumber } from "./bricks";
import type { Brick, Repo } from "./types";

export interface Week {
  /** Monday of the week, YYYY-MM-DD */
  start: string;
  counts: Record<Repo, number>;
  total: number;
  /** bricks laid up to and including this week */
  running: number;
}

/** Day number of the Monday on or before day d (1970-01-01 was a Thursday). */
export const mondayOf = (d: number): number => d - ((d + 3) % 7);

const iso = (d: number) => new Date(d * 864e5).toISOString().slice(0, 10);

/**
 * Monday-aligned weekly bins from the first brick's week through the week of `asOf`.
 * Empty weeks are kept: the gaps are part of the record.
 */
export function weeklyBins(bricks: Brick[], asOf: string): Week[] {
  if (!bricks.length) return [];
  const first = mondayOf(Math.min(...bricks.map((b) => dayNumber(b.date))));
  const last = mondayOf(dayNumber(asOf));
  const weeks: Week[] = [];
  for (let d = first; d <= last; d += 7) {
    weeks.push({ start: iso(d), counts: { temenos: 0, stratum: 0, stele: 0 }, total: 0, running: 0 });
  }
  for (const b of bricks) {
    const w = weeks[(mondayOf(dayNumber(b.date)) - first) / 7];
    if (!w) continue;
    w.counts[b.repo]++;
    w.total++;
  }
  let run = 0;
  for (const w of weeks) {
    run += w.total;
    w.running = run;
  }
  return weeks;
}

/** The busiest and the quietest week, so the copy about rhythm is counted rather than claimed. */
export function rhythm(weeks: Week[]): { busiest: Week | null; quietWeeks: number } {
  if (!weeks.length) return { busiest: null, quietWeeks: 0 };
  const busiest = weeks.reduce((a, b) => (b.total > a.total ? b : a), weeks[0]);
  return { busiest, quietWeeks: weeks.filter((w) => w.total === 0).length };
}
