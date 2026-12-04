// node --test scripts/ops/live-check-lib.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { PAGES, fontUrls, isAccess, pageProblems, routeProblems, stylesheetUrls } from "./live-check-lib.mjs";

const headers = (h) => new Map(Object.entries(h));
const CSP = { "content-security-policy": "default-src 'self'; script-src 'self'" };

test("a healthy page has no problems", () => {
  assert.deepEqual(pageProblems({ path: "/" }, { status: 200, headers: headers(CSP), html: "<p>ok</p>" }), []);
});

test("a missing CSP, a Rocket Loader rewrite and a non-200 are each reported", () => {
  assert.match(pageProblems({ path: "/" }, { status: 200, headers: headers({}), html: "" })[0], /Content-Security-Policy/);
  const rewritten = '<script src="/cdn-cgi/scripts/7d0fa10a/cloudflare-static/rocket-loader.min.js"></script>';
  assert.match(pageProblems({ path: "/" }, { status: 200, headers: headers(CSP), html: rewritten })[0], /Rocket Loader/);
  assert.match(pageProblems({ path: "/x/" }, { status: 404, headers: headers(CSP), html: "" })[0], /404/);
});

test("only /login/ may be behind Access; anywhere else it is the lockout", () => {
  const access = { status: 302, location: "https://daedalus-labs.cloudflareaccess.com/cdn-cgi/access/login" };
  assert.ok(isAccess(access.location));
  assert.deepEqual(routeProblems({ path: "/login/", expect: "access" }, access), []);
  assert.match(routeProblems({ path: "/login/", expect: "access" }, { status: 200, location: null })[0], /no longer behind/);
  assert.match(routeProblems({ path: "/", expect: "page" }, access)[0], /lockout/);
  assert.deepEqual(routeProblems({ path: "/work", expect: "page" }, { status: 308, location: "/work/" }), []);
});

test("a redirect entry must land on its target", () => {
  const page = { path: "/artifacts/cathedral.html", expect: "redirect", to: "/cathedral/" };
  assert.deepEqual(routeProblems(page, { status: 301, location: "/cathedral/" }), []);
  assert.match(routeProblems(page, { status: 200, location: null })[0], /should redirect/);
  assert.match(routeProblems(page, { status: 301, location: "/elsewhere/" })[0], /elsewhere/);
});

test("fonts and stylesheets are collected same-origin only, resolved, deduplicated", () => {
  const html = `<style>@font-face{src:url("./fonts/a.woff2?v=1") format("woff2")}</style>
    <style>@font-face{src:url(https://fonts.gstatic.com/x.woff2)}</style>
    <link rel="stylesheet" href="/_astro/site.css"><link rel="preload" href="/other.css">
    <link href="https://fonts.googleapis.com/css2?x" rel="stylesheet">`;
  const base = "https://mazzeleczzare.com/agelace/";
  assert.deepEqual(fontUrls(html + html, base), ["https://mazzeleczzare.com/agelace/fonts/a.woff2"]);
  assert.deepEqual(stylesheetUrls(html, base), ["https://mazzeleczzare.com/_astro/site.css"]);
  assert.deepEqual(fontUrls(html, "https://x.pages.dev/agelace/", "https://x.pages.dev"), ["https://x.pages.dev/agelace/fonts/a.woff2"]);
});

test("the page list keeps the Access lock and the lockout canary", () => {
  assert.ok(PAGES.some((p) => p.path === "/login/" && p.expect === "access"));
  assert.ok(PAGES.some((p) => p.path === "/" && p.expect === "page"));
});
