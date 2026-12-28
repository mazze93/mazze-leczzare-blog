---
title: Editorial v2 — blog layout redesign plan
version: 0.1.0
date: 2026-12-17
status: proposal — waiting on the author's yes before step 4
tags: [design, blog, layout, carousel, figures, plan]
provenance: written by Claude from the current repo at 32fcb8c; mock built by scripts/design/editorial_v2/render_mock.py
---

# Editorial v2: blog layout redesign plan

Mazze's ask, in his words:

> I hate how we handle hero images on the blog and would like if we could reimagine the blog presentation in general. I would like if it kept its mobile first layout, but also had a more dense, magazine style editorial layout for the web interface that had more navigation, cross referencing, backlinks, inline diagrams, images, figures, pull quotes with more of a statement, and a tighter integration of the carousel from the beginning so that it doesn't feel like a detached afterthought.

> scripted, deterministic coded plans, template first with a test before applying live

This plan is the scripted version. Steps 1 to 3 are done and touch nothing live. Step 4 onward waits for his yes.

## What exists today (read from the repo, not remembered)

| Where | What it does now |
|---|---|
| `src/layouts/BlogPost.astro` | Every hero, diagram or photo, renders as a 480px banner at `brightness(0.55)` under a scrim. `heroDim` defaults to `true`. |
| same file | `CarouselStrip` mounts after `.prose`, so the deck arrives after the reader has finished. |
| `src/content/blog/*` | 25 posts. No essay links to another essay, so there are zero backlinks to show. |
| `docs/social/<id>/slides.json` | Each slide already names its source (`post §<heading>, para N`), which is enough to pin a plate to its section. |

## The design in one paragraph

Mobile stays one column. At 1100px and up the essay becomes three tracks: a sticky contents rail, the 40rem text, and a 15rem margin. Figures, statement quotes and carousel plates break out of the text into the margin. The carousel is the first thing under the title ("The argument in N plates"), each plate links to the section it distils, and the same plate reappears in that section's margin. A diagram hero becomes Fig. 1, full brightness, inline after the opening paragraph. A photo hero becomes an optional cover beside the title, never dimmed. A title card stays an index and share image. Every essay ends with Related, Linked from, and Read it another way.

## Steps

Each step names its script and the check that must pass before the next step starts.

### 1. Inventory (done)
- **Run:** `python3 -I scripts/design/editorial_v2/render_mock.py` from the repo root.
- **Makes:** `docs/design/editorial-v2/mock/inventory.json` (every post: hero, sections, deck, links, backlinks).
- **Check:** `--check` prints `mock up to date`.

### 2. Templates and the test mock (done)
- **Templates:** `docs/design/editorial-v2/templates/{essay.html, front.html, editorial.css}`. No script tags.
- **Mock:** two real essays, *The Break Is the Record* (diagram hero, interactive figure, deck) and *A Fortress That Forgets* (photo hero, statement quotes, inline photo, section breaks, code), plus a front page.
- **Not rendered on purpose:** drafts, including *The Environment Started Thinking*, which another thread is editing.
- **Check:** `python3 -I scripts/design/editorial_v2/test_mock.py` — 23 tests. Determinism, no JavaScript, drafts never rendered, every image has alt, every `#anchor` resolves, figures numbered in order, no dimmed hero, every plate pinned to a real section, backlinks mirror links, WCAG AA for every text colour on both grounds in dark and light, reduced motion turns all motion off, no z-index. Three faults were planted to prove the tests can fail (a 2.50:1 colour, a script tag, an unguarded animation); each was caught, then reverted.

### 3. Migration plan (done, needs the author)
- **Makes:** `mock/migration-plan.json`, one row per post with `decision` (figure, cover, card, none), `confidence` (settled or check), `why`, and `author_confirmed: null`.
- **The rule:** an `.svg` is a figure. Otherwise the alt text decides by what it opens with ("A sketch on worn paper…" is a figure; "A codex dense with symbolic diagrams" is a photo of a book, so a cover). A title card is a card.
- **Settled without a look:** 6 posts with no hero, 2 SVG heroes. **Needs a yes or a change:** 17 rows marked `check`. *The Environment Started Thinking* comes out as a figure.
- **Check:** the live build in step 5 refuses any row whose `author_confirmed` is still `null`.

### 4. Apply to the Astro site (waits for his yes)
On a branch, never on main. The old layout stays a working file, not only history.
1. Add `src/layouts/EditorialPost.astro` beside `BlogPost.astro`. `BlogPost.astro` is not edited.
2. Switch the one import in `src/pages/blog/[...slug].astro`. Reverting is that one line.
3. Content model (`src/content.config.ts`), all optional so no post breaks:
   - `heroPlacement: 'figure' | 'cover' | 'card'` (replaces the meaning of `heroDim`, which stays readable for old posts)
   - `heroCaption: string`
   - `related: string[]` (slugs he picks by hand, shown before computed ones)
4. Components in `src/components/blog/`: `Figure.astro` (number, caption, width: text, wide, margin), `Statement.astro` (the new pull quote; `PullQuote.astro` stays and maps onto it), `PlatesStrip.astro` and `PlateNote.astro` (from `slides.json`, pinned by `source`), `EssayRail.astro`, `CrossRefs.astro`.
5. `src/utils/xref.ts`: backlinks and related, the same rules as `lib.py`, with a vitest file ported from `test_mock.py`.
6. Frontmatter edits per the confirmed migration plan. Each edit is one line added; no prose is touched. *The Environment Started Thinking* is changed only by the thread that owns it, or after it hands the file back.
- **Zero new inline JavaScript.** The rail is a `<details>` and a sticky `<nav>`; plates scroll with CSS. If any inline script does get added, `npm run csp:hashes` and the hash lock in `npm run check` apply.

### 5. Gate before the PR leaves draft
- `npm ci && npm run check` (build, `tsc`, CSP hash lock), `npm test`, `npm run test:editorial`, `npm run test:ops`.
- Link check over the built site, and the confirmed-plan check from step 3.
- Screenshots of four essays and the blog index at 390px and 1440px, in dark and light, and with reduced motion on.
- design-touchstone against the built pages, not the source.

### 6. Draft PR, then his look
- PR shows before and after screenshots. Because it changes every essay page, it comes to him before merge, even though it would pass the merge rule.

## What this plan does not do
- It does not rewrite any published sentence. The "**Shareable version:**" lines stay until he decides whether the plates header replaces them (column `share_line` in the plan).
- It does not invent links between essays. "Linked from" stays empty until essays link to each other; `related:` is how he can fill the gap by hand.
- It does not touch PR 251's carousel build; the plates read the same `slides.json`.

## Findings to decide on
1. **No essay links to another.** The backlinks feature has nothing to show until that changes. Suggest linking related essays in the prose as they are revised.
2. **The hero rule is a guess for 17 posts.** The plan file lists each with its reason.
3. **A Fortress That Forgets has one real heading.** Its rail falls back to its four section breaks, labelled by their opening words.
