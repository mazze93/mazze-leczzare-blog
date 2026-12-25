// scripts/ops/live-check-lib.mjs — what "the live site is healthy" means, as data and pure checks.
//
// live-check.mjs does the fetching; live-check-lib.test.mjs pins these rules.
// Every rule here is a break that once reached production unseen (CLAUDE.md,
// "Still only visible live"), so each one names the incident it guards:
//
//   · a page answered by Cloudflare Access instead of the site — the fleet
//     lockout CLAUDE.md warns about (only /login/ is meant to be behind Access);
//   · a missing Content-Security-Policy — the middleware did not run;
//   · Rocket Loader breaking a page's scripts — #202/#203 shipped a static shell.
//     Rocket Loader itself is on for the zone and harmless under the middleware
//     CSP (its loader is same-origin, and the hashes still match what it runs);
//     it breaks a page only when a policy blocks 'self' or a page with its own
//     <meta> CSP lets inline scripts be rewritten (CLAUDE.md, "Cloudflare
//     rewrites pages at the edge");
//   · a font that 404s — the page renders silently in fallback type.

export const SITE = "https://mazzeleczzare.com";
/** The same production deployment on Pages' own hostname: outside the zone's bot rules. */
export const PAGES_ALIAS = "https://mazzeleczzare.pages.dev";
/** Asks the alias to answer instead of redirecting here (functions/utils/canonicalHost.ts). */
export const ALIAS_BYPASS_HEADER = "x-live-check";

/**
 * Pages to check, and what each must do. `expect: "page"` must end in a 200
 * from this site; `expect: "access"` must be sent to Cloudflare Access (the
 * intended lock on /login/: if it ever serves a page, the lock is gone);
 * `expect: "redirect"` must 3xx to `to`.
 */
export const PAGES = [
  { path: "/", expect: "page" },
  { path: "/about/", expect: "page" },
  { path: "/work/", expect: "page" },
  { path: "/writing/", expect: "page" },
  { path: "/blog/", expect: "page" },
  { path: "/contact/", expect: "page" },
  { path: "/cathedral/", expect: "page" },
  { path: "/constellation/", expect: "page" },
  { path: "/cognitive-topology/", expect: "page" },
  { path: "/agelace/", expect: "page" },
  { path: "/artifacts/theatre-of-dependencies.html", expect: "page" },
  { path: "/login/", expect: "access" },
  { path: "/artifacts/cathedral.html", expect: "redirect", to: "/cathedral/" },
];

const ACCESS_HOST = /\.cloudflareaccess\.com$/i;

/** Whether a redirect target leaves for Cloudflare Access. */
export function isAccess(location) {
  try {
    return ACCESS_HOST.test(new URL(location, SITE).hostname);
  } catch {
    return false;
  }
}

/**
 * Same-origin font URLs a page depends on: url(...) in its inline styles and in
 * any CSS text passed with it. Absolute, deduplicated, in order.
 * @param {string} text  HTML or CSS
 * @param {string} base    URL the text was served from (relative urls resolve against it)
 * @param {string} origin  the site being checked (production, or a preview)
 */
