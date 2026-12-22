/**
 * Source checks for two reading-layer defects seen on the live site
 * (Dec 21, 2026, editorial v2 build screenshots). Both are markup or CSS
 * that vitest cannot render, so each test pins the source shape that
 * prevents the defect; each fails on the code as it was before the fix.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('reading layer', () => {
  it('never puts the lead and drop cap on a byline paragraph', () => {
    // A Fortress That Forgets opens on <p class="byline">; the drop cap took its M.
    const layout = read('./EditorialPost.astro');
    const leadRules = [...layout.matchAll(/\.prose > :global\((p:first-child.*?)\)(?:::first-letter)? \{/g)].map((m) => m[1]);
    expect(leadRules.length).toBeGreaterThan(0);
    for (const selector of leadRules) expect(selector).toContain(':not(.byline)');
  });

  it('keeps the space before the licence link', () => {
    // A line break before <a> was dropped in the build: "Text licensed underCC BY 4.0".
    const notice = read('../components/blog/LicenseNotice.astro');
    expect(notice).toMatch(/licensed under(\{' '\}| )\s*<a /);
    expect(notice).not.toMatch(/licensed under\n/);
  });
});
