# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> Local: `~/Projects/blog/mazze-leczzare-blog` (alias `~/Code/blog/…`) · Repo: `mazze93/mazze-leczzare-blog` · Domain: `mazzeleczzare.com`

Security engineering, technical writing, and essays at the intersection of infrastructure and story. The site is a "static-first working studio" for public-facing work, field notes, and three design systems — Kintsugi, Cipher Gothic, and Haven/Ink (see Design Systems below).

## Stack

| Layer | Technology |
| --- | --- |
| Framework | Astro 7 (`output: "static"`, fully SSG, `trailingSlash: "always"`) |
| UI islands | React 19 (`@astrojs/react`) — used only where interaction earns its keep |
| Content | Markdown + MDX via Astro Content Collections (loader API) |
| Edge functions | Cloudflare Pages Functions (`functions/`) |
| Styles | Hand-authored CSS custom properties only — see Styles section. No Tailwind (retired 2026-08-03) |
| Fonts | Mostly `@fontsource` `@import`s in `global.css`/`homepage.css`: Cormorant Garamond, Cormorant SC, DM Mono, DM Sans, Literata (blog prose body — `--font-prose`), Playfair Display; Space Grotesk Variable + Crimson Pro on `/cipher-gothic/` only. Inter is the exception — declared with explicit `@font-face` rules pointing at the already-deployed `/fonts/inter-*.woff2` (see Fonts note below). `BaseHead.astro` preloads exactly one file — Cormorant Garamond latin-400 — imported through Vite with `?url`, never a hardcoded path. |
| RSS | `@astrojs/rss` — feed at `/rss.xml`, auto-generated from blog content collection (summaries). `/feed.json` is the full-text scholarly feed (JSON Feed 1.1) that Rogue Scholar harvests for DOIs |
| Sitemap | `@astrojs/sitemap` (auto-generated). `/admin/*` and `/login/` are filtered out; standalone `.html` pages are listed without the extension, the URL Pages answers 200 on. Use that form in their canonical tags too |
| Email | `mimetext` + Cloudflare Email binding (`cloudflare:email`) |
| Type checking | TypeScript 7 strict mode + `tsc` via `npm run check` |
| Deploy CLI | Wrangler 4 (`wrangler.toml` manages Pages/Functions config) |
| Node | 24.x (`.nvmrc`) |

## Key Commands

```bash
npm run dev        # Astro dev server (127.0.0.1:4321) — production headers, report-only CSP + Trusted Types
npm run dev:edge   # astro build, then the Pages runtime locally (127.0.0.1:8788) — see Local edge parity
npm run build      # Static build → dist/
npm run preview    # Preview dist/ locally
npm run check      # astro build && tsc && CSP hash check (repo-standard validation)
npm run csp:hashes # after a build: rewrite the script-lock allowlist when an inline script changed
npm run test       # vitest run — unit tests for src/**/*.test.ts
npm run test:watch # vitest watch mode
npm run docs:check # Validate doc command references and deployment terminology
npm run test:ops   # node:test suites under scripts/ (cathedral generator, link check, live check)
npm run links:check # after a build: every internal href/src/srcset in dist/ resolves (CI runs it)
npm run live:check # smoke-check production (or pass a preview URL) — see Live check below
```

Run a single test file or case with vitest directly, e.g.
`npx vitest run src/utils/decay.test.ts` or `npx vitest run -t "some test name"`.

**Always run `npm run check` before committing any code change.** Tests cover
`src/utils/` pure logic (decay, layout, node aggregation) and the admin
dashboard's post-filtering/sorting — run `npm run test` when touching those.

Git hooks live in `.githooks/` (tracked); the `prepare` script points
`core.hooksPath` at it, so worktrees and fresh clones get them too. `pre-push`
blocks pushes if `public/` has untracked files that would silently be missing
from the deploy.

## Site Identity (`src/consts.ts`)

All constants are imported from `src/consts.ts` — never hardcode these inline.

```text
SITE_TITLE           = "Mazze LeCzzare"
SITE_DESCRIPTION     = "Security engineer, content strategist, and founder of Secure Pride. Essays and infrastructure for systems with real human stakes."
SITE_URL             = "https://mazzeleczzare.com"
SITE_AUTHOR          = "Mazze LeCzzare"
SITE_EMAIL           = "mailto:security@mazzeleczzare.com"
SITE_GITHUB_URL      = "https://github.com/mazze93"
SITE_TWITTER         = "@southerncunning"
SITE_REPO_URL        = "https://github.com/mazze93/mazze-leczzare-blog"
SITE_DEFAULT_OG_IMAGE = "/mazze-leczzare-social-preview.png"
COMPASS_LABEL        = "Mazze LeCzzare — home"
TURNSTILE_SITE_KEY    = "0x4AAAAAAEYJ6c3cC0X8i_-F"
```

## Directory Structure

```text
src/
  assets/images/blog/ # Processed blog images (referenced in MDX with relative paths)
  components/         # Astro + React components (see Components section below)
  content/blog/       # Markdown/MDX blog posts (Content Collection)
  content/signal/     # Signal transmissions (Content Collection)
  content/tesserae/   # Tesserae — mosaic-tile fragments (Content Collection)
  data/               # Page content kept apart from layout (about.ts) + checkmate-witness.json snapshot
                      #   + work-attestation.json (weekly /work evidence record — see Work provenance)
  utils/              # Constellation logic, split pure-vs-Astro for testability (see Constellation System below):
    decay.ts          #   pure — age/committed/resolved → Zone ("undefined"|"experiment"|"signal"|"resolved")
    layout.ts         #   pure — deterministic (seeded) node position/style from a Zone
    nodes.ts          #   pure — aggregates raw collection entries into project nodes
    collectNodes.ts   #   astro:content wrapper — calls getCollection + nodes.ts.aggregateNodes
    carousel.ts       #   pure — slides.json → Deck (alt text per slide, preview paths, links)
    collectDecks.ts   #   import.meta.glob wrapper — discovers docs/social/*/slides.json
    turnstileTrustedTypes.ts # Trusted Types policy for ContactForm's Turnstile loader (one exact URL)
    projectDescription.ts # pure — /project/[slug] meta description: thesis, else the piece titles
    workProvenance.ts #   pure — /work tier rules: structural (offline, tested) + attestation (reads work-attestation.json)
  layouts/            # BlogPost.astro, HomepageLayout.astro
  pages/              # File-based routes
  styles/             # global.css, homepage.css, compass.css, constellation-pages.css,
                      #   haven-ink.tokens.css
  cloudflare-email.d.ts # Type declarations for Cloudflare email binding
  consts.ts           # Site-wide constants
  content.config.ts   # Content collection schema (Astro loader API)
  env.d.ts            # Astro env type declarations

functions/
  _middleware.ts      # Global Cloudflare middleware — JWT auth + Markdown-for-Agents + security headers
  api/
    contact.ts        # Cloudflare Pages Function — contact form delivery
    share-event.ts    # Cloudflare Pages Function — quote share telemetry
    login.ts          # Cloudflare Pages Function — admin login
    logout.ts         # Cloudflare Pages Function — admin logout
    ingest.ts         # Cloudflare Pages Function — authenticated content ingest (commits to main)
  utils/
    csp.ts             # The site CSP — single source for the middleware (enforced) and astro dev (report-only)
    canonicalHost.ts   # pages.dev alias → mazzeleczzare.com redirect rule (tested in src/utils/canonicalHost.test.ts)
    csp-hashes.generated.ts # Script lock allowlist: SHA-256 of every inline <script> outside /artifacts/ (npm run csp:hashes; committed, checked by npm run check)
    webBotAuth.ts      # RFC 9421 Ed25519 request signing (Web Bot Auth) for this site's outbound requests

public/
  _headers            # Cloudflare security headers + agent discovery Link headers
  _redirects          # Cloudflare redirects (/manifesto/ → /work/)
  .well-known/        # Agent/MCP discovery files (see Agent Discoverability section)
  fonts/              # Shared self-hosted woff2, served at /fonts/* to the standalone
                      #   HTML pages under public/ (NOT to the Astro site, which gets
                      #   its fonts from @fontsource via global.css — the one exception
                      #   is the Inter @font-face block, which reuses these files).
                      #   Every file here resolves — the two legacy atkinson-*.woff
                      #   orphans were retired 2026-08-03.
  images/blog/        # Static blog images (served directly, no processing)
  papers/             # Formal-argument PDFs, citable and stable — linked from a post
                      #   with a "Formal companion" line and cataloged in
                      #   /writing under "02 — Papers" (see writing/index.astro)
  social/             # Shareable LinkedIn/social carousel PDFs, one per post that has
                      #   one — 1080-wide multi-page decks distilling a post's argument,
                      #   linked from that post with a "Shareable version" line. Not
                      #   cataloged in /writing (they're derivative collateral, not a
                      #   primary work). Built via the `carousel` skill from
                      #   docs/social/<slug>/slides.json by scripts/carousel/build.py.

scripts/dev/          # edgeHeaders.ts — astro dev header parity + CSP report sink (dev only; see Local edge parity)
scripts/ops/          # Local operational scripts (not part of the site build)
scripts/carousel/     # Carousel pipeline: build.py (slides.json → tagged PDF), render.py
                      #   (templates), copy_probe.py (prose gate), contrast.py, themes/*.css
docs/social/<slug>/   # Carousel source: slides.json (committed); build/ is gitignored
docs/operations/      # Agent operations protocol and memory files
docs/journal/         # Live session journal (PLAN/DECISIONS/CHECKPOINT); archive/ holds closed ones
BUILD_JOURNAL.md      # Burst-workflow operating manual + Stratum ledger discipline (root)
.stratum-log          # Single line: this repo's Stratum decision-log id (mazze-leczzare-blog)
docs/archive/         # Files pulled out of a build path but kept in git — see its README
files/                # HTML prototypes and design notes (not deployed; gitignored)
```

