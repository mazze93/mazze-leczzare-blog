"""test_mock.py — the gate the editorial-v2 mock must pass before any live change.

    python3 -I -m unittest scripts/design/editorial_v2/test_mock.py -v     # from the repo root

Stdlib only (Pillow optional, as for render_mock.py). Every test reads the
mock as rendered in memory by render_mock.build(dry=True), so it checks what
the script would write, and one test checks that what is on disk matches.
"""
from __future__ import annotations

import json
import re
import sys
import unittest
from html.parser import HTMLParser
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import lib  # noqa: E402
import render_mock as rm  # noqa: E402

FILES = rm.build(dry=True)
POSTS = rm.load_posts()
DECKS = rm.load_decks()
PAGES = {k: v for k, v in FILES.items() if k.endswith('.html')}
CSS = FILES['editorial.css']
DRAFTS = sorted(s for s, p in POSTS.items() if p['draft'])


class Tags(HTMLParser):
    """Collects (tag, attrs) for every start tag, and all ids."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.tags: list[tuple[str, dict]] = []
        self.ids: set[str] = set()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags.append((tag, a))
        if a.get('id'):
            self.ids.add(a['id'])


def parse(html_text: str) -> Tags:
    t = Tags()
    t.feed(html_text)
    return t


def tokens(block: str) -> dict[str, str]:
    return {k: v.lower() for k, v in re.findall(r'--([a-z-]+):\s*(#[0-9a-fA-F]{6})', block)}


class Determinism(unittest.TestCase):
    def test_two_builds_are_identical(self):
        self.assertEqual(FILES, rm.build(dry=True))

    def test_disk_matches_build(self):
        stale = [k for k, v in FILES.items()
                 if not (rm.OUT / k).exists() or (rm.OUT / k).read_text(encoding='utf-8') != v]
        self.assertEqual(stale, [], 'run render_mock.py, then commit mock/')

    def test_manifest_hashes_every_text_output(self):
        m = json.loads(FILES['manifest.json'])
        self.assertEqual(set(m['text_sha256']), set(FILES) - {'manifest.json'})


class Plan(unittest.TestCase):
    ROWS = json.loads(FILES['migration-plan.json'])['rows']

    def test_every_post_has_a_decision(self):
        self.assertEqual({r['slug'] for r in self.ROWS}, set(POSTS))
        for r in self.ROWS:
            self.assertIn(r['decision'], ('figure', 'cover', 'card', 'none'), r['slug'])
            self.assertIn(r['confidence'], ('settled', 'check'), r['slug'])

    def test_nothing_is_confirmed_by_the_script(self):
        # Only the author fills author_confirmed; the live build reads it.
        self.assertTrue(all(r['author_confirmed'] is None for r in self.ROWS))

    def test_the_case_that_started_this_is_a_figure(self):
        # His words: "it is a diagram and should be included inline".
        row = next(r for r in self.ROWS if r['slug'] == 'environment-started-thinking')
        self.assertEqual(row['decision'], 'figure')

    def test_pictures_that_only_contain_a_diagram_stay_covers(self):
        for slug in ('the-tree-we-didnt-mean-to-build', 'we-all-float-on'):
            row = next(r for r in self.ROWS if r['slug'] == slug)
            self.assertEqual((row['decision'], row['confidence']), ('cover', 'check'), slug)

    def test_classifier_rules(self):
        c = lib.classify_hero
        self.assertEqual(c({}), 'none')
        self.assertEqual(c({'heroImage': 'x.svg'}), 'figure')
        self.assertEqual(c({'heroImage': 'x.webp', 'heroImageAlt': 'A sketch on worn paper titled Plan'}), 'figure')
        self.assertEqual(c({'heroImage': 'x.webp', 'heroImageAlt': 'A codex dense with symbolic diagrams'}), 'cover')
        self.assertEqual(c({'heroImage': 'x.webp', 'heroDim': False}), 'card')


class Pages(unittest.TestCase):
    def test_no_script_anywhere(self):
        # The site's CSP script lock: the mock adds zero JavaScript.
        for name, page in PAGES.items():
            self.assertNotRegex(page.lower(), r'<script|\son[a-z]+\s*=|javascript:', name)

    def test_drafts_are_never_rendered(self):
        self.assertTrue(DRAFTS, 'expected at least one draft to guard')
        for name, page in PAGES.items():
            for slug in DRAFTS:
                self.assertNotIn(f'{slug}.html', PAGES)
                self.assertNotIn(POSTS[slug]['title'], page, f'{slug} leaked into {name}')

    def test_every_image_has_alt(self):
        for name, page in PAGES.items():
            for tag, a in parse(page).tags:
                if tag != 'img':
                    continue
                self.assertIn('alt', a, f'{name}: {a.get("src")}')
                if a['alt'] == '':
                    # Empty alt only for a thumbnail inside a link that names its essay.
                    self.assertIn('thumb', a.get('class', ''), f'{name}: {a.get("src")}')

    def test_internal_anchors_resolve(self):
        for name, page in PAGES.items():
            t = parse(page)
            for tag, a in t.tags:
                href = a.get('href', '')
                if tag == 'a' and href.startswith('#'):
                    self.assertIn(href[1:], t.ids, f'{name}: {href}')

    def test_no_unfilled_slots(self):
        for name, page in PAGES.items():
            self.assertNotRegex(page, r'\{\{[a-z_]+\}\}', name)

    def test_figures_are_numbered_in_order(self):
        for slug in rm.MOCK_ESSAYS:
            nums = [int(n) for n in re.findall(r'Fig\.\s*(\d+)</', PAGES[f'{slug}.html'])]
            seen = list(dict.fromkeys(nums))
            self.assertEqual(seen, list(range(1, len(seen) + 1)), slug)

    def test_hero_is_never_dimmed(self):
        for name, page in PAGES.items():
            self.assertNotIn('brightness(', page, name)
        self.assertNotIn('brightness(', CSS)


class Plates(unittest.TestCase):
    def test_every_plate_is_pinned_to_a_real_section(self):
        for slug in rm.MOCK_ESSAYS:
            if slug not in DECKS:
                continue
            plates = lib.map_plates(DECKS[slug]['slides'], POSTS[slug]['sections'])
            self.assertTrue(plates, slug)
            ids = parse(PAGES[f'{slug}.html']).ids
            for p in plates:
                self.assertNotEqual(p['section'], -1, f'{slug} plate {p["index"]}')
                self.assertTrue(p['alt'], f'{slug} plate {p["index"]} has no alt')
                if p['section']:
                    sec = POSTS[slug]['sections'][p['section'] - 1]
                    self.assertIn(sec['id'], ids, f'{slug} plate {p["index"]} → #{sec["id"]}')

    def test_unknown_source_is_flagged_not_dropped(self):
        out = lib.map_plates([{'kind': 'statement', 'source': 'post §No such heading'}], [])
        self.assertEqual(out[0]['section'], -1)


class CrossReferences(unittest.TestCase):
    def test_backlinks_mirror_links(self):
        pub = {s: p for s, p in POSTS.items() if not p['draft']}
        back = lib.backlinks(pub)
        for src, p in pub.items():
            for dst in p['links']:
                if dst in back and dst != src:
                    self.assertIn(src, back[dst])
        for dst, srcs in back.items():
            for src in srcs:
                self.assertIn(dst, pub[src]['links'])

    def test_related_is_stable_and_excludes_self_and_drafts(self):
        pub = {s: p for s, p in POSTS.items() if not p['draft']}
        for slug in rm.MOCK_ESSAYS:
            r = lib.related(slug, pub)
            self.assertEqual(r, lib.related(slug, pub))
            self.assertNotIn(slug, [s for s, _ in r])
            self.assertFalse(set(s for s, _ in r) & set(DRAFTS))


class Accessibility(unittest.TestCase):
    TEXT = ('ink', 'text', 'muted', 'faint', 'gold', 'gold-hi', 'teal', 'coral')

    def schemes(self) -> dict[str, dict[str, str]]:
        dark = tokens(CSS.split('@media (prefers-color-scheme: light)')[0])
        light_block = CSS.split('@media (prefers-color-scheme: light)')[1].split('}')[0]
        return {'dark': dark, 'light': dark | tokens(light_block)}

    def test_text_tokens_meet_aa_on_both_grounds(self):
        for scheme, t in self.schemes().items():
            for fg in self.TEXT:
                for bg in ('bg', 'surface'):
                    ratio = lib.contrast_ratio(t[fg], t[bg])
                    self.assertGreaterEqual(ratio, 4.5, f'{scheme}: --{fg} {t[fg]} on --{bg} {t[bg]} = {ratio:.2f}')

    def test_reduced_motion_turns_motion_off(self):
        block = CSS.split('@media (prefers-reduced-motion: reduce)')[1]
        self.assertIn('animation: none', block)
        self.assertIn('transition: none', block)
        # Every animation sits inside the no-preference block.
        outside = CSS.split('@media (prefers-reduced-motion: no-preference)')[0]
        self.assertNotRegex(outside, r'animation:\s*(?!none)')

    def test_no_z_index(self):
        self.assertNotIn('z-index', CSS)

    def test_pages_declare_language_and_viewport(self):
        for name, page in PAGES.items():
            self.assertRegex(page, r'<html lang="en"', name)
            self.assertIn('name="viewport"', page, name)


if __name__ == '__main__':
    unittest.main()
