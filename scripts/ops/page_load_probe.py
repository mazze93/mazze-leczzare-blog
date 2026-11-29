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


# Behaviour layer. A DOM match proves nothing about a button with no handler
# or an animation that never starts, so the probe also compares:
#   listeners  per-element event-listener types (CDP), plus window/document
#   canvases   unsized / blank / static / animating, sampled 800ms apart
#   rAF rate   requestAnimationFrame calls per second (0 = frozen, 2x = stacked)
#   intervals  live setInterval handles (more on 2nd arrival = old loops leaked)
INSTRUMENT_JS = r"""
(() => {
  const raf = window.requestAnimationFrame.bind(window);
  let frames = 0;
  window.requestAnimationFrame = (cb) => { frames++; return raf(cb); };
  window.__rafCount = () => frames;
  const si = window.setInterval.bind(window), ci = window.clearInterval.bind(window);
  const live = new Set();
  window.setInterval = (...a) => { const id = si(...a); live.add(id); return id; };
  window.clearInterval = (id) => { live.delete(id); ci(id); };
  window.__liveIntervals = () => live.size;
})();
"""

CANVAS_JS = r"""
async () => {
  const cs = [...document.querySelectorAll('canvas')];
  const snap = (c) => { try { return c.width * c.height ? c.toDataURL() : 'zero'; } catch { return 'tainted'; } };
  const blank = (c) => { const b = document.createElement('canvas'); b.width = c.width; b.height = c.height; return b.toDataURL(); };
  const a = cs.map(snap);
  await new Promise((r) => setTimeout(r, 800));
  const b = cs.map(snap);
  return cs.map((c, i) => {
    const name = c.id || c.className || 'canvas';
    if (a[i] === 'zero') return `${name}: unsized`;
    if (a[i] === 'tainted') return `${name}: tainted`;
    if (b[i] === blank(c) && a[i] === b[i]) return `${name}: blank`;
    return `${name}: ${a[i] === b[i] ? 'static' : 'animating'}`;
  });
}
"""

KEY_JS = r"""
() => {
  const norm = (v) => v.replace(/-?\d+(\.\d+)?/g, '#');
  window.__probeEls = [...document.body.querySelectorAll('*')];
  return window.__probeEls.map((el) => el.tagName.toLowerCase() + ' ' + [...el.attributes]
    .filter((a) => a.name !== 'style' && !a.name.startsWith('data-astro'))
    .map((a) => `${a.name}=${norm(a.value).slice(0, 40)}`).sort().join(' '));
}
"""


def listeners(page: Page) -> Counter:
    cdp = page.context.new_cdp_session(page)
    keys = page.evaluate(KEY_JS)
    arr = cdp.send("Runtime.evaluate", {"expression": "window.__probeEls"})["result"]["objectId"]
    props = cdp.send("Runtime.getProperties", {"objectId": arr, "ownProperties": True})["result"]
    out: Counter = Counter()
    for prop in props:
        if not prop["name"].isdigit() or "objectId" not in prop.get("value", {}):
            continue
        ls = cdp.send("DOMDebugger.getEventListeners", {"objectId": prop["value"]["objectId"]})
        types = sorted({l["type"] for l in ls["listeners"]})
        if types:
            out[f"{keys[int(prop['name'])]} :: {','.join(types)}"] += 1
    for glob in ("window", "document"):
        oid = cdp.send("Runtime.evaluate", {"expression": glob})["result"]["objectId"]
        for l in cdp.send("DOMDebugger.getEventListeners", {"objectId": oid})["listeners"]:
            out[f"[{glob}] {l['type']}"] += 1
    cdp.detach()
    return out


def behaviour(page: Page) -> dict:
    r0 = page.evaluate("() => window.__rafCount()")
    page.wait_for_timeout(1000)
    raf = page.evaluate("() => window.__rafCount()") - r0
    return {
        "listeners": listeners(page),
        "canvas": page.evaluate(CANVAS_JS),
        "raf": raf,
        "intervals": page.evaluate("() => window.__liveIntervals()"),
    }


def compare(ref: dict, got: dict) -> list[str]:
    out = [f"  L- {n}x {k}" for k, n in (ref["listeners"] - got["listeners"]).items()]
    out += [f"  L+ {n}x {k}" for k, n in (got["listeners"] - ref["listeners"]).items()
            if "probe" not in k]
    for a, b in zip(ref["canvas"], got["canvas"]):
        if a != b:
            out.append(f"  C  {a}  ->  {b}")
    if len(ref["canvas"]) != len(got["canvas"]):
        out.append(f"  C  canvas count {len(ref['canvas'])} -> {len(got['canvas'])}")
    fr, fg = ref["raf"], got["raf"]
    if fr > 10 and fg < fr * 0.5:
        out.append(f"  R  rAF frozen: {fr}/s -> {fg}/s")
    elif fg > fr * 1.5 + 10:
        out.append(f"  R  rAF stacked: {fr}/s -> {fg}/s")
    if got["intervals"] > ref["intervals"]:
        out.append(f"  I  live intervals {ref['intervals']} -> {got['intervals']}")
    return out


def probe(page: Page, base: str, path: str) -> list[str]:
    page.goto(base + path)
    settle(page)
    ref = Counter(page.evaluate(SNAPSHOT_JS))
    ref_b = behaviour(page)

    page.goto(base + NEUTRAL)
    settle(page)
    swap(page, base, path)       # first arrival: module scripts run
    swap(page, base, NEUTRAL)
    swap(page, base, path)       # second arrival: the case that breaks
    got = Counter(page.evaluate(SNAPSHOT_JS))
    got_b = behaviour(page)

    lines = [f"  - {n}x {k}" for k, n in (ref - got).items()]
    lines += [f"  + {n}x {k}" for k, n in (got - ref).items()
              if "probe" not in k and "astro-route-announcer" not in k]
    return lines + compare(ref_b, got_b)


def main() -> int:
    base, paths = sys.argv[1].rstrip("/"), sys.argv[2:]
    bad = 0
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for path in paths:
            page = browser.new_page(viewport={"width": 1280, "height": 900})
            page.add_init_script(INSTRUMENT_JS)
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
