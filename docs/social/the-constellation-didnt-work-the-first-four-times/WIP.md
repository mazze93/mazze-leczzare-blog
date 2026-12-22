---
version: 0.1.1
created: 2026-12-21
by: Signal Plate — Carousel (scheduled run)
status: wip
tags: [carousel, wip, the-constellation-didnt-work-the-first-four-times]
---

# WIP: what this branch has and what it still needs

## On the branch

- `slides.json`: 9 slides, copy through the editorial gate (report in the PR body). Blob `2a432da`.

## What this run did and could not do

This run could clone the repo, run `npm ci` (with npm 11), `copy_probe.py`, `npm run check` (exit 0) and `npm run docs:check` (exit 0, with skill copies unverified and two link hosts unreachable from the session). It could not render: the session has no Chromium, and browser downloads are switched off in its environment (`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`). So none of these exist yet:

1. **Theme `astrolabe`** (`scripts/carousel/themes/astrolabe.css`). The deck needs its own identity (CLAUDE.md, 2026-11-25). Suggested register: the `/constellation` plate itself. Night-sky ground, a graduated limb as the running head, one gold tapered rule as the accent, and the post's own idea on slide 7 (the rule's width follows the margin of the lead). `ledger` would also fit the argument, but the Nov 25 rule says decks must not be interchangeable, so the choice is Mazze's. Contrast is measured with `contrast.py`, and `--deck-astrolabe` / `--deck-astrolabe-deep` go in `global.css` in the same commit.
2. **The build:** `python3 scripts/carousel/build.py the-constellation-didnt-work-the-first-four-times --ship`, then the contact sheet, looked at slide by slide.
3. **The Shareable line**, added to `src/content/blog/the-constellation-didnt-work-the-first-four-times.md` at the end of the prose only once the PDF exists:

   ```markdown
   > **Shareable version:** [a 9-slide carousel (PDF)](/social/the-constellation-didnt-work-the-first-four-times.pdf) distilling the five passes and the discipline that fixed them — built for LinkedIn, sized for anywhere else.
   ```
4. `npm run check`, `npm run docs:check`, `strip_check.py`, and the `dist/` link check.

CI on this PR fails until steps 1 and 2 land, because `collectDecks` picks up `slides.json` and expects previews.

## Changes

- 0.1.1 (2026-12-21): Shareable line was "distilling the five passes, the two real bugs and the discipline that fixed them". That is a three-item list the skill warns against, so "the two real bugs" was cut.

## One paste on the Mac

Repo: `~/Projects/mazze-leczzare-blog` (uses jj; plain git works too).

```bash
cd ~/Projects/mazze-leczzare-blog && git fetch origin && git switch carousel/the-constellation-didnt-work-the-first-four-times && claude "Use the carousel skill to finish this deck: read docs/social/the-constellation-didnt-work-the-first-four-times/WIP.md, write the astrolabe theme (measure contrast), run build.py --ship, add the Shareable line, run npm run check, docs:check and strip_check, show me the contact sheet, then commit and push to this branch. Do not merge."
```

After it pushes, this note can stay as the build record or move to `BUILD.md` beside it. Delete nothing.
