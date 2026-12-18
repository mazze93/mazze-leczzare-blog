---
version: 0.1.0
created: 2026-12-14
by: Signal Plate — Carousel (scheduled run)
status: wip
tags: [carousel, wip, the-lock-icon-is-not-security]
---

# WIP: what this branch has and what it still needs

## On the branch

- `slides.json`: 8 slides, copy final and through the editorial gate (report in the PR body). Blob `f727a81`.

## Not built yet, and why

The scheduled run could not clone this repo. The session's git proxy refused it (HTTP 403: "mazze93/mazze-leczzare-blog is not in this session's authorized repository set"). The GitHub gateway writes text only. So none of these exist yet:

1. **Theme `handshake`** (`scripts/carousel/themes/handshake.css`). The deck needs its own identity (CLAUDE.md, 2026-11-25). Suggested register: a protocol trace. Dark terminal ground, one green "established" accent for the lock, mono state labels, and the five TLS states drawn as a state ladder on slide 4. Contrast numbers must be measured with `contrast.py`, and the two `--deck-handshake` / `--deck-handshake-deep` tokens go in `global.css` in the same commit.
2. **The build:** `python3 scripts/carousel/build.py the-lock-icon-is-not-security --ship` (PDF + `public/social/the-lock-icon-is-not-security/NN.webp`).
3. **The Shareable line** in `src/content/blog/the-lock-icon-is-not-security.mdx`, at the end of the prose, only once the PDF exists (so the link never points at nothing):

   ```markdown
   > **Shareable version:** [an 8-slide carousel (PDF)](/social/the-lock-icon-is-not-security.pdf) distilling the state machine under the padlock and the discipline of honest abstraction — built for LinkedIn, sized for anywhere else.
   ```
4. `npm run check`, `npm run docs:check`, `strip_check.py`, and the `dist/` link check.

CI on this PR fails until steps 1 and 2 land, because `collectDecks` picks up `slides.json` and expects previews.

## One paste on the Mac

Repo: `~/Projects/blog/mazze-leczzare-blog` (uses jj; plain git works too).

```bash
cd ~/Projects/blog/mazze-leczzare-blog && git fetch origin && git switch carousel/the-lock-icon-is-not-security && claude "Use the carousel skill to finish this deck: read docs/social/the-lock-icon-is-not-security/WIP.md, write the handshake theme (measure contrast), run build.py --ship, add the Shareable line, run npm run check and docs:check and strip_check, show me the contact sheet, then commit and push to this branch. Do not merge."
```

After it pushes: delete nothing; this note can stay as the build record, or move to `docs/social/the-lock-icon-is-not-security/BUILD.md`.
