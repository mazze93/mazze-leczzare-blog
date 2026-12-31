import { describe, expect, it, vi } from "vitest";
import { onRequest } from "../../functions/_middleware";
import { ALIAS_BYPASS_HEADER, ALIAS_HOST, CANONICAL_ORIGIN, canonicalRedirect } from "../../functions/utils/canonicalHost";
import { SITE_URL } from "../consts";
import { ALIAS_BYPASS_HEADER as LIVE_CHECK_HEADER, PAGES_ALIAS } from "../../scripts/ops/live-check-lib.mjs";

const at = (url: string, init?: RequestInit) => canonicalRedirect(new Request(url, init));

describe("canonicalRedirect", () => {
  it("agrees with the site constant and with the live check", () => {
    expect(CANONICAL_ORIGIN).toBe(SITE_URL);
    expect(new URL(SITE_URL).host).not.toBe(ALIAS_HOST);
    expect(PAGES_ALIAS).toBe(`https://${ALIAS_HOST}`);
    expect(LIVE_CHECK_HEADER).toBe(ALIAS_BYPASS_HEADER);
  });

  it("sends alias reads to the same path and query on the canonical origin", () => {
    expect(at(`https://${ALIAS_HOST}/blog/we-all-float-on/?a=1`)).toBe(`${CANONICAL_ORIGIN}/blog/we-all-float-on/?a=1`);
    expect(at(`https://${ALIAS_HOST}/`, { method: "HEAD" })).toBe(`${CANONICAL_ORIGIN}/`);
  });

  it("never redirects the canonical host (no loop), previews or look-alikes", () => {
    for (const host of ["mazzeleczzare.com", `abc123.${ALIAS_HOST}`, `${ALIAS_HOST}.evil.example`, "127.0.0.1:8788"]) {
      expect(at(`https://${host}/about/`)).toBeNull();
    }
  });

  it("cannot be steered to another host by the path", () => {
    for (const path of ["//evil.example/", "/\\evil.example/", "/@evil.example/", "/%2f%2fevil.example/"]) {
      const target = at(`https://${ALIAS_HOST}${path}`);
      expect(new URL(target!).origin).toBe(CANONICAL_ORIGIN);
    }
  });

  it("leaves form posts and the live check alone", () => {
    expect(at(`https://${ALIAS_HOST}/api/contact`, { method: "POST" })).toBeNull();
    expect(at(`https://${ALIAS_HOST}/`, { headers: { [ALIAS_BYPASS_HEADER]: "1" } })).toBeNull();
  });
});

describe("middleware", () => {
  it("answers 301 on the alias without serving the page", async () => {
    const next = vi.fn();
    const res = await onRequest({ request: new Request(`https://${ALIAS_HOST}/admin/`), next, env: {} as never });
    expect(res.status).toBe(301);
    expect(res.headers.get("Location")).toBe(`${CANONICAL_ORIGIN}/admin/`);
    expect(next).not.toHaveBeenCalled();
  });
});
