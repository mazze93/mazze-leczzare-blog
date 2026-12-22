"""test_mock.py — the gate the editorial-v2 mock must pass before any live change.

    python3 -I scripts/design/editorial_v2/test_mock.py -v     # from the repo root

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

    def test_only_the_author_confirms(self):
        # A row is confirmed exactly when the author's hero-placement.json names it,
        # and then shows the author's choice; the script never confirms on its own.
        choices = rm.load_placements()
        for r in self.ROWS:
            if r['slug'] in choices:
                self.assertIs(r['author_confirmed'], True, r['slug'])
                self.assertEqual(r['decision'], choices[r['slug']], r['slug'])
            else:
                self.assertIsNone(r['author_confirmed'], r['slug'])
                self.assertEqual(r['decision'], r['proposed_by_rule'], r['slug'])

    def test_the_case_that_started_this_is_inline(self):
        # His words: "it is a diagram and should be included inline".
        # #274 (2026-12-17) moved it into the body by hand, so the post now has
        # no hero at all; the diagram must be an inline image, not a banner.
        row = next(r for r in self.ROWS if r['slug'] == 'environment-started-thinking')
        self.assertIsNone(row['hero'])
        self.assertEqual(row['proposed_by_rule'], 'none')
        self.assertRegex(POSTS['environment-started-thinking']['body'], r'!\[[^\]]*\]\(|<img ')

    def test_pictures_that_only_contain_a_diagram_stay_covers(self):
        for slug in ('the-tree-we-didnt-mean-to-build', 'we-all-float-on'):
            row = next(r for r in self.ROWS if r['slug'] == slug)
            self.assertEqual((row['proposed_by_rule'], row['confidence']), ('cover', 'check'), slug)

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

    def test_siblings_share_the_project_and_exclude_self_and_drafts(self):
        pub = {s: p for s, p in POSTS.items() if not p['draft']}
        for slug, p in pub.items():
            sib = lib.project_siblings(slug, pub)
            self.assertNotIn(slug, sib)
            self.assertFalse(set(sib) & set(DRAFTS), slug)
            for o in sib:
                self.assertEqual(pub[o]['project'], p['project'], f'{slug} → {o}')
            if not p['project']:
                self.assertEqual(sib, [], f'{slug}: no project, so no siblings (tags are not a graph)')

    def test_every_essay_links_its_type_listing_and_project(self):
        pub = {s: p for s, p in POSTS.items() if not p['draft']}
        for slug, p in pub.items():
            targets = lib.end_matter_targets(slug, pub)
            self.assertIn(lib.LISTINGS[p['kind']][0], targets, slug)
            if p['project']:
                self.assertIn(f"/project/{p['project']}/", targets, slug)

    def test_reach_counts_every_listing_page(self):
        # The apex audit (2026-11-13) found each listing with 1 inbound link.
        pub = {s: p for s, p in POSTS.items() if not p['draft']}
        reach = lib.reach(pub)
        for kind, (path, _) in lib.LISTINGS.items():
            n = sum(1 for p in pub.values() if p['kind'] == kind)
            self.assertEqual(reach.get(path, 0), n, path)
        self.assertEqual(json.loads(FILES['reach.json'])['reach'], reach)

    def test_rendered_end_matter_matches_the_targets(self):
        pub = {s: p for s, p in POSTS.items() if not p['draft']}
        for slug in rm.MOCK_ESSAYS:
            page = PAGES[f'{slug}.html']
            end = page[page.index('id="xref"'):]
            for t in lib.end_matter_targets(slug, pub):
                local = t.removeprefix('/blog/').rstrip('/') + '.html'
                self.assertTrue(f'href="{lib.SITE_URL}{t}"' in end or f'href="{local}"' in end, f'{slug}: {t}')

    def test_no_empty_sections_are_rendered(self):
        for name, page in PAGES.items():
            self.assertNotIn('class="empty"', page, name)
            self.assertNotRegex(page, r'<ul>\s*</ul>', name)


class Review(unittest.TestCase):
    """Guards for what the 2026-12-17 self-review found in 0.1.0."""

    def test_mock_includes_a_plain_essay(self):
        def plain(slug):
            p = POSTS[slug]
            return not p['hero'] and slug not in DECKS and not p['project'] and '<PullQuote' not in p['body']
        self.assertTrue(any(plain(s) for s in rm.MOCK_ESSAYS), 'mock shows only best cases')

    def test_nothing_between_title_and_first_paragraph_but_contents(self):
        for slug in rm.MOCK_ESSAYS:
            page = PAGES[f'{slug}.html']
            head = page[page.index('</header>', page.index('class="masthead')):page.index('id="opening"')]
            self.assertNotIn('class="plates"', head, slug)
            self.assertNotIn('<img', head.split('<div class="prose">')[0], slug)

    def test_plates_strip_comes_after_the_prose(self):
        for slug in rm.MOCK_ESSAYS:
            page = PAGES[f'{slug}.html']
            if 'class="plates"' in page:
                self.assertGreater(page.index('class="plates"'), page.index('class="prose"'), slug)

    def test_wide_layout_has_two_tracks_and_no_margin_column(self):
        wide = CSS.split('@media (min-width: 1100px)')[1]
        cols = re.search(r'\.essay \{[^}]*grid-template-columns:\s*([^;]+);', wide).group(1)
        self.assertEqual(len(re.findall(r'var\(--rail\)|minmax\(', cols)), 2, cols)
        self.assertNotIn('--margin', CSS)


class CodeReview(unittest.TestCase):
    """Guards for the five review findings on PR 275 (2026-12-21)."""

    def test_site_identity_comes_from_consts(self):
        consts = (rm.ROOT / 'src/consts.ts').read_text(encoding='utf-8')
        self.assertIn(f'export const SITE_URL = "{lib.SITE_URL}"', consts)
        sources = [HERE / 'lib.py', HERE / 'render_mock.py', rm.TPL / 'essay.html', rm.TPL / 'front.html']
        for f in sources:
            self.assertNotIn(lib.SITE_URL, f.read_text(encoding='utf-8'), f.name)

    def test_root_relative_links_point_at_the_live_site(self):
        out = lib.inline('[a](/social/x.pdf) [b](#part-2) [c](//cdn.example/z) [d](https://example.org/)')
        self.assertIn(f'href="{lib.SITE_URL}/social/x.pdf"', out)
        self.assertIn('href="#part-2"', out)
        self.assertIn('href="//cdn.example/z"', out)
        self.assertIn('href="https://example.org/"', out)
        for page in PAGES.values():
            self.assertEqual(re.findall(r'href="/(?!/)', page), [], 'a site-root link survives in the mock')

    def test_statement_is_not_overridden_by_the_ordinary_quote(self):
        self.assertIn('.prose blockquote:not(.statement) {', CSS)
        self.assertNotRegex(CSS, r'\.prose blockquote\s*\{')

    def test_author_choice_survives_a_rebuild(self):
        posts = rm.load_posts()
        slug = 'the-break-is-the-record'
        rule = posts[slug]['decision']
        choice = 'cover' if rule != 'cover' else 'figure'
        rm.apply_placements(posts, {slug: choice})
        row = next(r for r in rm.migration_plan(posts, DECKS, {slug: choice}) if r['slug'] == slug)
        self.assertEqual((row['decision'], row['proposed_by_rule'], row['author_confirmed']), (choice, rule, True))
        other = next(r for r in rm.migration_plan(posts, DECKS, {slug: choice}) if r['slug'] != slug)
        self.assertIsNone(other['author_confirmed'])

    def test_bad_placement_file_is_refused(self):
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / 'hero-placement.json'
            f.write_text('{"choices": {"x": "banner"}}', encoding='utf-8')
            with self.assertRaises(ValueError):
                rm.load_placements(f)
        with self.assertRaises(ValueError):
            rm.apply_placements(rm.load_posts(), {'no-such-post': 'cover'})

    def test_check_sees_edited_and_missing_images(self):
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            src = Path(d) / 'x.svg'
            src.write_text('<svg/>', encoding='utf-8')
            a = rm.Assets(dry=True)
            a.image(src, 'x', 0)
            before = dict(a.sources)
            src.write_text('<svg><g/></svg>', encoding='utf-8')
            a.image(src, 'x', 0)
            self.assertNotEqual(before, a.sources, 'an image edited in place goes unseen')
            self.assertEqual(rm.missing_assets(FILES, Path(d)), list(json.loads(FILES['manifest.json'])['assets']))
        self.assertEqual(rm.missing_assets(FILES), [], 'run render_mock.py: an image is missing from mock/assets')
        for sha in json.loads(FILES['manifest.json'])['assets'].values():
            self.assertRegex(sha, r'^[0-9a-f]{64}$')


class PhoneReading(unittest.TestCase):
    """Guards for Mazze's phone screenshot (2026-12-21): plates were thumbnails."""

    def test_plates_stack_full_width_on_phones(self):
        # The unindented rule is the base (phone) one; the strip lives in a media query.
        ol = re.search(r'^\.plates ol \{([^}]*)\}', CSS, re.M).group(1)
        self.assertIn('display: grid', ol)
        self.assertNotIn('overflow-x', ol)
        self.assertRegex(CSS, r'\.plates-head \{[^}]*flex-wrap: wrap')
        # The <img> carries width="216"; max-width alone would leave it at 216px.
        self.assertRegex(CSS, r'(?m)^\.plates li img \{[^}]*width: 100%')
        # height: auto comes from the base img rule, so the 270 attribute never crops it.
        self.assertRegex(CSS, r'(?m)^img \{[^}]*height: auto')

    def test_phone_contents_links_meet_tap_floor(self):
        self.assertRegex(CSS, r'(?m)^\.rail-mobile li a \{[^}]*min-height: 44px')

    def test_every_plate_opens_full_size(self):
        for slug in rm.MOCK_ESSAYS:
            page = PAGES[f'{slug}.html']
            n = page.count('<li id="plate-')
            self.assertEqual(page.count('class="plate-full"'), n, slug)
            for src in re.findall(r'class="plate-full" href="([^"]+)"', page):
                self.assertTrue((rm.OUT / src).exists(), src)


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
