"""render_mock.py — build the editorial-v2 test mock from the real blog content.

    python3 -I scripts/design/editorial_v2/render_mock.py            # from the repo root
    python3 -I scripts/design/editorial_v2/render_mock.py --check    # rebuild in memory, fail if mock/ differs

Reads (never writes): src/content/blog/*, docs/social/*/slides.json, src/consts.ts (SITE_URL),
docs/design/editorial-v2/hero-placement.json (the author's hero choices),
src/assets/images/blog/*, public/social/*, docs/design/editorial-v2/templates/*.
Writes only: docs/design/editorial-v2/mock/ (pages, css, assets, inventory.json,
migration-plan.json, manifest.json). The live site is untouched.

Deterministic: same inputs → byte-identical text outputs (manifest.json lists
their SHA-256). Image thumbnails need Pillow; without it the mock still builds,
cards go text-only, and manifest.json says so.
"""
from __future__ import annotations

import hashlib
import html
import json
import re
import shutil
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lib  # noqa: E402

ROOT = Path(__file__).resolve().parents[3]
BLOG = ROOT / 'src/content/blog'
SOCIAL = ROOT / 'docs/social'
TPL = ROOT / 'docs/design/editorial-v2/templates'
OUT = ROOT / 'docs/design/editorial-v2/mock'
VERSION = '0.2.2'
PLACEMENT = ROOT / 'docs/design/editorial-v2/hero-placement.json'

# The essays rendered in full. Chosen to cover every case the redesign changes,
# AND the case most readers get (0.2.0: 0.1.0 showed only the two richest):
#   the-break-is-the-record — diagram hero (→ figure), interactive embed, carousel deck,
#                              no project (end matter is the type listing alone)
#   a-fortress-that-forgets — photo hero (→ optional cover), statement quotes, inline photo,
#                              section breaks, code, struck corrections, 4 sibling essays
#   content-strategy-community-practice — the plain case: no hero, no deck, no pull quote,
#                              no project. test_mock.py fails if no plain essay is in this set.
MOCK_ESSAYS = ('the-break-is-the-record', 'a-fortress-that-forgets', 'content-strategy-community-practice')
KIND = {'field-note': 'Field note', 'dispatch': 'Architecture note', 'artifact': 'Working artifact'}

try:
    from PIL import Image  # type: ignore
except ImportError:  # pragma: no cover - depends on the machine
    Image = None


# ── Loading ──────────────────────────────────────────────────────────────────

def load_posts() -> dict[str, dict]:
    posts = {}
    for f in sorted(BLOG.glob('*.md*')):
        fm, body = lib.parse_frontmatter(f.read_text(encoding='utf-8'))
        slug = f.name.rsplit('.', 1)[0]
        posts[slug] = {
            'slug': slug, 'file': f'src/content/blog/{f.name}', 'fm': fm, 'body': body,
            'draft': fm.get('draft') is True,
            'title': str(fm.get('title', slug)), 'description': str(fm.get('description', '')),
            'subtitle': str(fm.get('subtitle', '')), 'date': lib.norm_date(fm.get('pubDate', '')),
            'tags': [str(t) for t in (fm.get('tags') or [])], 'project': str(fm.get('project') or ''),
            'kind': str(fm.get('contentType') or 'field-note'), 'category': str(fm.get('category') or ''),
            'reading': str(fm.get('readingTime') or ''), 'hero': str(fm.get('heroImage') or ''),
            'hero_alt': str(fm.get('heroImageAlt') or ''), 'decision': lib.classify_hero(fm), 'confidence': lib.hero_confidence(fm, lib.classify_hero(fm)),
            'links': lib.internal_links(body), 'sections': lib.sections_of(body),
        }
    return posts


def load_decks() -> dict[str, dict]:
    return {p.parent.name: json.loads(p.read_text(encoding='utf-8')) for p in sorted(SOCIAL.glob('*/slides.json'))}


# ── Assets ──────────────────────────────────────────────────────────────────

