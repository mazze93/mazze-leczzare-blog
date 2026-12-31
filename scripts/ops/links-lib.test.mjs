// node --test scripts/ops/links-lib.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { candidates, extractRefs, withoutBlocks, findBroken, pagePathOf, parseRedirects, resolveRef } from "./links-lib.mjs";

test("collects href, src and every srcset candidate, but not script bodies or comments", () => {
  const html = `<a href="/a/">a</a><img src='b.png' srcset="c.png 1x, /d.png 2x">
    <!-- <a href="/commented/"> --><script type="application/ld+json">{"url":"/in-json/"}</script>`;
  assert.deepEqual(extractRefs(html), ["/a/", "b.png", "c.png", "/d.png"]);
});

test("resolves relative to the page and keeps only this site", () => {
  assert.equal(resolveRef("fonts/x.woff2", "/agelace/"), "/agelace/fonts/x.woff2");
  assert.equal(resolveRef("../up/", "/blog/post/"), "/blog/up/");
  assert.equal(resolveRef("https://mazzeleczzare.com/work/?a=1#b", "/"), "/work/");
  assert.equal(resolveRef("/caf%C3%A9/", "/"), "/café/");
  for (const skipped of ["https://github.com/x", "mailto:a@b.c", "#top", "data:image/png;base64,AA", "/api/contact", "/cdn-cgi/l/email"]) {
    assert.equal(resolveRef(skipped, "/"), null, skipped);
  }
});

test("candidates follow how Cloudflare Pages serves a path", () => {
  assert.deepEqual(candidates("/"), ["index.html"]);
  assert.deepEqual(candidates("/work/"), ["work/index.html"]);
  assert.deepEqual(candidates("/rss.xml"), ["rss.xml"]);
  assert.deepEqual(candidates("/work"), ["work", "work.html", "work/index.html"]);
  // a version number at the end of a page name is not a file extension
  assert.deepEqual(candidates("/a/page-v1.2.2"), ["a/page-v1.2.2", "a/page-v1.2.2.html", "a/page-v1.2.2/index.html"]);
});

test("pages map to the URL they are served at", () => {
  assert.equal(pagePathOf("index.html"), "/");
  assert.equal(pagePathOf("blog/x/index.html"), "/blog/x/");
  assert.equal(pagePathOf("artifacts/a.html"), "/artifacts/a.html");
});

test("redirect sources count as answered; comments and blanks are ignored", () => {
  const r = parseRedirects("# moved\n/old/ /new/ 301\n\n/legacy.html /new/ 301\n");
  assert.deepEqual([...r], ["/old/", "/legacy.html"]);
});

test("reports a missing target once per page, and nothing that resolves", () => {
  const files = new Set(["index.html", "work/index.html", "fonts/a.woff2"]);
  const pages = [{ file: "index.html", html: `<a href="/work/"></a><a href="/gone/"></a><a href="/gone/#x"></a><a href="/old/"></a><link href="/fonts/a.woff2">` }];
  const broken = findBroken(pages, (f) => files.has(f), new Set(["/old/"]));
  assert.deepEqual(broken, [{ page: "/", ref: "/gone/", path: "/gone/" }]);
});

test("script and comment blocks are cut however they are spelled", () => {
  assert.equal(withoutBlocks('a<script>x</script >b<SCRIPT type="x">y</Script>c'), "abc");
  assert.equal(withoutBlocks("a<!-- x -->b<!-- never closed"), "ab");
  assert.equal(withoutBlocks("a<scripts>b"), "a<scripts>b", "not a script element");
  assert.equal(withoutBlocks("a<script>never closed"), "a");
  assert.equal(withoutBlocks("İİ<a><script>x</script>b"), "İİ<a>b", "indices survive length-changing case folding");
});
