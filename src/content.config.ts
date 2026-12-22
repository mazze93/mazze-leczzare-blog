import { glob } from "astro/loaders";
import { defineCollection } from "astro:content";
import { z } from "zod";
import { EVIDENCE_REF_IDS, TIERS, WORK_SECTION_IDS } from "./data/work";

/**
 * Blog content collection schema.
 */
const blog = defineCollection({
  loader: glob({ base: "./src/content/blog", pattern: "**/*.{md,mdx}" }),
  schema: ({ image }) => z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    heroImage: image().optional(),
    subtitle: z.string().optional(),
    category: z.string().optional(),
    author: z.string().optional(),
    tags: z.array(z.string()).optional(),
    readingTime: z.string().optional(),
    heroImageOG: z.string().optional(),
    heroImageAlt: z.string().optional(),
    // false: show the hero at full brightness. The default dims every hero to
    // 0.55 for legibility of what follows; a title card that carries its own
    // text and colour should opt out.
    heroDim: z.boolean().default(true),
    // ── editorial v2 (EditorialPost.astro) ──
    // What the essay layout does with heroImage. Unset: the author's table in
    // docs/design/editorial-v2/hero-placement.json, then the rule in
    // src/utils/editorial.ts. figure = numbered Fig. 1 at full brightness;
    // cover = a plate beside the title; card = share image only.
    heroPlacement: z.enum(['figure', 'cover', 'card']).optional(),
    heroCaption: z.string().optional(),   // Fig. 1's caption, after its number
    featured: z.boolean().optional(),
    slug: z.string().optional(),
    draft: z.boolean().optional(),
    // ── licensing and scholarly archiving ──
    // Essay text is CC BY 4.0 by default. "all-rights-reserved" opts one post
    // out: no licence notice, and it never enters the scholarly feed.
    license: z.enum(["cc-by-4.0", "all-rights-reserved"]).default("cc-by-4.0"),
    // false keeps a CC BY post out of /feed.json, so Rogue Scholar never
    // registers a DOI for it. A DOI cannot be withdrawn, so leaving a post out
    // is the reversible choice; turning this back on is not.
    archive: z.boolean().default(true),
    // ── content type classification ──
    contentType: z.enum(['artifact', 'dispatch', 'field-note']).default('field-note'),
    repoUrl: z.string().url().optional(),
    artifactNote: z.string().optional(),
    sessionTranscript: z.string().optional(),
    // ── constellation fields ──
    project: z.string().optional(),    // slug — joins/creates a node (singular for v1)
    committed: z.boolean().optional(),  // true → node pinned to signal, immune to decay
    resolved: z.boolean().optional(),   // terminal archive seal — deliberate editorial act, not ingestible
  }),
});

/**
 * Signal content collection schema.
 *
 * Transmissions, verse, and fragments from the field ledger.
 * Distinct from blog: no heroImage required; adds transmission-
 * specific metadata (cycle, classification, status, origin).
 *
 * All fields beyond title/description/pubDate are optional
 * so sparse entries remain valid.
 */
const signal = defineCollection({
  loader: glob({ base: "./src/content/signal", pattern: "**/*.{md,mdx}" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    // Transmission metadata — maps directly to TransmissionFeed props
    transmissionId: z.string().optional(),   // e.g. "TRANSMISSION-0517-COPPER"
    cycle: z.string().optional(),             // e.g. "7.441.88"
    classification: z.string().optional(),    // e.g. "SIGNAL · ARCHITECTURE · UNRESOLVED"
    status: z.string().optional(),            // e.g. "UNRESOLVED" | "CLOSED" | "ONGOING"
    origin: z.string().optional(),            // e.g. "FIELD LEDGER: MAZZE / WEIGHT DELTA 7.441"
    // A self-contained tile shown below the transmission, outside the typed
    // body (TransmissionFeed flattens its body to text, so an iframe placed
    // there is destroyed). Same-origin /artifacts/ pages only. Not ingestible.
    artifact: z.object({
      src: z.string().regex(/^\/artifacts\/[a-z0-9-]+\.html$/),
      title: z.string(),
      height: z.number().int().min(320).max(2000).optional(),
      caption: z.string().optional(),
    }).optional(),
    // Standard content fields
    tags: z.array(z.string()).optional(),
    featured: z.boolean().optional(),
    draft: z.boolean().optional(),
    slug: z.string().optional(),
    // ── constellation fields ──
    project: z.string().optional(),
    committed: z.boolean().optional(),
    resolved: z.boolean().optional(),   // terminal archive seal — deliberate editorial act, not ingestible
  }),
});

/**
 * Tesserae content collection schema.
 *
 * Small modular fragments — mosaic tiles rather than essays (blog) or
 * transmissions (signal). Deliberately minimal: no heroImage, no
 * transmission metadata. Shares only the constellation linkage
 * (project/committed) common to the other two collections.
 */
const tesserae = defineCollection({
  loader: glob({ base: "./src/content/tesserae", pattern: "**/*.{md,mdx}" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).optional(),
    featured: z.boolean().optional(),
    draft: z.boolean().optional(),
    slug: z.string().optional(),
    // ── constellation fields ──
    project: z.string().optional(),
    committed: z.boolean().optional(),
    resolved: z.boolean().optional(),   // terminal archive seal — deliberate editorial act, not ingestible
  }),
});

/**
 * Work collection — one JSON file per piece on /work.
 *
 * The model (tiers, sections, evidence refs) lives in src/data/work.ts; this
 * schema enforces it at build time so a bad entry fails the build instead of
 * rendering wrong.
 */
const work = defineCollection({
  loader: glob({ base: "./src/content/work", pattern: "*.json" }),
  schema: z.object({
    section: z.enum(WORK_SECTION_IDS),
    order: z.number().int().nonnegative(),
    idx: z.string().min(1),
    tier: z.enum(TIERS),
    title: z.string().min(1),
    subtitle: z.string().optional(),
    body: z.array(z.string().min(1)).min(1),
    evidence: z.array(
      z.object({
        label: z.string().min(1),
        title: z.string().min(1),
        href: z.string().min(1).optional(),
        ref: z.enum(EVIDENCE_REF_IDS).optional(),
        external: z.boolean().optional(),
      }).refine((ev) => (ev.href === undefined) !== (ev.ref === undefined), {
        message: "evidence needs exactly one of href or ref",
      }),
    ).optional(),
    note: z.string().optional(),
    projectHref: z.string().optional(),
    flagship: z.boolean().optional(),
    figure: z.literal("checkmate").optional(),
  }).strict(),
});

export const collections = { blog, signal, tesserae, work };
