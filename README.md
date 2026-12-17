# Mazze LeCzzare — Personal Blog

[![CI](https://github.com/mazze93/mazze-leczzare-blog/actions/workflows/ci.yml/badge.svg)](https://github.com/mazze93/mazze-leczzare-blog/actions/workflows/ci.yml)
[![CodeQL](https://github.com/mazze93/mazze-leczzare-blog/actions/workflows/codeql.yml/badge.svg)](https://github.com/mazze93/mazze-leczzare-blog/actions/workflows/codeql.yml)
[![Lighthouse](https://github.com/mazze93/mazze-leczzare-blog/actions/workflows/lighthouse.yml/badge.svg)](https://github.com/mazze93/mazze-leczzare-blog/actions/workflows/lighthouse.yml)
![Framework](https://img.shields.io/badge/Astro%207-BC52EE?logo=astro&logoColor=white)

Security engineering, technical writing, and essays from Mazze LeCzzare — founder of Secure Pride. Infrastructure and story for systems with real human stakes.

**Live at [mazzeleczzare.com](https://mazzeleczzare.com).** Built privacy-first: no trackers, no analytics scripts, static delivery on Cloudflare Pages.

[![mazzeleczzare.com homepage — From Erasure to Signal](docs/site-home.png)](https://mazzeleczzare.com)

## agelace on this site

The local-first story-world workshop ships its own landing folio, illustrated install guide, and press shots under `public/agelace/` — lamp-and-archive design, same Canon / Proposed / Question marks as the app.

<p align="center">
  <a href="https://mazzeleczzare.com/agelace/">
    <img alt="agelace entry page — a leaf of the world set like a book" src="public/agelace/img/entry.webp" width="48%">
  </a>
  &nbsp;
  <a href="https://mazzeleczzare.com/agelace/">
    <img alt="agelace board — cards, threads, and seals on an endless table" src="public/agelace/img/board.webp" width="48%">
  </a>
</p>

<p align="center">
  <a href="https://mazzeleczzare.com/agelace/">
    <img alt="The Pattern — every page as a seal in a living web" src="public/agelace/img/pattern.webp" width="48%">
  </a>
  &nbsp;
  <a href="https://mazzeleczzare.com/agelace/">
    <img alt="The Forge type case — every face shown in itself" src="public/agelace/img/forge-case.webp" width="48%">
  </a>
</p>

- **Site** → [/agelace/](https://mazzeleczzare.com/agelace/) · **Guide** → [/agelace/guide/](https://mazzeleczzare.com/agelace/guide/) · **Sandbox** → [agelace-demo.pages.dev](https://agelace-demo.pages.dev/)
- **Source** → [github.com/mazze93/agelace](https://github.com/mazze93/agelace) (README redesigned around the same design system)
- **Packaging** → free (or one-time) core; paid **world templates** that restyle the UI and seed boards/fonts/IP lines — decision record in the agelace repo at `docs/product/PACKAGING.md`

Also linked from the footer, `/work`, `/writing`, `llms.txt`, and the agent skill at `public/.well-known/agent-skills/agelace/`.

## Stack

| Layer | Technology |
| --- | --- |
| Framework | Astro 7 (fully static, `output: "static"`) |
| UI islands | React 19 — interactive components only |
| Content | Markdown + MDX via Astro Content Collections |
| Edge functions | Cloudflare Pages Functions (`functions/api/`) |
| Fonts | Cormorant Garamond, Cormorant SC, DM Mono, DM Sans, Playfair Display via `@fontsource`; Space Grotesk + Crimson Pro on `/cipher-gothic/` only |
| RSS | `@astrojs/rss` — `/rss.xml` |
| Deploy | Cloudflare Pages |

## Commands

```bash
npm install        # Install dependencies
npm run dev        # Dev server → 127.0.0.1:4321, with production headers + report-only CSP
npm run dev:edge   # Build, then Pages Functions + middleware + _headers locally → 127.0.0.1:8788
npm run build      # Static build → dist/
npm run preview    # Preview built site locally
npm run check      # Build + TypeScript check + CSP hash check (repo-standard validation)
npm run csp:hashes # After a build: rewrite the script-lock allowlist when an inline script changed
npm run docs:check # Validate docs/instruction consistency
npm run test       # Unit tests (vitest)
npm run test:ops   # node:test suites under scripts/ (cathedral, link check, live check)
npm run links:check # After a build: every internal link in dist/ resolves
npm run live:check # Smoke-check production (or pass a preview URL)
```

## Deployment

Deployed to **Cloudflare Pages** (not Workers, not Vercel).

Build settings:
- **Build command**: `npm run build`
- **Build output directory**: `dist`
- **Root directory**: `/`

### Contact form

The `/contact` form (`functions/api/contact.ts`) uses a webhook delivery path:

1. **Webhook** — set `CONTACT_WEBHOOK_URL` as a Cloudflare secret.
2. Optional: `CONTACT_WEBHOOK_AUTH_HEADER` for an Authorization header expected by the receiver.

Non-secret vars (`CONTACT_FROM_EMAIL`, `CONTACT_SUBJECT_PREFIX`) live in `wrangler.toml` under `[vars]`. Route-level rate limiting for Pages Functions should be managed in the Cloudflare dashboard rather than `wrangler.toml`.

```bash
npx wrangler secret put CONTACT_WEBHOOK_URL
npx wrangler secret put CONTACT_WEBHOOK_AUTH_HEADER
```

## Project Structure

```text
src/
  components/       # Astro + React components
  content/blog/     # Markdown/MDX posts (Content Collection)
  layouts/          # BlogPost.astro, HomepageLayout.astro
  pages/            # File-based routes
    about.astro     # Full custom page — hero, work cards, engagement types
    cipher-gothic.astro  # Cipher Gothic design system documentation
    rss.xml.js      # RSS feed
  styles/           # global.css + homepage.css
  consts.ts         # Site-wide constants (single source of truth)

functions/api/
  contact.ts        # Contact form delivery
  share-event.ts    # Paragraph quote share telemetry

public/
  apple-touch-icon.png  # iOS home screen icon (180×180)
  favicon-32.png        # PNG favicon fallback (32×32)
  bimi-logo.svg         # BIMI email brand mark
scripts/ops/        # Local operational scripts
docs/operations/    # Agent protocol and session memory
```

## Authoring Posts

Create `src/content/blog/your-slug.md` with frontmatter:

```yaml
---
title: "Post Title"
description: "One-sentence description."
pubDate: 2026-04-14
heroImage: ../../assets/images/blog/your-image.jpg   # optional — relative path, processed by Astro
---
```

Post appears at `/blog/your-slug/` and surfaces on the homepage if in the 6 most recent.

## License

- **Code** (site software): [MIT](LICENSE) — copyright only.
- **Essay text** (`src/content/blog/`): [CC BY 4.0](LICENSE-CONTENT.md) by default.
- **Patents:** reserved — no patent license is granted by publication. See [PATENTS.md](PATENTS.md).
- **Standalone pages, papers, images, and other non-essay content:** © Mazze LeCzzare; all rights reserved unless a file says otherwise.
