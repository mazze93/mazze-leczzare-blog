/**
 * editorial.ts — pure logic for the editorial essay layout (EditorialPost.astro).
 * No astro:content, no fs: the route hands in plain records, so vitest can test
 * every rule here (editorial.test.ts). Ported from the tested mock generator,
 * scripts/design/editorial_v2/lib.py, which stays the reference.
 *
 * Two jobs:
 *  1. Hero placement — what happens to a post's heroImage now that no hero is a
 *     dimmed banner. The author's choice wins; the rule only fills the gap.
 *  2. End matter — where an essay sends its reader next. Built from what exists
 *     today (type listing, `project:` page, sibling essays, real citations) by
 *     one function, endMatter(), which the apex project registry can replace.
 */

import { SITE_URL } from '../consts';

// ── Hero placement ──────────────────────────────────────────────────────────

/** figure: numbered Fig. 1 at full brightness. cover: a plate beside the title.
 *  card: index and share image only, not shown on the page. none: no hero. */
export type HeroPlacement = 'figure' | 'cover' | 'card' | 'none';
export const HERO_PLACEMENTS: readonly HeroPlacement[] = ['figure', 'cover', 'card', 'none'];

/** Alt text that opens by naming a drawing ("A sketch on worn paper…") is a figure.
 *  Mirrors lib.FIGURE_ALT / lib.CARD_ALT in the mock generator. */
const FIGURE_ALT = /^(an? )?([\w-]+ ){0,2}(diagram|chart|map|schematic|sketch|plate)\b/i;
const CARD_ALT = /^title card\b/i;

export interface HeroFacts {
  hasHero: boolean;
  /** The hero is an .svg file (rendered inline as a drawing). */
  isSvg: boolean;
  heroAlt?: string;
  /** The legacy flag: false meant "a title card, don't dim it". */
  heroDim?: boolean;
  /** heroPlacement from the post's own frontmatter. */
  frontmatter?: HeroPlacement;
  /** The author's choice from docs/design/editorial-v2/hero-placement.json. */
  chosen?: HeroPlacement;
}

/** The rule's guess, identical to lib.classify_hero, used only when the author
 *  has not chosen. Precedence: frontmatter > author's table > rule. */
export function ruleFor(f: Pick<HeroFacts, 'hasHero' | 'isSvg' | 'heroAlt' | 'heroDim'>): HeroPlacement {
  if (!f.hasHero) return 'none';
  const alt = (f.heroAlt ?? '').trim();
  if (f.isSvg || FIGURE_ALT.test(alt)) return 'figure';
  if (f.heroDim === false || CARD_ALT.test(alt)) return 'card';
  return 'cover';
}

export function resolvePlacement(f: HeroFacts): HeroPlacement {
  if (!f.hasHero) return 'none';
  return f.frontmatter ?? f.chosen ?? ruleFor(f);
}

/** Reads the author's table, refusing any value that is not a placement, so a
 *  typo fails the build instead of silently falling back to the rule. */
export function readChoices(raw: unknown): Record<string, HeroPlacement> {
  const choices = (raw as { choices?: Record<string, unknown> } | null)?.choices ?? {};
  const out: Record<string, HeroPlacement> = {};
  for (const [slug, value] of Object.entries(choices)) {
    if (!HERO_PLACEMENTS.includes(value as HeroPlacement)) {
      throw new Error(`hero-placement.json: "${slug}" has "${String(value)}"; use one of ${HERO_PLACEMENTS.join(', ')}`);
    }
    out[slug] = value as HeroPlacement;
  }
  return out;
}

// ── End matter ──────────────────────────────────────────────────────────────

export type ContentType = 'field-note' | 'dispatch' | 'artifact';

/** Every essay belongs to exactly one of these listings, so every essay has a
 *  way out even when it has no project and nothing cites it. */
export const LISTINGS: Record<ContentType, { href: string; label: string }> = {
  'field-note': { href: '/blog/field-notes/', label: 'Field notes' },
  dispatch: { href: '/blog/dispatches/', label: 'Dispatches' },
  artifact: { href: '/blog/artifacts/', label: 'Artifacts' },
};

