"""/admin/'s Sign out must work however the page was reached.

The button's click handler was wired at the top level of a hoisted script,
which the ClientRouter runs only the first time /admin/ is swapped in. On every
later in-tab visit Sign out did nothing. This clicks it after each way of
arriving and checks that it POSTs to /api/logout and then leaves the page, and
that a failed logout says so instead of pretending to have signed out.

    uv run --with playwright==1.65.2 python scripts/ops/logout_check.py http://localhost:4321

Needs a server for the built site (`npm run preview`). /api/logout is stubbed
in the browser (the preview has no Functions), so nothing real is signed out.
"""
from __future__ import annotations

import sys

from playwright.sync_api import Browser, Page, Route, sync_playwright

SWAP_JS = r"""
(href) => new Promise((resolve) => {
  document.addEventListener('astro:page-load', () => resolve(true), { once: true });
  const a = document.createElement('a');
  a.href = href; document.body.append(a); a.click();
})
"""


def swap(page: Page, url: str) -> None:
    page.evaluate("() => { window.__fullLoadMarker = 1; }")
    page.evaluate(SWAP_JS, url)
    page.wait_for_timeout(500)
    if not page.evaluate("() => window.__fullLoadMarker === 1"):
        raise RuntimeError(f"{url}: full load, not a ClientRouter swap")


def arrive(page: Page, base: str, how: str) -> None:
    if how in ("full load", "logout fails"):
        page.goto(base + "/admin/")
    elif how == "second swap":
        page.goto(base + "/security/")
        for p in ("/admin/", "/security/", "/admin/"):
            swap(page, base + p)
    elif how == "link out, then Back":
        page.goto(base + "/admin/")
        page.evaluate("() => { window.__fullLoadMarker = 1; }")
        page.click("header a[href='/work/']")
        page.wait_for_timeout(500)
        page.go_back()
        page.wait_for_timeout(500)
        if not page.evaluate("() => window.__fullLoadMarker === 1"):
            raise RuntimeError("Back did a full load, not a swap")
    page.wait_for_timeout(300)


def run(browser: Browser, base: str, how: str) -> list[str]:
    ctx = browser.new_context()
    page = ctx.new_page()
    ok = how != "logout fails"
    posts: list[str] = []

    def stub(route: Route) -> None:
        posts.append(route.request.method)
        route.fulfill(status=200 if ok else 500, content_type="application/json",
                      body='{"success":true}' if ok else '{"error":"x"}')

    try:
        page.route("**/api/logout", stub)
        arrive(page, base, how)
        page.click("#logout-btn")
        page.wait_for_timeout(1200)
        fails = []
        if posts.count("POST") != 1:
            fails.append(f"expected one POST to /api/logout, saw {posts}")
        path = page.evaluate("() => location.pathname")
        btn = page.locator("#logout-btn")
        if ok and path != "/":
            fails.append(f"stayed on {path} after a successful sign out")
        if not ok:
            if path != "/admin/":
                fails.append(f"left for {path} although sign out failed")
            elif btn.is_disabled() or "failed" not in btn.inner_text():
                fails.append(f"no failure shown: {btn.inner_text()!r}")
        return fails
    except Exception as e:
        return [f"check failed: {e}"]
    finally:
        ctx.close()


def main() -> int:
    base = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://localhost:4321"
    bad = 0
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for how in ("full load", "second swap", "link out, then Back", "logout fails"):
            fails = run(browser, base, how)
            print(f"{'×' if fails else '✓'} {how}")
            for f in fails:
                print(f"    {f}")
            bad += bool(fails)
        browser.close()
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
