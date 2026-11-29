"""Find components whose scripts don't re-run after a ClientRouter swap.

Astro's ClientRouter runs a hoisted module script only the first time a page
that includes it is swapped in. A component that wires itself at the top level
of such a script therefore works on a full load and on the first in-tab
arrival, and goes inert on every later one.

For each path this takes a DOM snapshot after a full load (the reference) and
another after reaching the same path a *second* time by client-side
navigation, then diffs them. Script-made DOM (injected nodes, attributes set at
wire time, `hidden` removed) that is missing on the second arrival is the bug.

    uv run --with playwright==1.65.2 python scripts/ops/page_load_probe.py \
        http://localhost:4321 / /about/ ...

Exits 1 if any path differs. A diff is evidence to read, not a verdict: some
nodes are legitimately different (timers, randomised layouts); curate by hand.
"""
from __future__ import annotations

import sys
from collections import Counter

from playwright.sync_api import Page, sync_playwright

NEUTRAL = "/security/"

SNAPSHOT_JS = r"""
() => {
  const norm = (v) => v.replace(/-?\d+(\.\d+)?/g, '#');
  const out = [];
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('[data-probe-ignore]')) continue;
    const attrs = [...el.attributes]
      .filter((a) => a.name !== 'style' && !a.name.startsWith('data-astro'))
      .map((a) => `${a.name}=${norm(a.value).slice(0, 60)}`)
      .sort().join(' ');
    out.push(`${el.tagName.toLowerCase()} ${attrs}`);
  }
  return out;
}
"""

SWAP_JS = r"""
(href) => new Promise((resolve) => {
  document.addEventListener('astro:page-load', () => resolve(true), { once: true });
  const a = document.createElement('a');
  a.href = href; a.textContent = 'probe'; document.body.append(a); a.click();
})
"""


def settle(page: Page) -> None:
    try:  # Turnstile and long-poll embeds never go idle; settle on time then
        page.wait_for_load_state("networkidle", timeout=8000)
    except Exception:
        pass
    page.wait_for_timeout(600)


def swap(page: Page, base: str, path: str) -> None:
    page.evaluate("() => { window.__fullLoadMarker = 1; }")
    page.evaluate(SWAP_JS, base + path)
    settle(page)
    if not page.evaluate("() => window.__fullLoadMarker === 1"):
        raise RuntimeError(f"{path}: navigation was a full load, not a swap")


def probe(page: Page, base: str, path: str) -> list[str]:
    page.goto(base + path)
    settle(page)
    ref = Counter(page.evaluate(SNAPSHOT_JS))

    page.goto(base + NEUTRAL)
    settle(page)
    swap(page, base, path)       # first arrival: module scripts run
    swap(page, base, NEUTRAL)
    swap(page, base, path)       # second arrival: the case that breaks
    got = Counter(page.evaluate(SNAPSHOT_JS))

    lines = [f"  - {n}x {k}" for k, n in (ref - got).items()]
    lines += [f"  + {n}x {k}" for k, n in (got - ref).items() 
              if "probe" not in k and "astro-route-announcer" not in k]
    return lines


def main() -> int:
    base, paths = sys.argv[1].rstrip("/"), sys.argv[2:]
    bad = 0
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for path in paths:
            page = browser.new_page(viewport={"width": 1280, "height": 900})
            errors: list[str] = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            try:
                diff = probe(page, base, path)
            except Exception as e:  # report, keep going
                diff = [f"  ! probe failed: {e}"]
            diff += [f"  ! pageerror: {e}" for e in errors]
            print(f"{'DIFF' if diff else 'same'} {path}")
            for line in diff[:25]:
                print(line)
            if len(diff) > 25:
                print(f"  … {len(diff) - 25} more")
            bad += bool(diff)
            page.close()
        browser.close()
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
