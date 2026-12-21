---
title: Editorial v2 — essay page redesign plan
version: 0.2.1
date: 2026-12-17
status: proposal — waiting on the author's yes before step 4
supersedes: archive/PLAN-0.1.0.md (kept unchanged)
tags: [design, blog, layout, carousel, figures, cross-reference, plan]
provenance: written by Claude from the repo at origin/main 8657ed7 (#272, apex navigation plan rev 2); mock built by scripts/design/editorial_v2/render_mock.py 0.2.0
---

# Editorial v2: essay page redesign plan

Mazze's ask, in his words:

> I hate how we handle hero images on the blog and would like if we could reimagine the blog presentation in general. I would like if it kept its mobile first layout, but also had a more dense, magazine style editorial layout for the web interface that had more navigation, cross referencing, backlinks, inline diagrams, images, figures, pull quotes with more of a statement, and a tighter integration of the carousel from the beginning so that it doesn't feel like a detached afterthought.

> scripted, deterministic coded plans, template first with a test before applying live

Steps 1 to 3 are done and touch nothing live. Step 4 onward waits for his yes.

## Where this sits: the apex navigation plan

`docs/journal/2026-11-14-apex-navigation/` (merged as #272, still a draft waiting on his go) owns the site's navigation: one project registry (burst 2), a route inventory, a gate that every page has at least one inbound link that isn't the nav (burst 3a), the `/writing` vs `/blog` decision (burst 1), and a nav generated from data (burst 5). Its principle is "one registry, many surfaces".

So this plan is scoped down to fit inside it:

| This plan does | This plan leaves to the apex plan |
|---|---|
| The essay page: reading layout, figures, statements, plates, end matter | The essay index and front page (burst 1 decides `/writing` vs `/blog`). The front-page mock is kept, marked **Parked**. |
| End matter built by one function, `endMatterTargets()`, from what exists today: the type listing, the `project:` page, project siblings | The project registry (burst 2). When it lands, it replaces the inside of that one function; the page doesn't change. |
| Counts how many essays link to each listing and project page (`reach.json`) | The inbound-link gate itself (burst 3a). This plan's counts are evidence for it, not a second gate. |
| Header and Footer untouched | Nav from data (burst 5) |

## What changed from 0.1.0, and why

I reviewed 0.1.0 against the whole site, not the two essays it was built from. These ideas were dropped; they stay listed so the reasoning is visible.

- ~~A 15rem right margin for figures, quotes and plates.~~ About 20 of 25 essays have nothing to put there, so most pages would carry an empty column. Now: two tracks, a contents rail and a 50rem main column; figures and plates sit in the text.
- ~~The carousel as the first thing under the title.~~ On a phone it would push the first paragraph below the first screen (my arithmetic, not measured). Now: nothing sits between the title and the first paragraph but the contents. A plate's note appears inside the section it distils, and the whole deck follows the essay.
- ~~"Related" from shared tags, and "Linked from".~~ No essay links to another, so "Linked from" was empty everywhere, and tag overlap is a guess. Now: "Part of <project>" with its sibling essays (11 essays have at least one), "Cited by" only where a real link exists, and "More <type>" from the listing every essay already belongs to.
- ~~A rule that guesses hero placement from alt text.~~ It decides only 8 of 25 posts with confidence. Now: an explicit table for him to fill (below); the guess only pre-fills it.
- ~~A mock of the two richest essays.~~ Added a plain one (*Content Strategy as Community Practice*: no hero, no deck, no project) so the layout is tested on the common case.

## What exists today (read from the repo)

| Where | What it does now |
|---|---|
| `src/layouts/BlogPost.astro` | Every hero, diagram or photo, renders as a 480px banner at `brightness(0.55)` under a scrim. |
| same file | `CarouselStrip` mounts after `.prose`. |
| `src/content/blog/*` | 24 published essays and 1 draft. 15 have a `project:`; 11 share it with another essay. Types: 11 field notes, 6 dispatches, 7 artifacts. 2 have decks. 0 essay-to-essay links. |
| `docs/social/<id>/slides.json` | Each slide names its source (`post §<heading>, para N`), enough to pin a plate to its section. |

## The design in one paragraph

Mobile stays one column. At 1100px and up the essay has two tracks: a sticky contents rail and a 50rem main column with the text held to a 41rem measure. A diagram is Fig. 1, full brightness, inline after the opening paragraph; *The Environment Started Thinking* already works this way since #274. A photo hero becomes an optional cover, never dimmed. A title card stays a share image only. A plate's note sits boxed inside its section; the full deck follows the essay. The end matter names the essay's project and siblings, any real citations, more of its type, and other ways to read it. The kicker's type links to its listing.

## Steps

### 1. Inventory (done)
- **Run:** `python3 -I scripts/design/editorial_v2/render_mock.py` from the repo root.
- **Makes:** `mock/inventory.json` (every post: hero, sections, deck, links, backlinks, siblings) and `mock/reach.json` (essays linking to each listing and project page).
- **Check:** `--check` prints `mock up to date`.

### 2. Templates and the test mock (done)
- **Templates:** `templates/{essay.html, front.html, editorial.css}`. No script tags. `front.html` is parked.
- **Mock:** *The Break Is the Record* (diagram, interactive figure, deck), *A Fortress That Forgets* (photo hero, statements, section breaks, code, project with 3 siblings), *Content Strategy as Community Practice* (plain).
- **Check:** `python3 -I scripts/design/editorial_v2/test_mock.py`, 37 tests (6 added in 0.2.1 for the PR 275 review: site URL read from `src/consts.ts`, site-root links resolved, statement quotes not overridden, author choices kept, `--check` sees edited or missing images). Besides 0.1.0's checks (determinism, no JavaScript, drafts never rendered, alt text, anchors, figure order, no dimmed hero, plates pinned, WCAG AA in both themes, reduced motion, no z-index), new ones hold the review's findings: the mock includes a plain essay; nothing between title and first paragraph but the contents; plates after the prose; two tracks and no margin column; every essay links its listing and project; no empty end-matter section; the case that started this stays inline. Three faults were planted to prove the new tests fail (plates back on top, a margin column back, the plain essay removed); each was caught, then reverted.

### 3. Hero placement table (needs him)
`mock/migration-plan.json` has one row per post: `decision` (figure, cover, card, none), `proposed_by_rule`, `confidence`, `why`, `author_confirmed`. The alt-text rule pre-fills it: 9 settled (7 no hero, 2 SVG diagrams), 16 to check (15 cover, 1 card). He records each choice in `docs/design/editorial-v2/hero-placement.json`, which the generator only reads, so a rebuild never erases it (0.2.1, after review on PR 275); the build in step 5 refuses any row not confirmed there.

### 4. Apply to the Astro site (waits for his yes)
On a branch, never on main. The old layout stays a working file.
1. Add `src/layouts/EditorialPost.astro` beside `BlogPost.astro`, which is not edited.
2. Switch the one import in `src/pages/blog/[...slug].astro`. Reverting is that one line.
3. Content model, all optional: `heroPlacement: 'figure' | 'cover' | 'card'`, `heroCaption`. (`related:` from 0.1.0 is dropped; the project registry will carry that.)
4. Components in `src/components/blog/`: `Figure.astro`, `Statement.astro` (`PullQuote.astro` maps onto it), `PlatesStrip.astro`, `PlateNote.astro`, `EssayRail.astro`, `EndMatter.astro`.
5. `src/utils/endMatter.ts`: `endMatterTargets()` and siblings, the same rules as `lib.py`, with a vitest file ported from `test_mock.py`. The one place the registry plugs in later.
6. Frontmatter edits per the confirmed table; one line each, no prose touched.
- **No new inline JavaScript.** If any is added, `npm run csp:hashes` and the hash lock in `npm run check` apply. PR 251's carousel build is untouched; plates read the same `slides.json`.

### 5. Gate before the PR leaves draft
- `npm run check`, `npm test`, `npm run test:editorial`, `npm run test:ops`, `npm run links:check`, and the confirmed-table check.
- Reach: every essay links its type listing and, if it has one, its project page (counts recorded in the PR).
- Screenshots of four essays at 390px and 1440px, dark and light, reduced motion on. design-touchstone against the built pages.

### 6. Draft PR, then his look
It changes every essay page, so it comes to him before merge even though it would pass the merge rule.

## What this plan does not do
- Rewrite any published sentence. The "**Shareable version:**" lines stay until he decides.
- Invent links between essays. "Cited by" shows only real links.
- Touch the header, footer, essay index or front page.