class Assets:
    """Copies or resizes images into mock/assets/ and remembers what it wrote."""

    def __init__(self, dry: bool):
        self.dry, self.written = dry, []
        self.sources: dict[str, str] = {}  # output path → SHA-256 of its source image

    def image(self, src: Path, name: str, width: int) -> str | None:
        # Hashing the source in dry runs too means --check sees an image edited in place.
        src_sha = hashlib.sha256(src.read_bytes()).hexdigest()
        if src.suffix == '.svg':
            dst = f'assets/{name}.svg'
            if not self.dry:
                shutil.copyfile(src, OUT / dst)
        elif src.suffix == '.webp' and width == 0:
            dst = f'assets/{name}.webp'
            if not self.dry:
                shutil.copyfile(src, OUT / dst)
        else:
            if Image is None:
                return None
            dst = f'assets/{name}.webp'
            if not self.dry:
                with Image.open(src) as im:
                    im = im.convert('RGB')
                    if im.width > width:
                        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
                    im.save(OUT / dst, 'WEBP', quality=78, method=6)
        self.written.append(dst)
        self.sources[dst] = src_sha
        return dst

    def hero(self, post: dict, width: int) -> str | None:
        if not post['hero']:
            return None
        return self.image((BLOG / post['hero']).resolve(), f"{post['slug']}-hero-{width}", width)


# ── Pieces ──────────────────────────────────────────────────────────────────

def fmt_date(iso: str) -> str:
    d = date.fromisoformat(iso)
    return f'{d.day} {d:%b %Y}'


def esc(s: str) -> str:
    return html.escape(s, quote=True)


def plates_block(deck: dict | None, plates: list[dict]) -> str:
    """The whole deck, after the essay. Each plate also sits beside its own
    section (lib.md_to_html → plate-note), so this strip is the recap, not the
    entrance: nothing stands between the title and the first paragraph."""
    if not deck:
        return ''
    items = ''.join(
        f'<li id="plate-{p["index"]}"><a href="#{p["anchor"]}"><img src="{p["src"]}" alt="{esc(p["alt"])}" loading="lazy" width="216" height="270">'
        f'{p["index"]} · {esc(p["label"])}</a>'
        f'<a class="plate-full" href="{p["src"]}">Plate {p["index"]} full size</a></li>' for p in plates)
    return (f'<section class="plates" aria-label="The argument in {len(plates)} plates"><div class="plates-head">'
            f'<h2>The argument in {len(plates)} plates</h2><span class="meta">Each plate returns to the section it distils · '
            f'<a href="{lib.SITE_URL}/social/{deck["slug"]}.pdf">PDF</a></span></div><ol>{items}</ol></section>')


def rail_block(post: dict, figures: list[dict], plates: list[dict], parts: list[dict]) -> tuple[str, str]:
    # Fewer than two headings: the essay is divided by section breaks, so the
    # rail lists those, labelled by their opening words, then any heading.
    use_parts = len(post['sections']) < 2 and parts
    marks = [(p['id'], f'Part {p["n"]}', esc(p['title'])) for p in parts] if use_parts else []
    marks += [(s['id'], f'§ {s["n"]:02d}', lib.inline(s['title'])) for s in post['sections']]
    secs = ''.join(f'<li><a href="#{a}"><small>{n}</small>{t}</a></li>' for a, n, t in marks)
    out = f'<h2>In this essay</h2><ol>{secs}</ol>'
    if figures:
        out += '<h2>Figures</h2><ol>' + ''.join(f'<li><a href="#fig-{f["n"]}"><small>Fig. {f["n"]}</small>{esc(f["caption"][:70])}</a></li>' for f in figures) + '</ol>'
    if plates:
        out += '<h2>Plates</h2><ol>' + ''.join(f'<li><a href="#plate-{p["index"]}"><small>{p["index"]}</small>{esc(p["label"])}</a></li>' for p in plates) + '</ol>'
    out += '<h2>Around it</h2><ol><li><a href="#xref">Where this essay sits</a></li></ol>'
    summary = f'Contents · {len(marks)} parts' + (f' · {len(figures)} figures' if figures else '') + (f' · {len(plates)} plates' if plates else '')
    return out, summary


