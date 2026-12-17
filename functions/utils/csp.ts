// Single source for the site's Content-Security-Policy.
//
// Imported by functions/_middleware.ts (production) and by
// scripts/dev/edgeHeaders.ts (astro dev, report-only). Before this file the
// policy lived only in the middleware, so `astro dev` and `astro preview`
// served no CSP at all and two real breakages were found only on the live site
// (the 2026-10-08 frame-src miss below; Rocket Loader in #202/#203). Change the
// policy here and both sides move together. Pinned by src/utils/csp.test.ts.
//
// ── The script lock (2026-12-03) ─────────────────────────────────────────────
// From 2026-04-09 (e8cea1b) script-src carried 'unsafe-inline' so the theme
// script could run before first paint. That let any injected inline script or
// on*= attribute run. DEFAULT_CSP now allows inline script only by SHA-256
// (SCRIPT_HASHES, generated from the build and committed; see
// scripts/ops/csp-hashes.mjs), plus a per-response nonce. Our own markup never
// carries the nonce: it is there because Cloudflare reads it from the response
// header and stamps it onto the inline scripts the edge injects (JavaScript
// Detections' __CF$cv$params block). Hashes, not nonces, cover our scripts
// because Rocket Loader re-creates inline scripts after load and the
// ClientRouter runs scripts from pages fetched later, neither of which keeps a
// per-response nonce valid.
//
// Rollout is two steps, switched by SCRIPT_LOCK_ENFORCED:
//   false — production keeps enforcing LEGACY_DEFAULT_CSP and sends the locked
//           policy as Content-Security-Policy-Report-Only, so the live site
//           (Rocket Loader, JS Detections, ClientRouter) shows what the lock
//           would block without blocking it.
//   true  — the locked policy is enforced and the report-only header goes.
// Rocket Loader and JS Detections exist only at Cloudflare's edge, so no local
// run can prove the lock; the report-only step is that proof.
//
// Switched to true on 2026-12-03, after the report-only policy ran in
// production with no inline-script violations on hard loads and on ClientRouter
// soft navigations (checked with #csp-debug on home, a post, About, Contact and
// /social/). Rollback: set this back to false, which re-enforces
// LEGACY_DEFAULT_CSP without touching anything else.

import { SCRIPT_HASHES } from "./csp-hashes.generated";

export const SCRIPT_LOCK_ENFORCED = true;

const TURNSTILE = "https://challenges.cloudflare.com";

const REST = [
  "img-src 'self' data: blob:",
  `connect-src 'self' ${TURNSTILE}`,
  // 'self' lets a post embed its own /artifacts/*.html (ArtifactEmbed). Without
  // it every embed was blank in production: the parent page's frame-src only
  // allowed Turnstile. Found 2026-10-08 by loading the live
  // /blog/the-break-is-the-record/ in Chromium; `astro preview` runs no
  // middleware, so no local check could see it. The artifact side already
  // permits it (frame-ancestors 'self'); every other page keeps 'none'.
  `frame-src 'self' ${TURNSTILE}`,
  "form-action 'self'",
  "base-uri 'self'",
  "upgrade-insecure-requests",
];

function policy(scriptSrc: string, tail: string): string {
  return ["default-src 'self'", `script-src ${scriptSrc}`, ...REST].join("; ") + `; ${tail}`;
}

const DEFAULT_TAIL = "style-src 'self' 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'";
const ARTIFACT_TAIL =
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; frame-ancestors 'self'";

/** The locked site policy, without the per-response nonce (see withNonce). */
export const DEFAULT_CSP = policy(["'self'", ...SCRIPT_HASHES, TURNSTILE].join(" "), DEFAULT_TAIL);

/** The pre-lock site policy. Enforced only while SCRIPT_LOCK_ENFORCED is false; kept as the rollback. */
export const LEGACY_DEFAULT_CSP = policy(`'self' 'unsafe-inline' ${TURNSTILE}`, DEFAULT_TAIL);

/**
 * /artifacts/* keeps 'unsafe-inline': tessera-class-closure.html wires its
 * buttons with onclick= attributes, which no hash can allow. Locking artifacts
 * means changing those files (or the tools that generate them) first.
 */
export const ARTIFACT_CSP = policy(`'self' 'unsafe-inline' ${TURNSTILE}`, ARTIFACT_TAIL);

/** /artifacts/* is the only path granted the relaxed policy. */
export function isArtifactPath(pathname: string): boolean {
  return pathname.startsWith("/artifacts/");
}

/** Adds 'nonce-<nonce>' to a policy's script-src. Pure. */
export function withNonce(csp: string, nonce: string): string {
  return csp.replace(/(^|; )script-src /, `$1script-src 'nonce-${nonce}' `);
}

/** A fresh base64 nonce of 128 random bits, for one response. */
export function makeNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

/**
 * The security headers production sends for a path: CSP (enforced, and
 * report-only during rollout) and X-Frame-Options. Pure given the nonce.
 */
export function securityHeadersFor(pathname: string, nonce: string): Array<[string, string]> {
  if (isArtifactPath(pathname)) {
    return [
      ["Content-Security-Policy", ARTIFACT_CSP],
      ["X-Frame-Options", "SAMEORIGIN"],
    ];
  }
  const locked = withNonce(DEFAULT_CSP, nonce);
  return SCRIPT_LOCK_ENFORCED
    ? [
        ["Content-Security-Policy", locked],
        ["X-Frame-Options", "DENY"],
      ]
    : [
        ["Content-Security-Policy", LEGACY_DEFAULT_CSP],
        ["Content-Security-Policy-Report-Only", locked],
        ["X-Frame-Options", "DENY"],
      ];
}

/**
 * The target policy and frame option for a path, for the dev server's
 * report-only header. Dev always reports against the locked policy, whatever
 * the production rollout step, so new inline script shows up while writing it.
 */
export function policyFor(pathname: string): { csp: string; frameOptions: "DENY" | "SAMEORIGIN" } {
  return isArtifactPath(pathname)
    ? { csp: ARTIFACT_CSP, frameOptions: "SAMEORIGIN" }
    : { csp: DEFAULT_CSP, frameOptions: "DENY" };
}
