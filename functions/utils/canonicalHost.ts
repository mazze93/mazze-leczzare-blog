import { SITE_URL } from "../../src/consts";

/**
 * One public address for the site.
 *
 * Cloudflare Pages also serves the production deployment at
 * mazzeleczzare.pages.dev. Canonical tags alone did not stop that copy from
 * being indexed: on 2026-12-24 a web search for this site's essays returned
 * three pages.dev results, with outdated text, and none from the real domain.
 * So page reads on the alias are sent to the same path on the canonical origin.
 *
 * Left alone on purpose:
 *   · preview hosts (<hash>.mazzeleczzare.pages.dev): only an exact match moves;
 *   · anything but GET/HEAD: a redirect would drop a form body;
 *   · scripts/ops/live-check.mjs, which falls back to the alias when Cloudflare
 *     challenges the CI runner, and says so with ALIAS_BYPASS_HEADER. The header
 *     grants nothing: it only shows the page the alias has always served.
 */
export const CANONICAL_ORIGIN = SITE_URL;
export const ALIAS_HOST = "mazzeleczzare.pages.dev";
export const ALIAS_BYPASS_HEADER = "x-live-check";

/** Where a request to the alias should go instead, or null to serve it here. */
export function canonicalRedirect(request: Request): string | null {
  const url = new URL(request.url);
  if (url.hostname !== ALIAS_HOST) return null;
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  if (request.headers.has(ALIAS_BYPASS_HEADER)) return null;
  // Built by concatenation, not new URL(path, base): a path such as
  // "//evil.example/" would otherwise resolve to another host.
  return `${CANONICAL_ORIGIN}${url.pathname}${url.search}`;
}