def xref_block(slug: str, posts: dict, back: dict, deck: dict | None, rendered: set[str]) -> str:
    """End matter from data that exists: the type listing (every essay), the
    project page and sibling essays (essays with `project:`), the essays that
    link here (only when there are any), the plates and the live page.
    The listing, project and sibling links are lib.end_matter_targets, the list
    reach.json counts; "More …" adds the three newest essays of the same type.
    A section with nothing in it is left out, never shown empty."""
    def href(path):
        s = path.removeprefix('/blog/').rstrip('/')
        return f'{s}.html' if s in rendered else f'{lib.SITE_URL}{path}'

    p = posts[slug]
    listing, listing_name = lib.LISTINGS.get(p['kind'], lib.LISTINGS['field-note'])
    blocks = []
    if p['project']:
        sib = lib.project_siblings(slug, posts)
        rows = ''.join(f'<li><a href="{href(f"/blog/{o}/")}">{esc(posts[o]["title"])}</a><span class="meta">{esc(KIND.get(posts[o]["kind"], ""))} · {fmt_date(posts[o]["date"])}</span></li>' for o in sib)
        blocks.append(f'<div><h2>Part of <a href="{lib.SITE_URL}/project/{esc(p["project"])}/">{esc(p["project"].replace("-", " "))}</a></h2>'
                      f'<ul>{rows or "<li><span class=meta>The only essay in this project so far; the project page gathers the rest of its work.</span></li>"}</ul></div>')
    if back.get(slug):
        rows = ''.join(f'<li><a href="{href(f"/blog/{o}/")}">{esc(posts[o]["title"])}</a></li>' for o in back[slug])
        blocks.append(f'<div><h2>Cited by</h2><ul>{rows}</ul></div>')
    more = [o for o in sorted(posts, key=lambda o: (posts[o]['date'], o), reverse=True) if o != slug and posts[o]['kind'] == p['kind']][:3]
    rows = ''.join(f'<li><a href="{href(f"/blog/{o}/")}">{esc(posts[o]["title"])}</a><span class="meta">{fmt_date(posts[o]["date"])}</span></li>' for o in more)
    blocks.append(f'<div><h2>More <a href="{lib.SITE_URL}{listing}">{esc(listing_name.lower())}</a></h2><ul>{rows}</ul></div>')
    other = '<li><a href="#plate-1">The plates above</a><span class="meta">the argument, distilled</span></li>' if deck else ''
    other += f'<li><a href="{lib.SITE_URL}/blog/{slug}/">This essay on the live site</a><span class="meta">current layout, for comparison</span></li>'
    blocks.append(f'<div><h2>Read it another way</h2><ul>{other}</ul></div>')
    return ''.join(blocks)