/** Kicker words for each type (what the type is called above the title). */
export const KIND_LABEL: Record<ContentType, string> = {
  'field-note': 'Field note',
  dispatch: 'Architecture note',
  artifact: 'Working artifact',
};

export interface EssayRef {
  id: string;
  title: string;
  pubDate: Date;
  contentType: ContentType;
  project?: string;
  draft?: boolean;
  /** Raw Markdown body, read only to find citations of other essays. */
  body?: string;
}

export interface EssayLink {
  id: string;
  title: string;
  href: string;
  pubDate: Date;
}

export interface EndMatter {
  project?: { slug: string; label: string; href: string; siblings: EssayLink[] };
  citedBy: EssayLink[];
  more: { href: string; label: string; essays: EssayLink[] };
}

const newestFirst = (a: EssayRef, b: EssayRef) =>
  b.pubDate.getTime() - a.pubDate.getTime() || a.id.localeCompare(b.id);

const link = (e: EssayRef): EssayLink => ({ id: e.id, title: e.title, href: `/blog/${e.id}/`, pubDate: e.pubDate });

/** Other published essays with the same `project:`, newest first, ties by id. */
export function projectSiblings(id: string, essays: EssayRef[]): EssayRef[] {
  const self = essays.find((e) => e.id === id);
  if (!self?.project) return [];
  return essays.filter((e) => e.id !== id && !e.draft && e.project === self.project).sort(newestFirst);
}

/** Published essays whose body links to /blog/<id>/ (Markdown or HTML link). */
export function citedBy(id: string, essays: EssayRef[]): EssayRef[] {
  const target = new RegExp(`(?:\\]\\(|href=["'])(?:${escapeRe(SITE_URL)})?/blog/${escapeRe(id)}/?(?:#[^)"'\\s]*)?[)"']`);
  return essays.filter((e) => e.id !== id && !e.draft && target.test(e.body ?? '')).sort(newestFirst);
}

/** The project's display name: its slug with hyphens as spaces. */
export function projectLabel(slug: string): string {
  return slug.replace(/-/g, ' ');
}

/** Where an essay sends its reader next. Sections with nothing to show are
 *  absent, never rendered empty. `more` is always present: every essay has a type. */
export function endMatter(id: string, essays: EssayRef[], moreCount = 3): EndMatter {
  const self = essays.find((e) => e.id === id);
  if (!self) throw new Error(`endMatter: no essay "${id}"`);
  const listing = LISTINGS[self.contentType] ?? LISTINGS['field-note'];
  const more = essays
    .filter((e) => e.id !== id && !e.draft && e.contentType === self.contentType)
    .sort(newestFirst)
    .slice(0, moreCount)
    .map(link);
  const out: EndMatter = { citedBy: citedBy(id, essays).map(link), more: { ...listing, essays: more } };
  if (self.project) {
    out.project = {
      slug: self.project,
      label: projectLabel(self.project),
      href: `/project/${self.project}/`,
      siblings: projectSiblings(id, essays).map(link),
    };
  }
  return out;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ── Contents rail ───────────────────────────────────────────────────────────

export interface Heading {
  depth: number;
  slug: string;
  text: string;
}

export interface RailEntry {
  href: string;
  label: string;
  /** "§ 01" for sections, "Fig. 1" or "Plates" for the rest. */
  mark: string;
}

/** The rail lists the essay's h2 sections, numbered as the prose numbers them,
 *  then Fig. 1 and the plates when the page has them. Fewer than two entries
 *  means the rail adds nothing, so it returns []. */
export function railEntries(headings: Heading[], opts: { figure?: boolean; plates?: number } = {}): RailEntry[] {
  const entries: RailEntry[] = headings
    .filter((h) => h.depth === 2)
    .map((h, i) => ({ href: `#${h.slug}`, label: h.text, mark: `§ ${String(i + 1).padStart(2, '0')}` }));
  if (opts.figure) entries.unshift({ href: '#fig-1', label: 'The diagram', mark: 'Fig. 1' });
  if (opts.plates) entries.push({ href: '#plates', label: `The argument in ${opts.plates} plates`, mark: 'Plates' });
  return entries.length >= 2 ? entries : [];
}
