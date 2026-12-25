// @ts-check
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import react from "@astrojs/react";
import { fileURLToPath } from "node:url";
import { devCspReporter, edgeHeaders } from "./scripts/dev/edgeHeaders.ts";

// https://astro.build/config
export default defineConfig({
  site: "https://mazzeleczzare.com",

  // Loopback only, fixed port. A security researcher's dev server should not be
  // reachable from the LAN, and a silently bumped port breaks .claude/launch.json
  // and the Reporting-Endpoints origin. Pass --host to expose it on purpose.
  server: { host: "127.0.0.1", port: 4321 },

  vite: {
    server: { strictPort: true },
    // Dev only (apply: "serve"): sends public/_headers and the production CSP
    // (as report-only, plus Trusted Types) on `astro dev`. Production headers
    // still come from functions/_middleware.ts and public/_headers alone.
    plugins: [edgeHeaders({ headersFile: fileURLToPath(new URL("./public/_headers", import.meta.url)) })],
  },

  // Code blocks used to be a single dark Shiki theme (Astro's github-dark
  // default), so every <pre class="astro-code"> stayed a black slab in light
  // mode — six of them on the fortress essay alone, the largest light-mode
  // leak on the site. Dual themes emit BOTH palettes as --shiki-light-* /
  // --shiki-dark-* custom properties on each token span; defaultColor:false
  // means Shiki writes no colour of its own, so the CSS in global.css
  // ("Shiki dual-theme code blocks") is load-bearing — without it code blocks
  // render unstyled. Change one, check the other.
  markdown: {
    shikiConfig: {
      themes: { light: "github-light", dark: "github-dark" },
      defaultColor: false,
      wrap: false,
    },
  },
  trailingSlash: "always",
  output: "static",
  integrations: [
    mdx(),
    sitemap({
      // Astro only knows its own routes, so the sitemap needs help at both ends.
      //
      // filter: /admin/ and /login/ were being submitted to search engines while
      // public/robots.txt explicitly Disallows them — the sitemap was arguing
      // with the robots file. Auth-gated pages should be in neither.
      // Matches the whole subtree: anchored to the end, it let /admin/editorial/ in.
      filter: (page) => !/\/(admin|login)(\/|$)/.test(page),

      // Pages 308s /x.html to /x, so listing the .html form handed crawlers a
      // redirect for every artifact. customPages keeps the file names (docs
      // drift §11 matches them against public/); the sitemap gets the live URL.
      serialize: (item) => ({ ...item, url: item.url.replace(/\.html$/, "") }),

      // customPages: the standalone HTML under public/ is real, linked, published
      // work — /writing/ links straight to the Breakthrough artifact — but it
      // never passes through Astro's router, so the sitemap had no idea it
      // existed. Artifacts are listed too; they are indexable pages, not assets.
      //
      // Adding a page under public/? Add it here in the same commit, or it stays
      // invisible to search. check-docs-drift.sh §1 lists these same paths.
      customPages: [
        "https://mazzeleczzare.com/intentional-fragility/",
        "https://mazzeleczzare.com/agelace/",
        "https://mazzeleczzare.com/agelace/guide/",
        "https://mazzeleczzare.com/writing/what-i-can-stand-by/",
        "https://mazzeleczzare.com/essays/the-breakthrough-artifact.html",
        "https://mazzeleczzare.com/artifacts/tessera-claude-anchor.html",
        "https://mazzeleczzare.com/artifacts/tree-of-knowledge.html",
        "https://mazzeleczzare.com/artifacts/publication-surface-v1.2.2.html",
        // Added 2026-09-03: on disk since 2026-08-05, added to /writing/ by hand
        // that same session, but never added here — this file's own comment says
        // to add a page "in the same commit," and that step was missed. Found by
        // diffing this list against `find public -name '*.html'`, not by memory.
        "https://mazzeleczzare.com/blog/architecture-of-forgetting/",
        "https://mazzeleczzare.com/blog/what-we-dont-know-yet/",
        // Added 2026-09-23: standalone spine page for the Cognitive Topology
        // white paper (own fonts/, OG image, 34-page PDF) — found untracked on
        // disk, verified complete, tracked and registered in the same commit
        // per this file's own rule above.
        "https://mazzeleczzare.com/cognitive-topology/",
        // Added 2026-09-27: the-break-is-the-record.html shipped 2026-09-23
        // without an entry here (check-docs-drift.sh flagged it); registered
        // alongside the cognitive-topology reshape tessera, added the same day.
        "https://mazzeleczzare.com/artifacts/the-break-is-the-record.html",
        "https://mazzeleczzare.com/artifacts/tessera-cognitive-topology.html",
        "https://mazzeleczzare.com/artifacts/tessera-class-closure.html",
        // Added 2026-10-08: render-loop stepper for the field note "A Picture
        // of What It Expected" (draft). Registered in the same commit per the
        // rule above; note that public/ deploys regardless of the post's draft
        // flag, so this page is live once merged even while the post is hidden.
        "https://mazzeleczzare.com/artifacts/a-picture-of-what-it-expected.html",
        // Added 2026-10-18: the Theatre of Dependencies landing page and its
        // stage shipped in #202 without entries here — the same miss as above,
        // and for the same reason: Docs Integrity never ran on that PR, because
        // its path filter didn't include public/ or this file. Fixed together.
        "https://mazzeleczzare.com/theatre-of-dependencies/",
        "https://mazzeleczzare.com/artifacts/theatre-of-dependencies.html",
        "https://mazzeleczzare.com/artifacts/tessera-first-dance-lesson.html",
        "https://mazzeleczzare.com/artifacts/tessera-my-own-hand.html",
      ],
    }),
    react(),
    // Dev only: forwards CSP / Trusted Types violation events to the dev report
    // endpoint above. Injects nothing into `astro build`.
    devCspReporter(),
  ],
});
