import { describe, expect, it } from "vitest";
import { onRequest } from "../../functions/_middleware";

/**
 * Pins the CSP contract that ArtifactEmbed depends on. `astro preview` runs no
 * middleware; `npm run dev:edge` does, but only when someone runs it — so this
 * test is the one automatic pre-deploy check that a post can frame its own
 * /artifacts/*.html. The policy itself lives in functions/utils/csp.ts.
 */

const env = {} as never; // non-admin paths never read env

async function cspFor(path: string): Promise<{ csp: string; xfo: string | null }> {
  const res = await onRequest({
    request: new Request(`https://mazzeleczzare.com${path}`),
    next: async () => new Response("<!doctype html><title>t</title>", { headers: { "Content-Type": "text/html" } }),
    env,
  });
  return { csp: res.headers.get("Content-Security-Policy") ?? "", xfo: res.headers.get("X-Frame-Options") };
}

function directive(csp: string, name: string): string[] {
  const d = csp.split(";").map((s) => s.trim()).find((s) => s.startsWith(name + " "));
  return d ? d.split(/\s+/).slice(1) : [];
}

describe("content security policy", () => {
  it("lets ordinary pages frame same-origin artifacts and Turnstile, nothing else", async () => {
    const { csp } = await cspFor("/blog/a-picture-of-what-it-expected/");
    expect(directive(csp, "frame-src").sort()).toEqual(["'self'", "https://challenges.cloudflare.com"].sort());
  });

  it("still refuses to let ordinary pages be framed", async () => {
    const { csp, xfo } = await cspFor("/blog/a-picture-of-what-it-expected/");
    expect(directive(csp, "frame-ancestors")).toEqual(["'none'"]);
    expect(xfo).toBe("DENY");
  });

  it("lets artifacts be framed by the same origin only", async () => {
    const { csp, xfo } = await cspFor("/artifacts/a-picture-of-what-it-expected.html");
    expect(directive(csp, "frame-ancestors")).toEqual(["'self'"]);
    expect(xfo).toBe("SAMEORIGIN");
  });
});

// ── The script lock (functions/utils/csp.ts) ─────────────────────────────────

import {
  ARTIFACT_CSP,
  DEFAULT_CSP,
  LEGACY_DEFAULT_CSP,
  SCRIPT_LOCK_ENFORCED,
  securityHeadersFor,
  withNonce,
} from "../../functions/utils/csp";
import { SCRIPT_HASHES } from "../../functions/utils/csp-hashes.generated";

async function headersFor(path: string): Promise<Headers> {
  const res = await onRequest({
    request: new Request(`https://mazzeleczzare.com${path}`),
    next: async () => new Response("<!doctype html><title>t</title>", { headers: { "Content-Type": "text/html" } }),
    env,
  });
  return res.headers;
}

describe("script lock", () => {
  it("allows inline script on ordinary pages only by hash, never 'unsafe-inline'", () => {
    const src = directive(DEFAULT_CSP, "script-src");
    expect(src).not.toContain("'unsafe-inline'");
    expect(src).toContain("'self'");
    expect(src).toContain("https://challenges.cloudflare.com");
    expect(SCRIPT_HASHES.length).toBeGreaterThan(0);
    for (const h of SCRIPT_HASHES) expect(src).toContain(h);
    expect(src.filter((s) => !s.startsWith("'sha256-"))).toEqual(["'self'", "https://challenges.cloudflare.com"]);
  });

  it("keeps the pre-lock policy byte-for-byte as the live site enforced it on 2026-12-03", () => {
    expect(LEGACY_DEFAULT_CSP).toBe(
      "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; img-src 'self' data: blob:; connect-src 'self' https://challenges.cloudflare.com; frame-src 'self' https://challenges.cloudflare.com; form-action 'self'; base-uri 'self'; upgrade-insecure-requests; style-src 'self' 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'",
    );
  });

  it("changes only script-src between the legacy and locked policies", () => {
    const strip = (csp: string) => csp.split("; ").filter((d) => !d.startsWith("script-src "));
    expect(strip(DEFAULT_CSP)).toEqual(strip(LEGACY_DEFAULT_CSP));
  });

  it("adds the nonce to script-src and nowhere else", () => {
    const csp = withNonce(DEFAULT_CSP, "abc123==");
    expect(directive(csp, "script-src")[0]).toBe("'nonce-abc123=='");
    expect(csp.match(/'nonce-/g)).toHaveLength(1);
  });

  it("sends a fresh 128-bit nonce on every response", async () => {
    const name = SCRIPT_LOCK_ENFORCED ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only";
    const nonces = await Promise.all(
      [1, 2, 3].map(async () => {
        const csp = (await headersFor("/")).get(name) ?? "";
        return /'nonce-([A-Za-z0-9+/=]+)'/.exec(csp)?.[1] ?? "";
      }),
    );
    for (const n of nonces) expect(atob(n)).toHaveLength(16);
    expect(new Set(nonces).size).toBe(3);
  });

  it("matches the rollout step: report-only while staged, enforced once switched", async () => {
    const h = await headersFor("/blog/a-picture-of-what-it-expected/");
    const enforced = h.get("Content-Security-Policy") ?? "";
    if (SCRIPT_LOCK_ENFORCED) {
      expect(directive(enforced, "script-src")).not.toContain("'unsafe-inline'");
      expect(h.has("Content-Security-Policy-Report-Only")).toBe(false);
    } else {
      expect(enforced).toBe(LEGACY_DEFAULT_CSP);
      const reportOnly = h.get("Content-Security-Policy-Report-Only") ?? "";
      expect(directive(reportOnly, "script-src")).not.toContain("'unsafe-inline'");
    }
  });

  it("leaves artifacts on their own policy, with no report-only header", () => {
    const h = new Map(securityHeadersFor("/artifacts/tessera-class-closure.html", "n"));
    expect(h.get("Content-Security-Policy")).toBe(ARTIFACT_CSP);
    expect(h.has("Content-Security-Policy-Report-Only")).toBe(false);
  });

  it("puts the same headers on markdown responses for agents", async () => {
    const res = await onRequest({
      request: new Request("https://mazzeleczzare.com/about/", { headers: { Accept: "text/plain" } }),
      next: async () => new Response("x", { headers: { "Content-Type": "text/plain" } }),
      env,
    });
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res.headers.get("Content-Security-Policy")).toBeTruthy();
  });
});
