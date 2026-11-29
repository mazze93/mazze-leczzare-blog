"""The admin password must never be sent in a URL.

/login/'s script wires a fetch() POST. When the script didn't wire the form
(a ClientRouter swap it missed, or JS off), the browser submitted the form
natively — as a GET, so the password went into the URL, history and request
logs. This drives every way of arriving at /login/ and fails if any submit
puts the password in a URL or skips the POST to /api/login.

    uv run --with playwright==1.65.2 python scripts/ops/login_check.py http://localhost:4321

Needs a server for the built site (`npm run preview`). /api/login doesn't
exist there; the check only reads the request the browser makes.
"""
from __future__ import annotations

import sys

from playwright.sync_api import Browser, Page, sync_playwright

DUMMY = "probe-not-a-real-password"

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
    if how == "full load" or how == "no JS":
        page.goto(base + "/login/")
    elif how == "second swap":
        page.goto(base + "/security/")
        for p in ("/login/", "/security/", "/login/"):
            swap(page, base + p)
    elif how == "link out, then Back":
        page.goto(base + "/login/")
        page.evaluate("() => { window.__fullLoadMarker = 1; }")
        page.click("header a[href='/work/']")
        page.wait_for_timeout(500)
        page.go_back()
        page.wait_for_timeout(500)
        if not page.evaluate("() => window.__fullLoadMarker === 1"):
            raise RuntimeError("Back did a full load, not a swap")
    page.wait_for_timeout(300)


def run(browser: Browser, base: str, how: str) -> list[str]:
    ctx = browser.new_context(java_script_enabled=(how != "no JS"))
    page = ctx.new_page()
    try:
        arrive(page, base, how)
        reqs: list[tuple[str, str]] = []
        page.on("request", lambda r: reqs.append((r.method, r.url)))
        page.fill("#password", DUMMY)
        page.press("#password", "Enter")
        page.wait_for_timeout(1200)
        fails = [f"password in a {m} URL: {u}" for m, u in reqs if DUMMY in u]
        if DUMMY in page.url:
            fails.append(f"password in the address bar: {page.url}")
        if not any(m == "POST" and u.endswith("/api/login") for m, u in reqs):
            fails.append("no POST to /api/login")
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
        for how in ("full load", "second swap", "link out, then Back", "no JS"):
            fails = run(browser, base, how)
            print(f"{'×' if fails else '✓'} {how}")
            for f in fails:
                print(f"    {f}")
            bad += bool(fails)
        browser.close()
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