def render_essay(post: dict, posts: dict, back: dict, decks: dict, assets: Assets) -> str:
    slug = post['slug']
    deck = decks.get(slug)
    plates = []
    if deck:
        for p in lib.map_plates(deck['slides'], post['sections']):
            p['src'] = assets.image(ROOT / f'public/social/{slug}/{p["index"]:02d}.webp', f'{slug}-plate-{p["index"]:02d}', 0)
            p['anchor'] = next((s['id'] for s in post['sections'] if s['n'] == p['section']), 'opening') if p['section'] > 0 else 'opening'
            plates.append(p)
    hero_src = assets.hero(post, 1400) if post['decision'] in ('figure', 'cover') else None
    hero_fig = {'src': hero_src, 'alt': post['hero_alt'] or post['title']} if post['decision'] == 'figure' and hero_src else None

    def asset(path: str) -> str:
        if path.startswith('/'):
            src = ROOT / 'public' / path.lstrip('/')
        else:
            src = (BLOG / path).resolve()
        return assets.image(src, f'{slug}-{src.stem}', 1400) or path

    ctx = {'hero_figure': hero_fig, 'plates': plates, 'plate_total': len(plates), 'asset': asset}
    body, figures = lib.md_to_html(post['body'], ctx)
    rail, summary = rail_block(post, figures, plates, ctx['parts'])
    cover = ''
    if post['decision'] == 'cover' and hero_src:
        cover = f'<figure class="cover"><img src="{hero_src}" alt="{esc(post["hero_alt"])}" width="1400" height="1050"><figcaption class="meta">Cover · optional</figcaption></figure>'
    kicker = ''.join(f'<span>{esc(x)}</span>' for x in (post['category'], post['reading'], fmt_date(post['date'])) if x)
    fill = {
        'title': esc(post['title']), 'source': post['file'], 'kind': f'<a href="{lib.SITE_URL}{lib.LISTINGS.get(post["kind"], lib.LISTINGS["field-note"])[0]}">{esc(KIND.get(post["kind"], post["kind"]))}</a>', 'kicker': kicker,
        'dek': f'<p class="dek">{esc(post["subtitle"] or post["description"])}</p>',
        'cover': cover, 'mast_class': '' if cover else ' no-cover', 'plates': plates_block(deck, plates),
        'rail': rail, 'rail_summary': summary, 'body': body,
        'xref': xref_block(slug, posts, back, deck, set(MOCK_ESSAYS)),
    }
    return fill_template('essay.html', fill)


def render_front(posts: dict, decks: dict, assets: Assets) -> str:
    """Front-page mock. PARKED: the apex navigation plan (docs, Nov 14) decides in
    burst 1 whether the index lives at /writing or /blog, so this is kept for
    reference and not proposed for building. The template carries a visible notice."""
    pub = sorted((p for p in posts.values() if not p['draft']), key=lambda p: (p['date'], p['slug']), reverse=True)

    def href(p):
        return f'{p["slug"]}.html' if p['slug'] in MOCK_ESSAYS else f'{lib.SITE_URL}/blog/{p["slug"]}/'

    def badges(p):
        b = [KIND.get(p['kind'], p['kind'])]
        if p['slug'] in decks:
            b.append(f'{len(decks[p["slug"]]["slides"])} plates')
        if p['decision'] == 'figure':
            b.append('diagram')
        return ''.join(f'<span class="badge{" badge--plates" if "plates" in x else ""}">{esc(x)}</span>' for x in b)

    lead = pub[0]
    lead_img = assets.hero(lead, 1200) if lead['hero'] else None
    lead_html = (f'<article class="lead-story"><a href="{href(lead)}">' + (f'<img src="{lead_img}" alt="{esc(lead["hero_alt"])}">' if lead_img else '')
                 + f'<p class="kicker"><span class="type">Latest</span><span>{fmt_date(lead["date"])}</span></p>'
                 f'<h2>{esc(lead["title"])}</h2><p>{esc(lead["subtitle"] or lead["description"])}</p></a><div class="badges">{badges(lead)}</div></article>')
    cols = []
    for kind in ('field-note', 'dispatch', 'artifact'):
        items = [p for p in pub[1:] if p['kind'] == kind]
        if not items:
            continue
        rows = []
        for p in items:
            thumb = assets.hero(p, 320) if p['hero'] else None
            img = f'<img src="{thumb}" alt="" class="thumb" width="152" height="152" loading="lazy">' if thumb else ''
            rows.append(f'<article class="entry{"" if img else " no-img"}"><div><a href="{href(p)}"><p class="meta">{fmt_date(p["date"])}</p>'
                        f'<h3>{esc(p["title"])}</h3></a><p>{esc((p["subtitle"] or p["description"])[:150])}</p><div class="badges">{badges(p)}</div></div>{img}</article>')
        cols.append(f'<section class="col" aria-label="{esc(KIND[kind])}s"><h2>{esc(KIND[kind])}s</h2>{"".join(rows)}</section>')
    shelf_items = []
    for slug, deck in sorted(decks.items()):
        src = assets.image(ROOT / f'public/social/{slug}/01.webp', f'{slug}-plate-01', 0)
        target = f'{slug}.html#plate-1' if slug in MOCK_ESSAYS else f'{lib.SITE_URL}/blog/{slug}/'
        shelf_items.append(f'<li><a href="{target}"><img src="{src}" alt="{esc(lib.plate_alt(deck["slides"][0]))}" width="128" height="160" loading="lazy">'
                           f'{esc(deck["title"])} · {len(deck["slides"])} plates</a></li>')
    shelf = f'<section class="shelf col" aria-label="Carousels"><h2>Carousels</h2><ol>{"".join(shelf_items)}</ol></section>'
    tags: dict[str, int] = {}
    for p in pub:
        for t in p['tags']:
            tags[t.lower()] = tags.get(t.lower(), 0) + 1
    tag_items = ''.join(f'<li><a href="{lib.SITE_URL}/blog/">{esc(t)}</a> <small>{n}</small></li>'
                        for t, n in sorted(tags.items(), key=lambda kv: (-kv[1], kv[0])) if n > 1)
    tag_html = f'<section class="tags col" aria-label="Index"><h2>Index of recurring subjects</h2><ul class="index-list">{tag_items}</ul></section>'
    return fill_template('front.html', {
        'issue_line': f'{len(pub)} pieces · latest {fmt_date(lead["date"])}',
        'lead': lead_html, 'columns': ''.join(cols), 'shelf': shelf, 'tags': tag_html,
    })