export function fontUrls(text, base, origin = new URL(SITE).origin) {
  const out = new Set();
  for (const m of text.matchAll(/url\(\s*["']?([^"')]+\.(?:woff2?|ttf|otf))(?:[?#][^"')]*)?["']?\s*\)/gi)) {
    const url = new URL(m[1], base);
    if (url.origin === origin) out.add(url.href);
  }
  return [...out];
}

/** Same-origin stylesheet URLs linked from a page. */
export function stylesheetUrls(html, base, origin = new URL(SITE).origin) {
  const out = new Set();
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    if (!/\brel\s*=\s*["']?stylesheet/i.test(tag)) continue;
    const href = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!href) continue;
    const url = new URL(href, base);
    if (url.origin === origin) out.add(url.href);
  }
  return [...out];
}

/**
 * Problems with one page's final response, as plain sentences. Empty means healthy.
 * @param {{path: string}} page
 * @param {{status: number, headers: Headers|Map<string,string>, html: string}} res
 */
export function pageProblems(page, res) {
  const problems = [];
  const header = (name) => res.headers.get(name);
  if (res.status !== 200) {
    problems.push(`${page.path} answered ${res.status}, not 200`);
    return problems;
  }
  const csp = header("content-security-policy");
  if (!csp || !/script-src/.test(csp)) problems.push(`${page.path} has no Content-Security-Policy (did the middleware run?)`);
  if (/rocket-loader/i.test(res.html)) problems.push(...rocketLoaderProblems(page, csp, res.html));
  return problems;
}

/**
 * The sources a policy allows scripts from: script-src, else default-src, else
 * null (no restriction).
 * @param {string|null} policy
 * @returns {string[]|null}
 */
export function scriptSources(policy) {
  if (!policy) return null;
  const directive = (name) => policy.match(new RegExp(`(?:^|;)\\s*${name}\\s+([^;]*)`, "i"))?.[1];
  const value = directive("script-src") ?? directive("default-src");
  return value == null ? null : value.trim().split(/\s+/);
}

/** Policies a page sets for itself with <meta http-equiv="Content-Security-Policy">. */
export function metaPolicies(html) {
  const out = [];
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (!/http-equiv\s*=\s*["']?content-security-policy/i.test(tag)) continue;
    const content = tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (content) out.push(content[1] ?? content[2]);
  }
  return out;
}

/**
 * Ways Rocket Loader breaks a page it has rewritten. Empty means it is harmless
 * there. Rewritten scripts carry a type like "a7f97b65…-text/javascript".
 * @param {{path: string}} page
 * @param {string|null} headerPolicy  the Content-Security-Policy header
 * @param {string} html
 */
export function rocketLoaderProblems(page, headerPolicy, html) {
  const problems = [];
  const blocksSelf = (policy) => {
    const sources = scriptSources(policy);
    return sources !== null && !sources.includes("'self'");
  };
  const metas = metaPolicies(html);
  if ([headerPolicy, ...metas].some(blocksSelf)) {
    problems.push(`${page.path} is rewritten by Rocket Loader, but its CSP blocks 'self', so the loader and every rewritten script are blocked`);
  }
  // Inline scripts only: Cloudflare's own injected <script src> tags (the Web
  // Analytics beacon) get rewritten too, and are not the page's to mark.
  const rewrittenInline = (html.match(/<script\b[^>]*>/gi) ?? []).some(
    (tag) => /\btype\s*=\s*["']?[0-9a-f]{8,}-/i.test(tag) && !/\bsrc\s*=/i.test(tag),
  );
  if (metas.length && rewrittenInline) {
    problems.push(`${page.path} sets its own CSP and Rocket Loader rewrote its inline scripts (add data-cfasync="false" to each)`);
  }
  return problems;
}

/**
 * Whether Cloudflare answered with a bot challenge instead of the site. Bot
 * Fight Mode challenges some requests from CI runners' data-centre addresses;
 * that says nothing about the site, so the check reports it as not checked.
 * @param {Headers|Map<string,string>} headers
 */
export function isChallenge(headers) {
  return /challenge/i.test(headers.get("cf-mitigated") ?? "");
}

/**
 * Problems with where a non-page entry sent us.
 * @param {{path: string, expect: string, to?: string}} page
 * @param {{status: number, location: string|null}} first  the first response, redirects not followed
 */
export function routeProblems(page, first) {
  const redirected = first.status >= 300 && first.status < 400 && first.location;
  if (page.expect === "access") {
    return redirected && isAccess(first.location) ? [] : [`${page.path} is no longer behind Cloudflare Access (answered ${first.status})`];
  }
  if (page.expect === "redirect") {
    const target = redirected ? new URL(first.location, SITE + page.path).pathname : null;
    return target === page.to ? [] : [`${page.path} should redirect to ${page.to}, answered ${first.status}${target ? ` → ${target}` : ""}`];
  }
  if (redirected && isAccess(first.location)) return [`${page.path} is behind Cloudflare Access: the fleet lockout, not the intended /login/ rule`];
  return [];
}
