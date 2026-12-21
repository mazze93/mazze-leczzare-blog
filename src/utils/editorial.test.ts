import { describe, expect, it } from 'vitest';
import { SITE_URL } from '../consts';
import choicesFile from '../../docs/design/editorial-v2/hero-placement.json';
import {
  citedBy,
  endMatter,
  type EssayRef,
  LISTINGS,
  projectSiblings,
  railEntries,
  readChoices,
  resolvePlacement,
  ruleFor,
} from './editorial';

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const essays: EssayRef[] = [
  { id: 'a', title: 'A', pubDate: d('2026-01-01'), contentType: 'field-note', project: 'p' },
  { id: 'b', title: 'B', pubDate: d('2026-03-01'), contentType: 'field-note', project: 'p', body: 'See [A](/blog/a/).' },
  { id: 'c', title: 'C', pubDate: d('2026-02-01'), contentType: 'dispatch', project: 'p', body: `<a href="${SITE_URL}/blog/a/#x">A</a>` },
  { id: 'd', title: 'D', pubDate: d('2026-04-01'), contentType: 'field-note', project: 'p', draft: true, body: '[A](/blog/a/)' },
  { id: 'e', title: 'E', pubDate: d('2026-05-01'), contentType: 'field-note', body: '[not it](/blog/ab/)' },
];

describe('hero placement', () => {
  it('follows the mock generator rule when the author has not chosen', () => {
    expect(ruleFor({ hasHero: false, isSvg: false })).toBe('none');
    expect(ruleFor({ hasHero: true, isSvg: true })).toBe('figure');
    expect(ruleFor({ hasHero: true, isSvg: false, heroAlt: 'A sketch on worn paper titled Plan' })).toBe('figure');
    expect(ruleFor({ hasHero: true, isSvg: false, heroAlt: 'A codex dense with symbolic diagrams' })).toBe('cover');
    expect(ruleFor({ hasHero: true, isSvg: false, heroDim: false })).toBe('card');
    expect(ruleFor({ hasHero: true, isSvg: false, heroAlt: 'Title card reading X' })).toBe('card');
  });

  it('lets frontmatter beat the author table, and the table beat the rule', () => {
    const base = { hasHero: true, isSvg: true } as const;
    expect(resolvePlacement({ ...base })).toBe('figure');
    expect(resolvePlacement({ ...base, chosen: 'cover' })).toBe('cover');
    expect(resolvePlacement({ ...base, chosen: 'cover', frontmatter: 'card' })).toBe('card');
    expect(resolvePlacement({ hasHero: false, isSvg: false, chosen: 'cover' })).toBe('none');
  });

  it('refuses an unknown placement instead of falling back', () => {
    expect(() => readChoices({ choices: { x: 'banner' } })).toThrow(/banner/);
    expect(readChoices({ choices: { x: 'card' } })).toEqual({ x: 'card' });
    expect(readChoices(null)).toEqual({});
  });

  it('reads the committed author table', () => {
    expect(() => readChoices(choicesFile)).not.toThrow();
  });
});

describe('end matter', () => {
  it('lists project siblings newest first, without self or drafts', () => {
    expect(projectSiblings('a', essays).map((e) => e.id)).toEqual(['b', 'c']);
    expect(projectSiblings('e', essays)).toEqual([]);
  });

  it('finds citations in Markdown and HTML links, not prefixes, not drafts', () => {
    expect(citedBy('a', essays).map((e) => e.id)).toEqual(['b', 'c']);
    expect(citedBy('e', essays)).toEqual([]);
  });

  it('always gives the type listing, and leaves out what is empty', () => {
    const m = endMatter('e', essays);
    expect(m.more.href).toBe(LISTINGS['field-note'].href);
    expect(m.more.essays.map((x) => x.id)).toEqual(['b', 'a']);
    expect(m.project).toBeUndefined();
    expect(m.citedBy).toEqual([]);
  });

  it('links the project page and its siblings when the essay has a project', () => {
    const m = endMatter('a', essays);
    expect(m.project?.href).toBe('/project/p/');
    expect(m.project?.siblings.map((x) => x.href)).toEqual(['/blog/b/', '/blog/c/']);
  });

  it('refuses an unknown essay', () => {
    expect(() => endMatter('zz', essays)).toThrow();
  });
});

describe('contents rail', () => {
  const h = (depth: number, slug: string) => ({ depth, slug, text: slug });

  it('numbers h2 sections as the prose does, and adds figure and plates', () => {
    const r = railEntries([h(2, 'one'), h(3, 'sub'), h(2, 'two')], { figure: true, plates: 6 });
    expect(r.map((e) => e.mark)).toEqual(['Fig. 1', '§ 01', '§ 02', 'Plates']);
    expect(r.map((e) => e.href)).toEqual(['#fig-1', '#one', '#two', '#plates']);
  });

  it('is empty when it would hold fewer than two entries', () => {
    expect(railEntries([h(2, 'only')])).toEqual([]);
    expect(railEntries([])).toEqual([]);
  });
});
