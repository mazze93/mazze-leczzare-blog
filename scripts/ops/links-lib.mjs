// scripts/ops/links-lib.mjs — pure logic for the internal link check.
//
// No I/O: check-links.mjs walks dist/ and hands pages here, and
// links-lib.test.mjs pins the behaviour. A link is "internal" when it resolves
// to this site's origin; everything else (other hosts, mailto:, data:) is out
// of scope, because an outbound link's health is the weekly evidence job's
// business (verify-work-evidence.mjs), not a build gate's.
//
// The rule is CLAUDE.md's own: verify a reference by resolving it against the
// referring page, then checking the file exists, never by grepping for it.

export const ORIGIN = "https://mazzeleczzare.com";

/** Paths served by something other than a file in dist/: Functions and Cloudflare's own. */
const NOT_FILES = [/^\/api\//, /^\/cdn-cgi\//, /^\/__dev\//];

/** Schemes and shapes that are never a file on this site. */
const SKIP = /^(#|mailto:|tel:|javascript:|data:|blob:|about:|\{)/i;

/**
 * The page with every <script>…</script> element and <!-- … --> comment cut
 * out, by scanning rather than by regex replace. This never sanitises
 * anything for display (nothing here is rendered); it only keeps URLs inside
 * script bodies and comments out of the link list. A scanner also handles
 * forms a regex misses, such as `</script >` and an unclosed comment, which
 * runs to the end of the page as it does in a browser.
 * @param {string} html
 */
export function withoutBlocks(html) {
  // Case-insensitive search by regex, not on html.toLowerCase(): lowercasing
  // can change a string's length (e.g. "İ"), which would shift every index.
  const find = (re, from) => {
    re.lastIndex = from;
    const m = re.exec(html);
    return m ? m.index : -1;
  };
  const OPEN = /<script/gi;
  const CLOSE = /<\/script/gi;
  let out = "";
  let i = 0;
  while (i < html.length) {
    const script = find(OPEN, i);
    const comment = html.indexOf("<!--", i);
    const next = [script, comment].filter((n) => n >= 0).sort((a, b) => a - b)[0];
    if (next === undefined) return out + html.slice(i);
    out += html.slice(i, next);
    if (next === comment) {
      const end = html.indexOf("-->", next + 4);
      i = end < 0 ? html.length : end + 3;
      continue;
    }
    // "<scripts>" or "<script-x>" is not a script element; keep it and move on.
    if (!/[\s>/]/.test(html[next + 7] ?? "")) {
      out += html.slice(next, next + 7);
      i = next + 7;
      continue;
    }
    const close = find(CLOSE, next + 7);
    if (close < 0) return out;
    const gt = html.indexOf(">", close);
    i = gt < 0 ? html.length : gt + 1;
  }
  return out;
}

/**
 * Every href, src and srcset URL in a page, in document order.
 * Script bodies and comments are dropped first: a URL inside JSON-LD or a
 * commented-out tag is not a link anyone can follow.
 * @param {string} html
 * @returns {string[]}
 */
export function extractRefs(html) {
  const body = withoutBlocks(html);
  const refs = [];
  for (const m of body.matchAll(/\s(href|src|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const value = (m[2] ?? m[3] ?? "").trim();
    if (!value) continue;
    if (m[1].toLowerCase() === "srcset") {
      for (const part of value.split(",")) {
        const url = part.trim().split(/\s+/)[0];
        if (url) refs.push(url);
      }
    } else {
      refs.push(value);
    }
  }
  return refs;
}

/**
 * The site path a reference points at, or null when it is not a file on this site.
 * @param {string} ref        as written in the page
 * @param {string} pagePath   the referring page's URL path, e.g. "/blog/post/"
 * @returns {string|null}     decoded pathname, no query or fragment
 */
export function resolveRef(ref, pagePath) {
  if (SKIP.test(ref)) return null;
  let url;
  try {
    url = new URL(ref, ORIGIN + pagePath);
  } catch {
    return null; // not a URL at all; the HTML validator's problem, not a missing file
  }
  if (url.origin !== ORIGIN) return null;
  const path = decodeURIComponent(url.pathname);
  return NOT_FILES.some((re) => re.test(path)) ? null : path;
}

/**
 * Files in dist/ that would serve a path, in the order Cloudflare Pages tries them.
 * "/work" is served from "/work/index.html" (Pages adds the slash), and
 * "/essay" from "/essay.html" (Pages drops the extension).
 * @param {string} path
 * @returns {string[]} dist-relative paths, no leading slash
 */
export function candidates(path) {
  const p = path.replace(/^\/+/, "");
  if (p === "" || p.endsWith("/")) return [`${p}index.html`];
  // An extension starts with a letter: the ".2" in "publication-surface-v1.2.2" is not one.
  if (/\.[a-z][a-z0-9]*$/i.test(p.split("/").pop())) return [p];
  return [p, `${p}.html`, `${p}/index.html`];
}

/**
 * Source paths in a Cloudflare _redirects file. A link to one of these is not
 * broken: Pages answers it with the redirect before looking for a file.
 * @param {string} text
 * @returns {Set<string>}
 */
export function parseRedirects(text) {
  const sources = new Set();
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    sources.add(trimmed.split(/\s+/)[0]);
  }
  return sources;
}

/** The URL path a built page is served at: "blog/x/index.html" → "/blog/x/". */
export function pagePathOf(distRelative) {
  const p = `/${distRelative.replace(/\\/g, "/")}`;
  return p.endsWith("/index.html") ? p.slice(0, -"index.html".length) : p;
}

/**
 * Every internal reference that no file and no redirect answers.
 * @param {Array<{file: string, html: string}>} pages  dist-relative file + its HTML
 * @param {(distRelative: string) => boolean} exists
 * @param {Set<string>} redirects
 * @returns {Array<{page: string, ref: string, path: string}>} one entry per page and target
 */
export function findBroken(pages, exists, redirects) {
  const broken = [];
  for (const { file, html } of pages) {
    const pagePath = pagePathOf(file);
    const seen = new Set();
    for (const ref of extractRefs(html)) {
      const path = resolveRef(ref, pagePath);
      if (path === null || seen.has(path)) continue;
      seen.add(path);
      if (redirects.has(path)) continue;
      if (candidates(path).some(exists)) continue;
      broken.push({ page: pagePath, ref, path });
    }
  }
  return broken;
}