def fill_template(name: str, fill: dict) -> str:
    """One pass over the template's own {{slots}}: inserted content is never
    rescanned, so an essay that contains '{{' (a CI snippet) stays as written."""
    tpl = (TPL / name).read_text(encoding='utf-8')
    fill = {'site': html.escape(lib.SITE_URL), **fill}  # site identity from src/consts.ts, never a literal
    slots = set(re.findall(r'\{\{([a-z_]+)\}\}', tpl))
    missing, extra = slots - set(fill), set(fill) - slots - {'site'}
    if missing or extra:
        raise ValueError(f'{name}: missing {sorted(missing)} extra {sorted(extra)}')
    return re.sub(r'\{\{([a-z_]+)\}\}', lambda m: fill[m.group(1)], tpl)


# ── Records ─────────────────────────────────────────────────────────────────

PLACEMENTS = ('figure', 'cover', 'card', 'none')


def load_placements(path: Path = PLACEMENT) -> dict[str, str]:
    """The author's hero choices, kept in their own file so a rebuild never erases
    them (mock/ is generated; this file is hand-edited and only read here)."""
    if not path.exists():
        return {}
    choices = json.loads(path.read_text(encoding='utf-8')).get('choices', {})
    bad = {s: c for s, c in choices.items() if c not in PLACEMENTS}
    if bad:
        raise ValueError(f'{path.name}: unknown placement {bad}; use one of {PLACEMENTS}')
    return dict(choices)


def apply_placements(posts: dict, choices: dict[str, str]) -> None:
    """Side effect: sets posts[slug]['decision'] to the author's choice, keeping the
    rule's guess as 'proposed', so pages and the plan both follow the author."""
    unknown = sorted(set(choices) - set(posts))
    if unknown:
        raise ValueError(f'hero-placement.json names posts that do not exist: {unknown}')
    for slug, p in posts.items():
        p['proposed'] = p['decision']
        if slug in choices:
            p['decision'] = choices[slug]