## Routes

| URL               | File                                | Notes                                    |
| ----------------- | ----------------------------------- | ---------------------------------------- |
| `/`               | `src/pages/index.astro`             | BreathingHero + last 6 posts list        |
| `/blog`           | `src/pages/blog/index.astro`        | All posts, sorted newest-first           |
| `/blog/[slug]/`   | `src/pages/blog/[...slug].astro`    | Dynamic blog post route                  |
| `/blog/field-notes` | `src/pages/blog/field-notes.astro`| Blog filtered to `contentType: 'field-note'` (essays) |
| `/blog/dispatches` | `src/pages/blog/dispatches.astro`  | Blog filtered to `contentType: 'dispatch'` (position pieces/critiques) |
| `/blog/artifacts` | `src/pages/blog/artifacts.astro`    | Blog filtered to `contentType: 'artifact'` (posts shipping repos/transcripts/skills) |
| `/hire/` | `src/pages/hire/index.astro` | Fixed-scope repository hardening offer; service record in `src/data/services.ts`; contact inquiry at `/contact/?service=github-hardening`. Links the second offer under "Also offered". |
| `/hire/untrusted-input/` | `src/pages/hire/untrusted-input/index.astro` | Second offer (Untrusted Input Review, added 2026-12-26): parser and untrusted-input resource-exhaustion review; record `UNTRUSTED_INPUT_REVIEW` in `src/data/services.ts`; inquiry at `/contact/?service=untrusted-input-review`; fictional sample at `/downloads/untrusted-input-sample.md`. |
| `/contact`        | `src/pages/contact.astro`           | ContactForm island                       |
| `/about`          | `src/pages/about.astro`             | Researcher page — label/content rows (Info, Research, Current Study, Methods, Publications, Background, Collaborate, Cite, Contact). Content in `src/data/about.ts`, which lists its sources; mounts `SeamCursor` |
| `/cipher-gothic`  | `src/pages/cipher-gothic.astro`     | Design system documentation page        |
| `/work`           | `src/pages/work.astro`              | Work/portfolio page — one JSON per entry in `src/content/work/`, each with an evidence tier; every link carries a machine "checked" line from `src/data/work-attestation.json` (see Work provenance) |
| `/work/research-program-operations` | `src/pages/work/research-program-operations.astro` | Résumé page for the research-operations record; carries the one approved published email (see Key Constraints) |
| `/security`       | `src/pages/security.astro`          | Security disclosure policy               |
| `/roadmap`        | `src/pages/roadmap.astro`           | Designed status page — phases generated from one in-file list; linked from Footer |
| `/login`          | `src/pages/login.astro`             | Admin login page. Live, it sits behind Cloudflare Access (intended; see `functions/api/login.ts`) |
| `/admin`          | `src/pages/admin/index.astro`       | Admin dashboard (JWT auth-gated)         |
| `/admin/editorial` | `src/pages/admin/editorial/index.astro` | Editorial Desk — local-first authoring (drafts in the browser's IndexedDB; edits never change the published site). Embeds every **non-draft** post as an importable original in the static admin HTML, so a `draft: true` post must never be read here. `noindex`; behind the `/admin/*` guard |
| `/rss.xml`        | `src/pages/rss.xml.js`              | RSS feed endpoint                        |
| `/feed.json`      | `src/pages/feed.json.ts`            | Scholarly feed: full text of every post that passes `isArchivable()` (`src/utils/scholarlyFeed.ts`, pure + tested), author = ORCID iD. Rogue Scholar registers a DOI per item; a DOI cannot be withdrawn |
| `/signal`, `/signal/[slug]/` | `src/pages/signal/`      | Transmissions (signal collection)        |
| `/tesserae`, `/tesserae/[slug]/` | `src/pages/tesserae/`| Mosaic tiles (tesserae collection)       |
| `/writing`        | `src/pages/writing/index.astro`     | The catalogue — all published work by form |
| `/studio`         | `src/pages/studio.astro`            | The bench — projects by activity + decay proximity |
| `/constellation`  | `src/pages/constellation.astro`     | Full-bleed sky view — same node geometry as the homepage hero, wrapped in `AstrolabeChrome`, plus a flattened shadow index; static, no hydration |
| `/project/[slug]/`| `src/pages/project/[slug].astro`    | Pieces belonging to one project node     |
| `/support`        | `src/pages/support.astro`           | Support page                             |
| `/gay-wandering/` | `src/pages/gay-wandering/index.astro` | The book ("Book" in the header nav); own `--gw-*` palette |
| `/404`            | `src/pages/404.astro`               | Not-found page                           |
| `/social`         | `src/pages/social/index.astro`      | Carousels — every deck with a `slides.json`, newest first, each as a `CarouselStrip`; PDFs in `public/social/` share the prefix without clashing. Linked from the footer |
| `/cathedral`      | `src/pages/cathedral/index.astro`   | The Cathedral: a drawing set for the cognitive architecture (Stratum, Stele, Temenos) — elevation of every merged change as a brick, an astrolabe plate of how the tracks relate, details, pace chart, schedule and full ledger. Static, data from `src/data/cathedral/`; linked from the Studio menu, the footer's Work group and `/cognitive-topology/#cathedral`. The old `/artifacts/cathedral.html` 301s here |
| `/store`          | `src/pages/store.astro`             | Brief landing for `store.mazzeleczzare.com` (Claude Code plugins/skills); links out |
| `/nodes-manifest.json` | `src/pages/nodes-manifest.json.ts` | Constellation node manifest (build-time JSON) |
| `/witness/checkmate.json` | `src/pages/witness/checkmate.json.ts` | checkmate's head as last witnessed here, in checkmate's ledger.json shape (build-time JSON) |
| `/artifacts/*`    | `public/artifacts/*.html`           | Self-contained HTML artifacts (tessera-claude-anchor, tessera-cognitive-topology, tessera-class-closure, tree-of-knowledge, publication-surface, the-break-is-the-record, a-picture-of-what-it-expected, theatre-of-dependencies, tessera-first-dance-lesson, tessera-my-own-hand) — static files, no build step. **Only path granted `ARTIFACT_CSP`** — the one place CDN fonts are permitted |
| `/essays/the-breakthrough-artifact.html` | `public/essays/…`  | Standalone artifact, linked from `/writing/`. Fonts self-hosted from `/fonts/*` |
| `/intentional-fragility/` | `public/intentional-fragility/index.html` | Standalone page; ships its own `fonts/` subdirectory (relative `./fonts/` URLs) |
| `/writing/what-i-can-stand-by/` | `public/writing/what-i-can-stand-by/index.html` | Standalone page; ships its own `fonts/` subdirectory |
| `/theatre-of-dependencies/` | `public/theatre-of-dependencies/index.html` | Standalone landing for the [Theatre of Dependencies](https://github.com/mazze93/theatre-of-dependencies) instrument; ships its own `fonts/`; frames `/artifacts/theatre-of-dependencies.html`, which is **generated by that tool** (`theatre demo --out …`) — regenerate, don't hand-edit |
| `/agelace/`, `/agelace/guide/` | `public/agelace/index.html`, `public/agelace/guide/index.html` | Standalone landing + build-in-public record for [agelace](https://github.com/mazze93/agelace), and the friend's illustrated install guide. Ships its own `fonts/` (agelace's OFL faces) and `agelace.css`/`agelace.js`; no inline scripts. `img/*.webp` are generated by agelace's `scripts/press-shots.sh` (regenerate, don't hand-edit). Links out to the sandbox (`agelace-demo.pages.dev`, its own Pages project) instead of framing it, so this site's CSP is unchanged |
| `/auth.md`        | `public/auth.md`                    | [Auth.md](https://auth.md/) agent-authentication disclosure — see Agent Discoverability |
| `/PATENTS.md`     | `public/PATENTS.md` (mirror of root `PATENTS.md`) | Patent reservation: copyright licenses on this site do not grant patent rights |
| `/api/contact`    | `functions/api/contact.ts`          | POST only — form delivery                |
| `/api/ingest`     | `functions/api/ingest.ts`           | POST only — authenticated content ingest |
| `/api/share-event`| `functions/api/share-event.ts`      | POST only — quote telemetry              |
| `/api/login`      | `functions/api/login.ts`            | POST only — admin auth                   |
| `/api/logout`     | `functions/api/logout.ts`           | POST only — session clear                |

## Content Collections

Defined in `src/content.config.ts`. **Four collections**, all glob-loader: `blog`,
`signal` and `tesserae` are Markdown/MDX (`src/content/<name>/**/*.{md,mdx}`);
`work` is JSON (`src/content/work/<slug>.json`), one file per `/work` entry:

| Collection | What it holds | Extra schema fields beyond the blog set |
| ---------- | ------------- | --------------------------------------- |
| `blog` | Essays — the primary long-form surface | (full schema below) |
| `signal` | Transmissions from the field ledger — verse, fragments, correspondence. Entries (2026-12-11): `the-circuit-closes.mdx` (sealed `committed`), and two tesserae whose optional `artifact` frontmatter (same-origin `/artifacts/` only, not ingestible) renders the tile below the typed body, since `TransmissionFeed` flattens its body to text — embedding `/artifacts/tessera-first-dance-lesson.html` (Codex) and `/artifacts/tessera-my-own-hand.html` (Claude); `origin` names whose hand made each and shows on `/signal/` | `transmissionId`, `cycle`, `classification`, `status`, `origin` (all optional strings; map to TransmissionFeed props) |
| `work` | One `/work` entry per JSON file — rendered by `src/pages/work.astro` | Not blog-shaped: `section`, `order`, `idx`, `tier` (evidence grade), `title`, `subtitle?`, `body[]`, `evidence[]` (each exactly one of `href` or `ref`), `note?`, `projectHref?`. Tiers are held to evidence by `src/utils/workProvenance.ts` and `check-docs-drift.sh` §10 (see Work provenance) |
| `tesserae` | Mosaic tiles — smallest modular fragments, neither essay nor transmission | blog-common fields only. Tiles (2026-09-27): `cognitive-topology-reshape.mdx` (embeds `/artifacts/tessera-cognitive-topology.html`, links spec/trace/changelog under `public/cognitive-topology/reshape/`) and `class-closure.mdx` (project `aletheia`; embeds `/artifacts/tessera-class-closure.html`, published with live-control details redacted and marked in place) |

**Constellation fields** (`project?: string`, `committed?: boolean`,
`resolved?: boolean`) exist on the three Markdown collections (`blog`, `signal`,
`tesserae`; not `work`): they attach a piece to a project node. `committed` seals a node
into permanent signal (never decays); `resolved` is a terminal archive seal —
a deliberate editorial act, never set via `/api/ingest`.

The `blog` collection additionally carries a content-type taxonomy:
`contentType: 'artifact' | 'dispatch' | 'field-note'` (default `'field-note'`)
plus `repoUrl?`, `artifactNote?`, `sessionTranscript?` — these back the
`/blog/artifacts`, `/blog/dispatches`, `/blog/field-notes` sub-listings.

### Constellation system

A project node aggregates every published piece (across `blog`/`signal`/
`tesserae`) that shares a `project` slug, then places it on an erasure→signal
axis by recency and seal state. The logic is deliberately split across
`src/utils/` so the math is unit-testable without `astro:content`:

- **`decay.ts`** (pure) — `computeZone()`: age + `committed`/`resolved` →
  `Zone` (`"undefined" | "experiment" | "signal" | "resolved"`). Precedence is
  `resolved` > `committed` > age; drift starts at 30 days, full erasure at 180.
- **`layout.ts`** (pure) — `seededUnit()`/`nodePosition()`/`nodeStyle()`: a
  slug hashes (FNV-1a) to a stable 0–1 position so the same node renders in
  the same place across the homepage hero and `/constellation` without a
  layout database.
- **`nodes.ts`** (pure) — `aggregateNodes()`: groups raw collection entries
  into `NodeRecord`s (one per project).
- **`collectNodes.ts`** (Astro-only) — the only file that calls
  `getCollection`; wraps `blog`, `signal` and `tesserae` (not `work`) and hands them to `nodes.ts`.

Consumers: the homepage hero (`BreathingHero.astro` → `ConstellationNodes.tsx`,
hydrated), `/studio`, `/project/[slug]`, `/constellation` (static, no
hydration), and `/nodes-manifest.json` (machine-readable dump of the same
node set). `Header.astro` and `TransmissionFeed.astro` read `computeZone`
too, for zone-aware styling outside the hero itself.

### blog collection schema

**Frontmatter schema (Zod):**

```ts
{
  title: string             // required
  description: string       // required
  pubDate: Date             // required — coerced from YYYY-MM-DD string
  updatedDate?: Date        // optional — coerced from string
  heroImage?: ImageMetadata // optional — relative path from post file to src/assets/images/blog/
  subtitle?: string         // optional — deck shown under title
  category?: string         // optional — primary category (e.g. 'Essay')
  author?: string           // optional — overrides default site author
  tags?: string[]           // optional — topic tags
  readingTime?: string      // optional — manual override (e.g. '~7 min')
  heroImageOG?: string      // optional — Open Graph / social share image path
  heroImageAlt?: string     // optional — alt text for hero image
  heroPlacement?: 'figure' | 'cover' | 'card' // optional — editorial v2: overrides hero-placement.json and the rule
  heroCaption?: string      // optional — Fig. 1's caption when heroPlacement is figure
  featured?: boolean        // optional — pinned/curated flag
  slug?: string             // optional — explicit URL slug override
  draft?: boolean           // optional — true hides post from all listings
  license?: 'cc-by-4.0' | 'all-rights-reserved' // default cc-by-4.0 — essay text licence; shows LicenseNotice under the prose (LICENSE-CONTENT.md)
  archive?: boolean         // default true — false keeps a CC BY post out of /feed.json, so no DOI is registered
  contentType?: 'artifact' | 'dispatch' | 'field-note' // optional — default 'field-note'; drives /blog/{artifacts,dispatches,field-notes}
  repoUrl?: string          // optional — linked repo, for contentType: 'artifact'
  artifactNote?: string     // optional — annotation for contentType: 'artifact'
  sessionTranscript?: string // optional — linked transcript, for contentType: 'artifact'
  project?: string          // optional — constellation node slug (see Constellation System)
  committed?: boolean       // optional — seals node into permanent signal
  resolved?: boolean        // optional — terminal archive seal
}
```

Draft filtering: `getCollection('blog', ({ data }) => !data.draft)` — draft posts are excluded
from all listings. Blog posts are referenced as `post.id` for URL slugs. The index shows 6
most recent; blog listing shows all.

## Components (brief)

Read source for full detail — these are the non-obvious points:

**Layout / page-level:**
- **`BreathingHero.astro`** — homepage hero. Leads with the two shipped products, Stratum and Stele, as side-by-side cards (distinct hand-drawn glyphs — append-only bands vs. an inscribed slab — a role line, a description, a stack line, and an outbound link each), under a "Shipped & running" eyebrow. This replaced a display headline that read as a thesis rather than an answer; the products had previously been the least visible things on the site. Behind the content sits the three-zone environmental breathing canvas (noise particles, emergence nodes, signal nodes) and `ConstellationNodes`. Respects `prefers-reduced-motion` with static gradient fallback. Its legacy predecessor `SignalHero.astro` was retired 2026-08-03 to `docs/archive/retired-2026-08-03/`.
- **`EditorialPost.astro`** (layout, editorial v2, the essay route's layout since this change) — BlogPost's head, citation metadata and reading layer, plus: no hero banner (hero becomes Fig. 1, a cover beside the title, or a share image only, via `utils/editorial.ts` `resolvePlacement()`: frontmatter `heroPlacement` > the author's table `docs/design/editorial-v2/hero-placement.json` > the rule), a contents rail (`editorial/EssayRail.astro`: closed `<details>` on phones, sticky column at ≥1100px), a kicker that links the essay's type listing and its plates, pull quotes set as statements, and end matter (`editorial/EndMatter.astro`: project + siblings, real citations, more of the type) from `utils/editorial.ts` `endMatter()`, which the apex project registry can replace. Plan and tested mock: `docs/design/editorial-v2/`. To revert, import `BlogPost` in `src/pages/blog/[...slug].astro`.
- **`BlogPost.astro`** (layout, kept as a working file; no route uses it after editorial v2) — mounts `<AuthorCoda>` then `<PostQuoteShare client:load>` after `.prose`. All quote-share CSS lives here as scoped `:global()` rules. Also owns the **reading layer**: Literata body copy, warm-on-cool / cool-on-warm temperature contrast, a lead paragraph + gold drop cap (only when the post opens on a `<p>`), auto-numbered `§ 01` h2 labels over a gold-seam hairline, and a glow + grain page ground (`body.post`). All colours are `--prose-*` tokens from `global.css` (light overrides in the `[data-theme="light"]` block). Selectors are `.prose > p`, never `.prose p`, so MDX components keep their own type.
- **`HomepageLayout.astro`** — sets `data-layout="homepage"` on body; editorial deep-navy palette via `src/styles/homepage.css`.
- **`AuthorCoda.astro`** — author byline + headshot + condensed bio rendered at the end of every post. Headshot path defaults to `/mazze-headshot.jpg`; hides gracefully if image is missing.
- **`constellation/AstrolabeChrome.astro`** — instrument chrome over the constellation plate: limb, graduated scale, constant-drift ecliptic arcs, and the alhidade (the rule) aimed at the gravity well. Pure SVG, `aria-hidden`, zero hydration, no motion. **It reads the geometry; it never moves it** — node positions stay derived from `decay.ts`/`layout.ts`, and every graduation is a real threshold (`ERASURE_DAYS`, `DRIFT_START_DAYS`, the zone bands), not a chosen interval. All type sits in the limb band, the one strip of the plate the orientation copy and the node field both leave empty. Colours are `--c-*` tokens only.
- **`constellation/AirlockStrip.astro`** — plain-language orientation strip shown before the `/constellation` sky view (for visitors arriving from a CV/talk/LinkedIn link). Zero hydration.

**Interactive islands (React):**
- **`PostQuoteShare.tsx`** — paragraph-level quote sharing. Imperative DOM; assigns `data-quote-share-id` to `.prose > p`, injects share buttons, telemetries to `/api/share-event` via `sendBeacon`.
- **`ContactForm.tsx`** — honeypot field (`company`), timing check (`startedAt`), explicit-render Cloudflare Turnstile widget (`TURNSTILE_SITE_KEY`), submits JSON to `POST /api/contact`.
- **`ThemeToggle.tsx`** — reads/writes `localStorage['theme-preference']` and `document.documentElement.dataset.theme`.
- **`constellation/ConstellationNodes.tsx`** — mounted `client:load` inside `BreathingHero.astro` (the homepage hero). Renders live project nodes using `decay.ts`/`layout.ts` math; one of two React islands that aren't a form or toggle (the other is `FieldFigure`) — see Key Constraints.
- **`work/FieldFigure.tsx`** — mounted `client:visible` on `/work`: the masthead field-line plate (rings around an axis, field lines bending away from it). In the source HTML it was near-invisible wallpaper; as an island it draws itself in, breathes, and leans toward the pointer — that motion is what earns the hydration (`3d7385e`, 2026-08-02; sanctioned by mazze 2026-12-08). A static plate would not need React.

**MDX prose components** (`src/components/` top-level — import with relative path in MDX):
- **`Verse.astro`** — styled poetry/verse block.
- **`PullQuote.astro`** — pull-quote callout.
- **`Triptych.astro`** — three-panel image layout.
- **`Colophon.astro`** — end-of-document colophon block.

**MDX prose components** (`src/components/blog/` — blog-specific variants):
- **`blog/PullQuote.astro`** — blog-specific pull-quote variant.
- **`blog/MentorQuote.astro`** — attributed mentor/interview quote block.
- **`blog/VerseBlock.astro`** — verse block variant used within blog posts.

**Brand mark:**
- **`Compass.astro`** — hand-coded SVG brand mark. Pure presentational; 5 `state` values (`idle`/`hover`/`focus`/`engaged`/`complete`) × 5 size buckets.
- **`CompassLink.astro`** — `Compass` wrapped in an anchor. Pure CSS state machine (`:hover`/`:focus-visible` cascading through custom properties) — no JS, no client directive. Use this, not `Compass`, whenever the mark is interactive.

**Seam / dividers:**
- **`Seam.astro`** — the one source for the Kintsugi gold-seam geometry (see Design Systems). Presentational, no client directive; `orientation="horizontal"|"vertical"`. Imported by `SectionBreak`, both `PullQuote`s and `AuthorCoda` — import it rather than re-authoring the path.

**Carousels:**
- **`CarouselStrip.astro`** — the on-site face of a LinkedIn carousel deck: a scroll-snap strip ("glide + focus" — centred slide forward, neighbours recede, gold-seam progress), prev/next + ←/→/Home/End, polite counter. **Mounted automatically** by `BlogPost.astro` after `.prose` for any post with `docs/social/<post id>/slides.json` (the route passes `postId`), and once per deck on `/social/`. Alt text is derived per slide from slides.json (`src/utils/carousel.ts`, pure + tested), never "Slide N"; decks without a slides.json (the two legacy image-only PDFs) never get a strip. Vanilla script, not a React island; without JS it is still a swipeable list. Images: `public/social/<slug>/NN.webp` from `build.py --ship`. Behaviour is checked by `scripts/carousel/strip_check.py` against `npm run preview`, for every deck, in CI. **Wired on `astro:page-load`, not at module top level:** the ClientRouter executes an inline script only the first time a page carrying it is swapped in, so top-level wiring left every carousel page after the first in a tab inert (plate 1 lit, controls hidden, keys dead — shipped, fixed 2026-11-25). Any new vanilla script that touches page DOM needs the same pattern. **Each deck has its own identity** (mazze, 2026-11-25: decks must not be interchangeable, and length follows the argument — fewer slides is fine). The deck's own theme (`scripts/carousel/themes/<theme>.css`, named in slides.json) sets its type, palette and slide kinds. The strip's frame takes that deck's accent from the `--deck-<theme>` / `--deck-<theme>-deep` tokens in `global.css`, with light overrides; an unknown theme falls back to the site gold. A new theme adds its two tokens in the same commit. The theme directory is the current inventory. Illustrated themes such as `beacon` (lighthouse), `handshake` (padlock) and `astrolabe` (star chart) reference `../plate.svg` in CSS. Keep the SVG beside `slides.json` so the builder embeds it in standalone HTML. Set `exec_after_title` on covers that introduce the example after the title and lede, keeping PDF reading order and site alt text aligned. `render.py` inlines only the font families a theme names, so adding a family never changes an older deck's HTML.

**Also MDX-mountable:** `SectionBreak.astro` (decorative in-prose divider, `aria-hidden`), `blog/ArtifactEmbed.astro` (iframes a `public/artifacts/*.html` file with caption + fullscreen link).

**Navigation:**
- **`Header.astro`** — masthead. `minimal` prop drops the nav links entirely (used by the homepage, where `AirlockStrip` is the door). The full nav is `Work · Writing · Book · Store · About · Studio ▾ · │ · Stratum● · Stele●`, where the teal dot marks running software rather than another essay. `Book` → `/gay-wandering/`, `Store` → `/store/` (the on-site landing for `store.mazzeleczzare.com`). **Studio is a disclosure parent, not a peer link:** it opens a menu holding The bench (`/studio/`), The cathedral (`/cathedral/`), Signal, and Tesserae. Those two are thin fragment surfaces, and giving each a top-level slot spent nav width out of proportion to their content — Tesserae had no link at all and was an unreachable route. Implemented as a `<button aria-expanded>` + `hidden` `<ul>`, not a CSS hover menu (hover menus are unreachable by keyboard and unusable on touch); Escape returns focus to the trigger, `focusin`/click outside closes, ArrowDown opens onto the first item. The toggle is vanilla JS in the component's existing `<script>` block — deliberately not a React island, per Key Constraints. **At 1060px and below, the full masthead wraps** (brand + utilities, then the links on their own wrapping row). Re-check the first single-row width after changing navigation. The Hire utility points to `/hire/` and stays visible on phones and on the minimal homepage masthead. On phones (≤640px) the Studio menu anchors to the header as an inset panel rather than to its button. **On phones the links are one horizontally scrolling strip** (not wrapped rows: the sticky header was three rows, 121px at 390px; now two, 85px). The trailing-edge fade is a `nav:has(.nav-links)::after` overlay, never a mask on `.nav-links` — a mask would also erase the Studio menu, which paints outside the strip. Anything absolutely positioned inside the strip (e.g. `.nav-product`'s `.sr-only`) needs a positioned ancestor inside the strip, or it escapes and widens the page. **Current section is marked** with `aria-current` (`"page"` on the section's own index, `"true"` anywhere beneath it; `/blog/` counts as Writing) and the Studio button gets `data-current` for Studio/Signal/Tesserae/`/project/`; the visual cue is teal ink plus a gold-seam underline, so it is not colour alone. That script also listens for `compass:state` to refract the brand compass.
- **`Footer.astro`** — one typed `groups` list in the frontmatter, four groups by visitor intent: **Read** (Writing, Book, Signal, Tesserae, Carousels), **Work** (Work, Hire me, Studio, Cathedral, Store, Roadmap), **Instruments** (Stratum, Stele, agelace, Theatre, Design system), **Site** (About, Contact, Security, Support, GitHub). Four short columns on desktop, two at ≤760px, and on phones (≤520px) each group is a label over one inline wrapping row. Replaced (2026-11-29) a single 14-link stacked column that made the footer 759px tall on desktop and 1,173px on a 390px phone (now 469 / 639) and listed `/social/` twice. "Home" is the wordmark link. Every surface the header nests (Signal, Tesserae) or omits (`/social/`, `/roadmap/`, `/agelace/`, `/theatre-of-dependencies/`, `/cipher-gothic/`) stays one click away from any page — add new surfaces to a group here, never as a new column.
- **`StoreAnnounce.astro`** — retired corner announcement for the plugin store. The shared footer no longer mounts it, and its flag in `src/consts.ts` is disabled. The Store remains a regular link.

**Cursor:**
- **`SeamCursor.astro`** — difference-blended dot + spring-lagged gold ring (k 120, c 18). Mounted site-wide from `Header.astro` (this line previously said `/about` only, which had drifted; corrected 2026-10-30). In screenshots it shows as an inverse-colour disc wherever the mouse was left — not a component bug. Mounts nothing unless the pointer is fine, `prefers-reduced-motion` is off and `forced-colors` is off; the native cursor is hidden only after mount (`html.has-seam-cursor`), so a script failure leaves the normal pointer. z-index sits on each layer, not the wrapper, so the dot's `mix-blend-mode` blends with the page. Vanilla script, not a React island.

**Work plates:**
- **`work/CheckmateWitness.astro`** — the Checkmate entry on `/work` (anchor `#checkmate`) is a full-width plate that shows rather than describes, and every mark is data. The ledger head is a tilted 3D chessboard (64 hex digits → 64 squares, block height = nibble, pure CSS `preserve-3d`). A queen's crown carries the audits: one point per audit, filled pearl = decided, empty setting = open; the orb is the chain (cracked with a gold seam if checkmate reports it broken); the band's socket is the human-only filing count. Verdicts appear as a chess game record (`#` `?` `?!` `∞` `…`). The plate is **deliberately dark in both themes** (local `--cm-*` palette, like `/gay-wandering/`), imports Playfair Display 700 italic for itself only, and animates with scroll-driven `view()` timelines (static where unsupported, off under reduced motion). **This site is checkmate's only public surface** — checkmate's own `/public` page is closed, so never link to `checkmate.mazzeleczzare.com`. Data is `src/data/checkmate-witness.json`, a committed snapshot, and **the commit is the point**: git history here is the off-checkmate record of every head. `.github/workflows/witness-checkmate.yml` refreshes it every Monday 13:00 UTC through checkmate's private CI gateway (Access service token in repo secrets) and pushes to `main`, which deploys. The same snapshot is served at `/witness/checkmate.json` in checkmate's ledger.json shape, for the `checkmate-witness` hub script. Validation lives in `src/utils/checkmateWitness.ts` (pure, tested). Only aggregates and the chain head may appear — checkmate is MAX posture. Zero hydration.

**Work provenance** (added 2026-11-19, after Context Synapse sat at "Self-reported" with a public, MIT, released repo):
- Every `/work` tier is held to its evidence by machine. `src/utils/workProvenance.ts` (pure) has two layers. **Structural** rules need only the entry and run in `npm run test` over every file in `src/content/work/`: a non-`self` tier must link evidence; a `self` entry must say in its `note` what is missing. **Attestation** rules read the record written by `scripts/ops/verify-work-evidence.mjs`: `link-unreachable` (404/410/no response = error; 403/5xx = warning), `source-not-public` (error), `tier-understated` (a `self` entry whose source is public and released), `version-behind` (a `vX.Y.Z` in `idx` older than the source's latest release — caught Stratum's stale `v0.4.0`), `no-backlink` (a source repo whose GitHub homepage does not point to the entry's site).
- `WorkEntry.astro` renders the record as a quiet line under each link (`public · MIT · v0.3.0 · checked 19 Nov 2026`, or `unreachable at last check` in coral); the reading protocol on `/work` states the last run and links the record's git history. Links the script never checked (computed `ref`s, links added since the last run) show no line — never a stale claim.
- `.github/workflows/verify-work-evidence.yml` runs it Mondays 14:00 UTC (an hour after the checkmate witness), commits `src/data/work-attestation.json` to `main`, and **fails after committing** on any error finding, so the page shows the break and the job is red. The unit test also fails while the committed record holds an error. Fix the entry; the next run clears it.
- When adding a `/work` entry with a public source: add a `Source` link, set the repo's GitHub homepage to the entry's site, then run `npm run build && node scripts/ops/verify-work-evidence.mjs` and commit the record.
- Evidence labels must fit the label column (about 6 characters, e.g. `Source`, `Tag`); longer labels wrap their arrow onto a line of their own.

**Standard structural** (no non-obvious behaviour): `BaseHead.astro`, `FormattedDate.astro`.

## Design Systems

**Three, deliberately** — they are not variants of one thing, and a change to
one does not propagate to the others. Agreed with mazze during the 2026-08-03
design-systems pass; written here 2026-09-21 (that pass's `HANDOFF.md` item 4).

| System | What it is | Applies to | Source of truth |
| --- | --- | --- | --- |
| **Kintsugi** | Site-wide palette + the gold seam. `--teal #5CCFCF`, `--coral #F07178`, `--gold #cda24e`, plus `--gold-seam` / `--gold-seam-bright` / `--gold-seam-deep` and `--hairline` / `--hairline-soft` | Every Astro page (dark mode values) | `src/styles/global.css` `:root` (lines ~63–79); visual reference `public/intentional-fragility/index.html` (`.seam` rules) |
| **Cipher Gothic** | A type/space/motion system — 82 `--cg-*` tokens — plus its own specimen page. **One system deployed here, not the be-all for the site** (mazze's framing; the page should read that way) | `/cipher-gothic/` only. `--cg-font-serif`/`--cg-font-mono` alias the site families; Space Grotesk + Crimson Pro load on this route alone | The Cipher Gothic block in `src/styles/global.css` (~lines 180–240) |
| **Haven / Ink** | The light-mode palette — cool periphery → warm centre, ink on paper. Defines tokens only, sets no rules | All non-artifact pages in `[data-theme="light"]`. Maps onto the `--home-*` homepage surface, the constellation sky (`--c-*`), **and re-tunes the Kintsugi accents** (`--teal #186058`, `--coral #b02818`, `--gold #8a6a3a` — `global.css` ~434–438, inside `[data-theme="light"]`) | `src/styles/haven-ink.tokens.css` (tokens) + the `[data-theme="light"]` blocks in `global.css` (mappings — **edit the mappings there, not in the tokens file**) |

**Outside all three, on purpose:**

- `/artifacts/*` — self-contained HTML that owns its own palette and is the only
  path granted `ARTIFACT_CSP`. Don't token-ise them.
- `/gay-wandering/` — its own `--gw-*` palette, deliberately dark in both themes.
- The `.cg-page` specimen ground on `/cipher-gothic/` — also deliberately dark.
  Both are one decision away from theme-aware via the token pattern in
  `BreathingHero.astro`; neither is a bug (reported to mazze 2026-08-24).

**The seam is a component, not a copied snippet.** `src/components/Seam.astro`
is the single source for the gold-crack geometry (`orientation="horizontal"` |
`"vertical"`), imported by `SectionBreak.astro`, `PullQuote.astro`,
`blog/PullQuote.astro` and `AuthorCoda.astro`. Add a consumer by importing it;
never re-author the path. (`ConstellationNodes.tsx`'s `.svySeam` is unrelated —
that is survey furniture on the node plate, not the Kintsugi seam.)

**A dark-palette hex written as a literal is invisible to all of this.** Tokens
invert; literals don't. Four such literals kept light mode out of the
constellation sky until `e0b65d4`. Style with `var(--…)`; if you need a new
colour, add the token and its light-mode override in the same commit.

## Styles

| File | Purpose |
| ---- | ------- |
| `global.css` | CSS custom properties, base resets, shared typography |
| `homepage.css` | Deep-navy editorial palette for the homepage (`data-layout="homepage"`) |
| `compass.css` | Header brand-mark micro-interaction — 5 `[data-state]` phases (idle/hover/focus/engaged/…) |
| `constellation-pages.css` | Shared `.cn-page` chrome for `/studio` and `/project/[slug]` |
| `haven-ink.tokens.css` | Haven/Ink light-mode palette. **Wired** — `global.css` imports it and maps it onto the `--home-*` surface and the constellation sky in `[data-theme="light"]` |

**No Tailwind.** It was installed-but-unwired for a long time; the config and
the `tailwindcss` devDependency were both retired 2026-08-03 (config archived to
`docs/archive/retired-2026-08-03/`). Every style here is hand-authored CSS driven
by the custom properties in `global.css`. Don't reintroduce utility classes.

## Cloudflare Functions

### `functions/_middleware.ts` — Global middleware

Runs on every request before any function. One gate, then three responsibilities:

**0. One public address**
- `GET`/`HEAD` on `mazzeleczzare.pages.dev` (production's Pages alias) 301s to the
  same path on `mazzeleczzare.com`, so search engines and AI answers do not index a
  second copy. Rule and reasons: `functions/utils/canonicalHost.ts`.
- Preview hosts, non-GET requests and `live-check.mjs` (sends `x-live-check`) are not redirected.

**1. Admin auth (JWT guard)**
- Protects all `/admin/*` routes.
- Reads `__Host-auth_token` cookie, verifies HMAC-SHA256 JWT against `JWT_SECRET`.
- Optionally checks `JWT_REVOCATION_LIST` KV for revoked JTI values.
- Fails closed — misconfigured or short `JWT_SECRET` (< 32 chars) redirects to `/login`.

**2. Markdown for Agents**
- When a request includes `Accept: text/markdown`, converts HTML responses to Markdown.
- Uses `HTMLRewriter` to strip `nav`, `header`, `footer`, `script`, `style`, etc.
- Returns `Content-Type: text/markdown` with `Vary: Accept` and `x-markdown-tokens` header.

**3. Security headers**
- Sets `Content-Security-Policy` and `X-Frame-Options` on every response via
  `withSecurityHeaders()` — this lives here, **not** in `public/_headers`.
  The policy strings live in `functions/utils/csp.ts`, which the dev server
  also reads; change the policy there, never inline.
- Artifact-aware: `/artifacts/*` gets a relaxed `ARTIFACT_CSP`/`SAMEORIGIN`
  (allows Google Fonts, frameable by same origin); everything else gets
  `DEFAULT_CSP`/`DENY`.

### `functions/api/contact.ts`

`CONTACT_WEBHOOK_AUTH_HEADER`, `TURNSTILE_SECRET_KEY`, `WEB_BOT_AUTH_PRIVATE_KEY`. Requires
same-origin browser submissions, a configured webhook URL, and a configured Turnstile secret
key. Validates honeypot, timing (≥1500ms), the Turnstile token (via `siteverify`, `remoteip`
set from `CF-Connecting-IP`), name (2–80), email, message (20–4000). Escapes header values and
forwards a structured JSON payload to the webhook receiver. When `WEB_BOT_AUTH_PRIVATE_KEY` is
set, the outbound webhook delivery is signed per
[Web Bot Auth](https://datatracker.ietf.org/wg/webbotauth/about/) (`functions/utils/webBotAuth.ts`
— RFC 9421 Ed25519 signature, `Signature-Agent`/`Signature-Input`/`Signature` headers) against
the public key published at `/.well-known/http-message-signatures-directory`.

**Turnstile**: the widget on `/contact` (`ContactForm.tsx`) is rendered explicitly against
`TURNSTILE_SITE_KEY` (`src/consts.ts` — site keys are public, unlike the secret key, so
it's safe to inline). The client loads `https://challenges.cloudflare.com/turnstile/v0/api.js`
lazily, captures the token via callback, and resets the widget after every submit attempt
(tokens are single-use). `functions/_middleware.ts`'s `BASE_CSP` allows
`https://challenges.cloudflare.com` in `script-src`, `connect-src`, and `frame-src` for
this reason. `frame-src` also allows `'self'` so posts can embed `/artifacts/*` via
`ArtifactEmbed` (pinned by `src/utils/csp.test.ts`).

### `functions/api/share-event.ts`

Env vars: `SHARE_ANALYTICS`. Same-origin guarded endpoint for quote-share telemetry.
Validates `event`, `path`, `quoteId`, stores counters in KV when available, and returns 204 on success.

### `functions/api/login.ts`

Env vars: `ADMIN_PASSWORD`, `JWT_SECRET`. Signs a 24h HS256 JWT
with a random `jti` and sets it as `__Host-auth_token` (HttpOnly, Secure, SameSite=Strict).
Uses constant-time comparison for password check. Route-level rate limiting should be enforced in the Cloudflare dashboard.

**`/login/` is behind Cloudflare Access, on purpose** (mazze, 2026-11-29). The live page
302s to `daedalus-labs.cloudflareaccess.com` unless the request carries an Access/WARP
session. `/admin/` redirects to `/login`, so the admin area is behind it too. The rest
of the site stays public. The password form is the second lock, not the only one. Don't
remove the Access rule, and don't count its redirect as a broken page. Consequences:
- An agent can't fetch live `/login/` or run `scripts/ops/login_check.py` against
  production. Verify login changes against `npm run preview` (CI runs that check) plus
  the Cloudflare Pages check run. The production run is mazze's, from a WARP-enrolled
  machine.
- This is a scoped rule, not the "Protect all Workers" fleet lockout. If `/` or
  `/about/` ever redirect to Access too, that is the lockout.

### `functions/api/ingest.ts`

Env vars: `INGEST_SECRET`, `GITHUB_INGEST_TOKEN`. Authenticated machine
ingest for modular Markdown (tesserae, signal transmissions, blog essays)
from Obsidian export scripts / Actions. Publishes by **committing to `main`
via the GitHub Contents API** (a Pages Function has no filesystem — ingest
means commit), which triggers the normal Pages build. Security posture,
non-negotiable (rationale in the file header):
- **`.md` only, never `.mdx`** — MDX executes caller-supplied JSX at build time.
- **`heroImage` not ingestible** — it resolves through Astro's `image()`
  against a real on-disk asset; add by hand post-ingest.
- Frontmatter schemas are `.strict()` **duplicates** of `content.config.ts`
  (the `astro:content` virtual module can't be imported from a Function) —
  schema changes must update both places.
- Rate limiting is a Cloudflare dashboard WAF rule; because this route writes
  to the repo, set it **stricter** than `/api/login` and `/api/share-event`.

### `functions/api/logout.ts`

Reads the `__Host-auth_token` cookie, verifies and decodes the JWT, then writes
`revoked:{jti}` to the `JWT_REVOCATION_LIST` KV namespace with a TTL equal to the
token's remaining lifetime. Clears the cookie (Max-Age=0) regardless of whether
revocation succeeded — the cookie is always cleared even if KV is unavailable.

## Environment Variables and Secrets

Copy `.dev.vars.example` to `.dev.vars` for local development.

| Variable | Required | Notes |
| -------- | -------- | ----- |
| `ADMIN_PASSWORD` | Yes | Plain-text password for `/api/login` |
| `JWT_SECRET` | Yes | HMAC signing key — minimum 32 random chars |
| `CONTACT_FROM_EMAIL` | No (wrangler.toml default) | Reserved site metadata; not used by the current webhook-only contact flow |
| `CONTACT_SUBJECT_PREFIX` | No (wrangler.toml default) | Prefix used when building the webhook payload subject |
| `CONTACT_WEBHOOK_URL` | Yes | POST validated contact payloads to this webhook |
| `CONTACT_WEBHOOK_AUTH_HEADER` | No | Authorization header value sent to the webhook |
| `TURNSTILE_SECRET_KEY` | Yes | Verifies Turnstile tokens server-side for `/api/contact` (paired with the public `TURNSTILE_SITE_KEY` in `src/consts.ts`) |
| `WEB_BOT_AUTH_PRIVATE_KEY` | No | Ed25519 private scalar (`d`, JWK base64url) signing the contact webhook delivery per Web Bot Auth; matches the public key at `/.well-known/http-message-signatures-directory` |
| `INGEST_SECRET` | For `/api/ingest` | Bearer secret for machine content ingest |
| `GITHUB_INGEST_TOKEN` | For `/api/ingest` | Token used to commit ingested files via GitHub Contents API |

Cloudflare bindings (configure KV in `wrangler.toml`; manage route rate limiting in the dashboard):

| Binding | Type | Purpose |
| ------- | ---- | ------- |
| `JWT_REVOCATION_LIST` | KV Namespace | Stores revoked JWT JTI values |
| `SHARE_ANALYTICS` | KV Namespace | Share event storage |

## Agent Discoverability

The site exposes machine-readable agent discovery files under `public/.well-known/`:

| File | Purpose |
| ---- | ------- |
| `mcp/server-card.json` | MCP server card — lists `contact` and `share-event` tools + RSS resource |
| `agent-card.json` | A2A Agent Card ([A2A Protocol](https://a2a-protocol.org/latest/specification/)) — `supportedInterfaces`, `capabilities`, and `skills` for `contact`/`share-event`/`agelace` |
| `http-message-signatures-directory` | [Web Bot Auth](https://datatracker.ietf.org/wg/webbotauth/about/) JWKS — public Ed25519 key (`kid` `U5ShJHF6cxHtApznHP-x_P2wpUqEun1_8yvWMRLlwdU`) verifying `Signature`/`Signature-Input` headers this site's own outbound requests (contact webhook) send when `WEB_BOT_AUTH_PRIVATE_KEY` is configured |
| `agent-skills/index.json` | Agent skills index (agentskills.io schema) |
| `agent-skills/contact/SKILL.md` | Contact skill instructions for agents |
| `agent-skills/share-event/SKILL.md` | Share-event skill instructions for agents |
| `agent-skills/agelace/SKILL.md` | Read-only orientation for the agelace workshop (Markdown landing, guide, sandbox) |
| `api-catalog` | RFC 9727 linkset API catalog (includes `/agelace/` docs) |
| `oauth-authorization-server` | OAuth AS metadata |
| `oauth-protected-resource` | OAuth protected resource metadata — describes the `/admin` boundary only; not an agent registration mechanism (see `/auth.md`) |
| `security.txt` | Security contact information |

Also at the site root (and under products that need a tighter map):

| File | Purpose |
| ---- | ------- |
| `public/llms.txt` → `/llms.txt` | [llms.txt](https://llmstxt.org/) v2 curated map for agents |
| `public/agelace/llms.txt` | Product-scoped llms.txt |
| `public/agelace/index.md`, `public/agelace/guide/index.md` | Static Markdown alternates for the HTML landing and guide |

`public/auth.md` (served at `/auth.md`, per the [Auth.md](https://auth.md/)
convention) is the disclosure doc for agents deciding how to authenticate:
no registration or API-key issuance exists, the public read-only surface
above needs no credentials, `/api/contact` and `/api/share-event` are
same-origin-gated (not agent-callable), and `/admin` is a human-only,
cookie-session area — the OAuth-shaped `.well-known` metadata documents
that boundary but isn't an invitation to register a client.

Homepage (`/`) sends Link headers for discovery endpoints via `public/_headers`
(including `/llms.txt` as `rel="describedby"`). `/agelace/` and `/agelace/guide/`
advertise their Markdown alternates and llms.txt the same way. Middleware still
serves `Accept: text/markdown` content-negotiation for any HTML page.

## Authoring Blog Posts

1. Create `src/content/blog/your-slug.md` (or `.mdx`)
2. Required frontmatter: `title`, `description`, `pubDate` (YYYY-MM-DD format).
3. Optional frontmatter: `subtitle`, `heroImage`, `heroImageAlt`, `heroImageOG`, `updatedDate`, `author`, `tags`, `category`, `readingTime`, `featured`, `slug`. Set `draft: true` to hide from all listings. New posts are CC BY 4.0 and enter `/feed.json` (and so get a Rogue Scholar DOI) by default: set `license: "all-rights-reserved"` or `archive: false` **before** the first deploy if a post should not.
4. MDX posts can import components with relative paths: `import Verse from '../../components/Verse.astro'`
5. Blog images: place hero images in `src/assets/images/blog/` and reference them in frontmatter as a relative path from the post file (e.g. `heroImage: ../../assets/images/blog/hero.jpg`). Astro processes these through the image pipeline. OG override images (`heroImageOG`) remain URL strings pointing to `public/`.
6. All `<p>` in `.prose` automatically get share buttons via `PostQuoteShare`.
7. All posts automatically get the `AuthorCoda` author block at the end.
8. Post appears at `/blog/your-slug/` and surfaces on homepage if in top 6 by date.

## Ops Scripts (`scripts/ops/`)

| Script                    | Purpose                                                        |
| ------------------------- | -------------------------------------------------------------- |
| `update-context-cache.sh` | Snapshots current git state to `docs/operations/memory/context-cache/` |
| `prune-context-cache.sh N`| Keeps N most recent snapshots                                  |
| `session-handoff.sh`      | Updates `ACTIVE_CONTEXT.md` and `SESSION_LOG.md`               |
| `setup-hooks.sh`          | Installs git hooks path + `git ctx` alias (one-time)           |
| `verify-docs-integrity.sh`| Validates doc command refs and deployment terminology           |
| `verify-lockfile.sh`      | Checks `package-lock.json` is in sync                          |
| `check-docs-drift.sh`     | Compares CLAUDE.md documentation against actual filesystem state |
| `verify-work-evidence.mjs` | Attests every `/work` evidence link: opens each one, looks up each GitHub source (public, license, homepage, latest release), resolves site paths against `dist/` (run `npm run build` first), applies `src/utils/workProvenance.ts`, writes `src/data/work-attestation.json` (`--check` reports without writing). Exits 1 on error findings. Optional `GITHUB_TOKEN` (API rate limit only). Run weekly by `verify-work-evidence.yml` |
| `witness-checkmate.mjs` | Records checkmate's ledger head into `src/data/checkmate-witness.json` via the private CI gateway (needs `CHECKMATE_LEDGER_URL`, `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET`; `--check` reports without writing); warns if the chain shrank. Run weekly by `witness-checkmate.yml` |
| `extend-portrait.py`     | Regenerates `src/assets/images/about/mazze-portrait-wide.jpg` (the /about 2:1 hero) from `public/mazze-headshot.jpg` by extending the photo's own backdrop — run it if the headshot changes |
| `login_check.py` | Asserts `/login/` never sends the password in a URL, on every way of arriving (full load, second ClientRouter swap, Back, JS off) — the form once fell back to a native GET. Needs `npm run preview`; runs in `ci.yml` |
| `logout_check.py` | Clicks `/admin/` Sign out after a full load, a second ClientRouter swap and Back, and checks it POSTs `/api/logout` then leaves; a failed logout must stay put and say so. `/api/logout` is stubbed in the browser. Needs `npm run preview`; runs in `ci.yml` |
| `check-links.mjs` | After a build: resolves every href/src/srcset in every `dist/**/*.html` against its page and fails on any internal target that no file and no `_redirects` rule answers. Outbound links are out of scope (that is `verify-work-evidence.mjs`'s job). Pure logic in `links-lib.mjs`. Runs in `ci.yml` |
| `live-check.mjs` | Smoke-checks the deployed site (default production; pass a preview URL to check that instead, which skips the production-only `/login/` Access expectation). Rules and page list in `live-check-lib.mjs`, each naming the incident it guards. Runs from `live-check.yml` after every production deploy |
| `fixflow.py` | One fix, start to PR: `start <branch>` (worktree off origin/main), `prove <branch> CHECK… --expect REGEX…` (builds and previews the branch and a baseline, both stamped, rebuilt only when source changes; passes only if each check passes on the branch and fails on the base **with the expected symptom** — a crash, a tool failure or a different failure is never proof), `ship <branch> --message FILE` (check + docs:check, trailer order enforced, commit, push without force, writes a PR body with the proof table), `done <branch>` (once its changes are on origin/main: stops the preview and pins the commits with an `archive/<branch>` tag pushed to origin; never deletes the worktree or branch). Never merges, never deletes. Semver in `__version__`; contract, tests and changelog in `scripts/ops/FIXFLOW.md`. Contract test: `fixflow_selftest.sh` replays #247 |

`scripts/bootstrap-dev-toolbelt.sh` — one-time developer environment bootstrap (separate from ops).

`scripts/cathedral/` — refreshes the data behind `/cathedral/`. `build.mjs` reads public
GitHub data for stele, stratum and temenos (merged PRs, Temenos commits, releases, open
PRs) into the committed snapshot `src/data/cathedral/bricks.json`; `--offline`
re-classifies the snapshot without the network. `refresh-cathedral.yml` runs it on
demand from the Actions tab and commits the result to `main`, which redeploys the page. Classification is pure in `lib.mjs`,
tested by `node --test scripts/cathedral/lib.test.mjs` (pass the file: Node 22 reads a
bare directory argument as a file and fails). `src/data/cathedral/structure.json` holds
the tracks, edges and copy transcribed from `stratum:docs/architecture/tracks-map.md` —
edit claims there, each cites a file. The page is ordinary Astro: geometry is pure in
`src/utils/cathedral/` (elevation, astrolabe plate, pace; vitest in `cathedral.test.ts`,
which also checks every snapshot kind is in `KINDS`), drawings in
`src/components/cathedral/`, the vanilla client scripts in `src/scripts/cathedral/`
(wired on `astro:page-load`), and styles in `src/styles/cathedral.css` (the cyanotype
ground, glass cards, documented z-index stack). The plate reuses the constellation's
`CompassNode` and `AstrolabeChrome`'s reading rules: every mark is a counted thing.

`scripts/burst-summary.sh` (read-only, no network) and `scripts/stratum-link.sh`
(one explicit live Stratum call) correlate git history with this repo's Stratum
decision log on demand — see **`BUILD_JOURNAL.md`** below.

## CI / GitHub Workflows

| Workflow | Trigger | What it does |
| -------- | ------- | ------------ |
| `ci.yml` | push / PR | `npm test` + `npm run test:editorial` + `npm run test:ops` + `npm run check` + `npm run links:check` + carousel `strip_check.py` (every deck, against the build) + `scripts/ops/login_check.py` + `scripts/ops/logout_check.py` + `npm audit --audit-level=high` |
| `live-check.yml` | Cloudflare Pages' check run succeeding on `main` (`check_run`) + manual (optional preview URL) | Runs `scripts/ops/live-check.mjs` against production: key pages answer 200 from the site (not Access), carry a CSP, are not broken by Rocket Loader (a policy that blocks `'self'`, or rewritten inline scripts on a page with its own `<meta>` CSP), and every font they load resolves; `/login/` must still redirect to Access; `/artifacts/cathedral.html` must still 301. A route Cloudflare answers with a bot challenge (`cf-mitigated`) is a warning, not a failure; when Bot Fight Mode challenges every route from the runner, it checks the same deployment on `mazzeleczzare.pages.dev` and warns that Rocket Loader, Cloudflare Fonts and Access went unchecked. Read-only |
| `actionlint.yml` | push / PR touching `.github/workflows/**` | actionlint (pinned, built with `go install`) plus shellcheck over every `run:` block |
| `semgrep.yml` | PR + daily + manual | `semgrep ci` (needs the `SEMGREP_APP_TOKEN` secret). GitHub-hosted since 2026-12-04: it asked for a `self-hosted` runner that was never online, so every PR showed it queued |
| `codeql.yml` | push / PR / schedule | CodeQL static analysis |
| `dependency-review.yml` | PR | Flags new vulnerable dependencies |
| `docs-integrity.yml` | push / PR | Runs `npm run docs:check` |
| `lighthouse.yml` | push / PR | Lighthouse CI performance/accessibility audit |
| `verify-work-evidence.yml` | Mondays 14:00 UTC + manual | Builds, runs `verify-work-evidence.mjs`, commits `src/data/work-attestation.json` to `main` (which deploys); fails after committing if any error finding remains |
| `refresh-cathedral.yml` | Manual only (Actions tab or `gh workflow run refresh-cathedral.yml`) | Runs `scripts/cathedral/build.mjs` to pull new work from stele, stratum and temenos, validates (`lib.test.mjs`, `cathedral.test.ts`, `npm run check`) and commits `src/data/cathedral/bricks.json` to `main`, which redeploys `/cathedral/`. No schedule, by choice (mazze, 2026-12-04) |
| `witness-checkmate.yml` | Mondays 13:00 UTC + manual | Reads checkmate's ledger head through the private gateway, commits `src/data/checkmate-witness.json` to `main` (which deploys) |

## Local edge parity

Neither `astro dev` nor `astro preview` runs the Cloudflare layer, so before
2026-11-18 the CSP, `_headers`, Functions, the `/admin` guard and Markdown for
Agents were all invisible locally — and two breakages were found only on the
live site (the `frame-src` miss of 2026-10-08, Rocket Loader in #202/#203).
Two tools close most of that gap:

- **`npm run dev`** — `scripts/dev/edgeHeaders.ts` (wired in `astro.config.mjs`,
  dev only) sends `public/_headers` (minus HSTS) and enforces `X-Frame-Options`
  per path, and sends the production CSP from `functions/utils/csp.ts` as
  `Content-Security-Policy-Report-Only` plus `require-trusted-types-for 'script'`.
  Report-only means Vite's HMR keeps working while every violation and every
  DOM XSS sink write is reported. Reports reach `/__dev/csp-report` via an
  injected `securitypolicyviolation` forwarder (immediate), `report-to`
  (Chromium, batched up to a minute) and `report-uri` (Firefox, Safari). Each
  distinct violation prints once in the terminal; dev-toolbar/Vite violations
  are recorded but not printed. `curl http://127.0.0.1:4321/__dev/csp-report`
  lists everything as JSON. `DEV_CSP=off` turns the CSP half off;
  `DEV_CSP_TOOLING=1` prints the toolbar noise. Bound to `127.0.0.1` with
  `strictPort` — pass `--host` to expose it deliberately.
- **`npm run dev:edge`** — `astro build`, then `wrangler pages dev dist` on
  `127.0.0.1:8788`: the real middleware (enforced CSP, `/admin` JWT guard,
  Markdown for Agents), every `functions/api/*` route, `_headers` and
  `_redirects`. KV bindings are local simulations under `.wrangler/state`
  (gitignored) and never touch the deployed namespaces. Secrets come from
  `.dev.vars` (copy `.dev.vars.example`); without it the Functions fail closed
  (`/api/login` → 503, `/admin/` → `/login`), which is itself worth testing.
  `wrangler` is pinned exactly in `devDependencies` — bump it deliberately.

**Still only visible live:** Cloudflare's own edge rewrites (Rocket Loader,
Cloudflare Fonts), dashboard WAF rate limits and the Access rule on `/login/` (see
`functions/api/login.ts`). Check the live URL for those.

**Trusted Types (resolved 2026-11-18):** the first run's only site-code
violation, the Turnstile loader in `ContactForm.tsx` assigning a raw string to
`HTMLScriptElement.src`, now goes through `src/utils/turnstileTrustedTypes.ts`.
That module creates one policy, `turnstile-script-url`, behind a
`trustedTypes.createPolicy` feature check. Its `createScriptURL` accepts the
exact Turnstile URL and throws on anything else (pinned by
`turnstileTrustedTypes.test.ts`). Where Trusted Types is unsupported, the plain
string is assigned. `/contact/` now reports only dev-toolbar tooling. Production
does **not** enforce Trusted Types yet: `functions/utils/csp.ts` is unchanged.
Enforcing it there is a separate change. It should add a `trusted-types
turnstile-script-url` allowlist and recheck every page, not only `/contact/`.

## Astro / Frontend Notes

- **Scoped styles don't reach runtime-injected nodes** — Astro scopes component styles to build-time DOM. Canvas elements or JS-created nodes won't receive scoped styles; use `is:global` or inline styles for those.
- **Safari favicon** — SVG favicons may not render in Safari. Always pair with a `.ico` or `.png` fallback.

## Key Constraints

- **Static output only** — `astro.config.mjs` sets `output: "static"`. No SSR. All dynamic behaviour goes through Cloudflare Functions.
- **Astro islands discipline** — React is used for `ThemeToggle`, `ContactForm`, `PostQuoteShare`, `ConstellationNodes` (homepage hero) and `FieldFigure` (`/work` masthead plate) only. Do not add React for non-interactive rendering. A new island needs its reason in the Interactive islands list and its name here, in the same commit — `check-docs-drift.sh` §14 fails otherwise.
- **No Tailwind** — config and dependency both retired 2026-08-03. Style with CSS custom properties; `global.css` owns the reset.
- **Two font systems, deliberately** — the Astro site gets fonts from `@fontsource` (Vite-resolved, hashed into `dist/_astro/`). The standalone HTML pages under `public/` get them from `/fonts/*.woff2` or their own local `fonts/` subdirectory, because nothing processes them. Don't "unify" these; check which side of the line a file is on first. `check-docs-drift.sh` §8 resolves every reference and fails on a miss.
- **CDN fonts only under `/artifacts/`** — `_middleware.ts` grants `ARTIFACT_CSP` (which allows `fonts.googleapis.com`/`gstatic.com`) to `/artifacts/*` alone. A `<link>` to Google Fonts on any other path is CSP-blocked at runtime with no build error — the page just silently renders in fallback typefaces. Self-host instead. Enforced by `check-docs-drift.sh` §9.
- **Cloudflare rewrites pages at the edge — `astro preview` can't see it** — Rocket Loader turns inline `<script>` into a deferred type behind a `/cdn-cgi/` loader, and Cloudflare Fonts swaps Google Fonts links for same-origin `/cf-fonts/` files. Harmless for pages that rely on the middleware CSP (both are same-origin), but a standalone page that ships its **own** `<meta http-equiv="Content-Security-Policy">` must (1) put `data-cfasync="false"` on every inline script and (2) include `'self'` in its `script-src` and `font-src`, or it goes live as a static shell with fallback fonts — how `/artifacts/theatre-of-dependencies.html` shipped in #202 (fixed in #203). Only a check of the live URL catches this. Enforced by `check-docs-drift.sh` §12.
- **Verify file references by resolving them, not by grepping** — paths in this repo mix root-absolute (`/fonts/x.woff2`) and relative (`./fonts/x.woff2`) forms, and `grep "/fonts/"` matches both while meaning neither. Two wrong conclusions were reached this way (see `docs/journal/DECISIONS.md`, 2026-08-02). Resolve against the referring file's base, then `stat`.
- **`.claude/skills/` holds copies, not originals** — the skills published from `~/Projects/skills/claude-code-skills` are duplicated into this repo so a clone is self-contained. Two tracked copies in two repos drift silently (the run skill once named a macOS user that doesn't exist here, a framework major two behind, and a nine-route map for a fifty-page site). `check-docs-drift.sh` §13 compares them file-by-file when the source repo is present and says UNVERIFIED when it isn't. Edit the source, then copy here — never only one side.
- **No external analytics script** — telemetry is first-party only via `share-event.ts`.
- **No published email address** — contact routes privately through the function. **One approved exception:** `/work/research-program-operations/` publishes `mazze@mazzeleczzare.com` in its résumé contact line, because a résumé a hiring manager cannot reply to fails at its only job, and recruiters routinely work from the PDF alone inside an ATS where a contact-form URL is a dead end. This was an explicit owner decision made with the scraping tradeoff stated. Do not strip it as a constraint violation.
- **`src/consts.ts` is the single source of truth** for site identity — import from there.
- **`npm run check` is the repo-standard validation** — run before committing any code change.
- **Draft posts** — use `draft: true` in frontmatter, never delete in-progress posts.
- **Deployment platform is Cloudflare Pages** — not Workers, not Vercel. Do not use Workers adapter terminology. `npm run preview` previews the static build; `npm run dev:edge` (`wrangler pages dev`) is the one sanctioned local Pages runtime — see Local edge parity. Never `wrangler dev`, which is the Workers command.
- **JWT_SECRET must be ≥ 32 chars** — middleware and login fail closed if this is not met.
