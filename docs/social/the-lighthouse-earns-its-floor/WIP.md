# WIP: finish this deck

The scheduled carousel run on 2026-11-30 built and checked this deck in its
sandbox, but could not push all of it. The git proxy refused this repo for
the run, and the API tools it used instead write text files only. So this
branch has the text sources. The PDF, the nine previews and three small
edits come from the steps below.

Passed in the sandbox, from the same sources as this branch: copy gate,
contrast, layout (9 slides, no overflow), tagged PDF (9 pages, text layer on
every page, 115 KB), `npm run check`, `npm run docs:check`, `npx vitest run`
(310/310), `strip_check.py` (every check), and the built post linking
`/social/the-lighthouse-earns-its-floor.pdf`, with the PDF in `dist/`
byte-identical to the built one.

## Finish

```bash
git fetch origin && git switch carousel/the-lighthouse-earns-its-floor
git apply docs/social/the-lighthouse-earns-its-floor/WIP.patch   # render.py DM Sans faces, --deck-beacon tokens, Shareable line
python3 scripts/carousel/build.py the-lighthouse-earns-its-floor --ship
npm run check && npm run docs:check
git rm docs/social/the-lighthouse-earns-its-floor/WIP.md docs/social/the-lighthouse-earns-its-floor/WIP.patch
git add public/social/the-lighthouse-earns-its-floor.pdf public/social/the-lighthouse-earns-its-floor scripts/carousel/render.py src/styles/global.css src/content/blog/the-lighthouse-earns-its-floor.md
```

By hand in CLAUDE.md, second `CarouselStrip.astro` bullet: the "Themes so
far" sentence should add `beacon` (night sea, DM Sans, a teal beam from the
upper right and an eroded-strata floor edged in amber).

Until the build step runs, CI will fail on this branch: the post has a
`slides.json` and no previews in `public/social/`.

## Reproducibility note

In the sandbox, rebuilding the two existing decks gave PDFs and previews that
differ from the committed ones, with or without this branch's render.py
change (same md5 both ways). That comes from the sandbox's Chromium, not from
this change. Nothing for the older decks was committed.