def migration_plan(posts: dict, decks: dict, choices: dict[str, str] | None = None) -> list[dict]:
    """One row per post: what the new layout does with its hero, its deck and
    its 'Shareable version' line. A plan, not an edit — nothing here touches a post.
    A row is confirmed only by the author's own file (hero-placement.json)."""
    choices = choices or {}
    rows = []
    for slug in sorted(posts):
        p = posts[slug]
        has_share_line = '**Shareable version:**' in p['body']
        rows.append({
            'slug': slug, 'draft': p['draft'], 'hero': p['hero'] or None, 'decision': p['decision'],
            'proposed_by_rule': p.get('proposed', p['decision']),
            'confidence': p['confidence'][0], 'why': p['confidence'][1],
            'author_confirmed': True if slug in choices else None,  # the live build refuses unconfirmed rows
            'frontmatter_change': {
                'figure': 'add heroPlacement: figure (+ heroCaption) — hero renders as Fig. 1, full brightness',
                'cover': 'add heroPlacement: cover — optional plate beside the title, never dimmed',
                'card': 'add heroPlacement: card — index and share image only',
                'none': 'none',
            }[p['decision']],
            'deck': slug in decks,
            'share_line': 'author decides: keep, or let the plates header carry it' if has_share_line and slug in decks else None,
            'sections': len(p['sections']), 'links_out': p['links'],
        })
    return rows


def build(dry: bool) -> dict[str, str]:
    posts = load_posts()
    decks = load_decks()
    choices = load_placements()
    apply_placements(posts, choices)
    published = {s: p for s, p in posts.items() if not p['draft']}
    back = lib.backlinks(published)
    if not dry:
        if OUT.exists():
            shutil.rmtree(OUT / 'assets', ignore_errors=True)
        (OUT / 'assets').mkdir(parents=True, exist_ok=True)
    assets = Assets(dry)
    files = {s + '.html': render_essay(published[s], published, back, decks, assets) for s in MOCK_ESSAYS}
    files['front.html'] = render_front(posts, decks, assets)
    files['editorial.css'] = (TPL / 'editorial.css').read_text(encoding='utf-8')
    inv = {s: {k: p[k] for k in ('title', 'date', 'kind', 'decision', 'hero', 'tags', 'project', 'links', 'draft')}
           | {'sections': [x['title'] for x in p['sections']], 'deck': s in decks, 'backlinks': back.get(s, []),
              'siblings': lib.project_siblings(s, published) if s in published else []}
           for s, p in sorted(posts.items())}
    files['inventory.json'] = json.dumps({'version': VERSION, 'posts': inv}, indent=2, ensure_ascii=False) + '\n'
    files['reach.json'] = json.dumps({'version': VERSION, 'note': 'path → published essays whose end matter links to it (lib.reach)',
                                      'reach': lib.reach(published)}, indent=2) + '\n'
    files['migration-plan.json'] = json.dumps({'version': VERSION, 'rows': migration_plan(posts, decks, choices)}, indent=2, ensure_ascii=False) + '\n'
    manifest = {'version': VERSION, 'pillow': Image is not None,
                'text_sha256': {k: hashlib.sha256(v.encode()).hexdigest() for k, v in sorted(files.items())},
                'assets': dict(sorted(assets.sources.items()))}
    files['manifest.json'] = json.dumps(manifest, indent=2) + '\n'
    return files


def missing_assets(files: dict[str, str], out: Path = OUT) -> list[str]:
    """Images the manifest lists that are not on disk. Source edits are caught by
    the manifest's source hashes; this catches a deleted or never-written output."""
    return [a for a in json.loads(files['manifest.json'])['assets'] if not (out / a).exists()]


def main() -> int:
    check = '--check' in sys.argv
    files = build(dry=check)
    if check:
        bad = [k for k, v in files.items() if not (OUT / k).exists() or (OUT / k).read_text(encoding='utf-8') != v]
        bad += missing_assets(files)
        print('mock up to date' if not bad else f'mock differs: {bad}')
        return 1 if bad else 0
    for k, v in files.items():
        (OUT / k).write_text(v, encoding='utf-8')
    print(f'wrote {len(files)} text files and {len(json.loads(files["manifest.json"])["assets"])} assets to {OUT.relative_to(ROOT)}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
