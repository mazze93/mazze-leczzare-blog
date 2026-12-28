"""editorial_v2/lib.py — pure functions for the editorial-v2 test mock.

Everything here is deterministic: no clock, no randomness, no network, sorted
iteration everywhere. The render script (render_mock.py) owns all file I/O;
this module only turns strings into strings so test_mock.py can pin it.

Sections:
  1. Frontmatter          parse_frontmatter()
  2. Hero decisions       classify_hero()      — the migration rule, in one place
  3. Sections and plates  sections_of(), map_plates(), plate_alt()
  4. Cross-references     internal_links(), backlinks(), related()
  5. Markdown → HTML      md_to_html()         — the subset these essays use
  6. Contrast             contrast_ratio()     — WCAG 2.x relative luminance
"""
from __future__ import annotations

import html
import re
from pathlib import Path

# ── 1. Frontmatter ──────────────────────────────────────────────────────────

def _scalar(raw: str):
    v = raw.strip()
    if v.startswith('#') or v == '':
        return ''
    if v[0] in '"\'' and v.endswith(v[0]) and len(v) > 1:
        return v[1:-1]
    if v.startswith('['):
        return [s.strip().strip('"\'') for s in v.strip('[]').split(',') if s.strip()]
    if v in ('true', 'false'):
        return v == 'true'
    return v.split(' #')[0].strip()


def parse_frontmatter(text: str) -> tuple[dict, str]:
    """Split a post into (frontmatter dict, body). Handles the YAML subset the
    blog uses: scalars, quoted strings, inline [a, b] lists, block `- a` lists,
    booleans, comments. Anything richer raises, so a schema change is noticed."""
    if not text.startswith('---\n'):
        raise ValueError('post has no frontmatter')
    end = text.index('\n---\n', 4)
    head, body = text[4:end], text[end + 5:]
    data: dict = {}
    key = None
    for line in head.splitlines():
        if not line.strip() or line.lstrip().startswith('#'):
            continue
        m = re.match(r'^([A-Za-z_][\w-]*):(.*)$', line)
        if m:
            key, rest = m.group(1), m.group(2)
            data[key] = _scalar(rest) if rest.strip() else []
            continue
        m = re.match(r'^\s+-\s+(.*)$', line)
        if m and key and isinstance(data.get(key), list):
            data[key].append(_scalar(m.group(1)))
            continue
        raise ValueError(f'unparsed frontmatter line: {line!r}')
    return data, body


def norm_date(raw) -> str:
    """pubDate → YYYY-MM-DD. Accepts the two forms the posts use
    (2026-09-23, "Mar 04 2026"); z.coerce.date takes both on the site."""
    v = str(raw).strip()
    if re.match(r'^\d{4}-\d{2}-\d{2}', v):
        return v[:10]
    m = re.match(r'^([A-Z][a-z]{2}) (\d{1,2}) (\d{4})$', v)
    if not m:
        raise ValueError(f'unrecognised pubDate: {v!r}')
    mon = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split().index(m.group(1)) + 1
    return f'{m.group(3)}-{mon:02d}-{int(m.group(2)):02d}'


# ── 2. Hero decisions ───────────────────────────────────────────────────────
# The one rule that replaces "every post gets a dimmed 480px banner".
#   figure  — the hero is a diagram: it moves into the text as Fig. 1, full
#             brightness, with its alt text kept and a caption slot.
#   card    — the hero is a title card that carries its own type (heroDim
#             false): shown on the index and as the share image, not on top
#             of the essay a second time.
#   cover   — a photograph: optional. Shown as a contained plate beside the
#             title on wide screens, under the title on phones. Never dimmed.
#   none    — no hero; the essay opens on type.
# The rule reads what the picture IS (the head of its alt text, or an .svg
# file), never words anywhere in the alt: "a codex dense with symbolic
# diagrams" is a photograph of a book, not a diagram. Every decision is a
# proposal in migration-plan.json until the author confirms it.
FIGURE_ALT = re.compile(r'^(an? )?([\w-]+ ){0,2}(diagram|chart|map|schematic|sketch|plate)\b', re.I)
CARD_ALT = re.compile(r'^title card\b', re.I)


DIAGRAM_ANYWHERE = re.compile(r'\b(diagram|chart|map|schematic|sketch|graph)s?\b', re.I)


def hero_confidence(fm: dict, decision: str) -> tuple[str, str]:
    """How sure the rule is, and why, so the author confirms the doubtful rows
    first. 'settled' needs no look; 'check' is the rule's best guess."""
    src = str(fm.get('heroImage') or '')
    alt = str(fm.get('heroImageAlt') or '')
    if decision == 'none':
        return 'settled', 'no hero image'
    if src.lower().endswith('.svg'):
        return 'settled', 'vector file: drawn, so a figure'
    if decision == 'figure':
        return 'check', 'alt text opens by naming a drawing'
    if DIAGRAM_ANYWHERE.search(alt):
        return 'check', 'alt mentions a diagram inside a picture of something else'
    if decision == 'card':
        return 'check', 'title card: text baked into the image'
    return 'check', 'photograph or illustration'


def classify_hero(fm: dict) -> str:
    src = str(fm.get('heroImage') or '')
    if not src:
        return 'none'
    alt = str(fm.get('heroImageAlt') or '').strip()
    if src.lower().endswith('.svg') or FIGURE_ALT.match(alt):
        return 'figure'
    if fm.get('heroDim') is False or CARD_ALT.match(alt):
        return 'card'
    return 'cover'


# ── 3. Sections and plates ──────────────────────────────────────────────────

def slugify(text: str) -> str:
    s = re.sub(r'<[^>]+>|[*_`~]', '', text).lower()
    s = re.sub(r"[’'\"]", '', s)
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def sections_of(body: str) -> list[dict]:
    """h2 headings in order, outside fenced code, numbered § 01…"""
    out, fenced = [], False
    for line in body.splitlines():
        if line.startswith('```'):
            fenced = not fenced
            continue
        if not fenced and line.startswith('## '):
            title = line[3:].strip()
            out.append({'n': len(out) + 1, 'title': title, 'id': slugify(title)})
    return out


def map_plates(slides: list[dict], sections: list[dict]) -> list[dict]:
    """Pin each carousel plate to the essay section it distils, from the
    `source` field slides.json already carries ("post §<heading>, para 2").
    §intro → before the first section (section 0); 'closing' → last section;
    the cover → 0. A source naming no known heading is an error the test
    catches, not a silent drop."""
    by_title = {s['title'].lower(): s['n'] for s in sections}
    out = []
    for i, sl in enumerate(slides, 1):
        src = str(sl.get('source', ''))
        m = re.search(r'§\s*([^,;:(]+)', src)
        if sl.get('kind') == 'cover':
            at = 0
        elif m and m.group(1).strip().lower() == 'intro':
            at = 0
        elif m:
            at = by_title.get(m.group(1).strip().lower(), -1)
        elif 'closing' in src.lower():
            at = sections[-1]['n'] if sections else 0
        else:
            at = -1
        out.append({'index': i, 'section': at, 'kind': sl.get('kind', ''),
                    'label': sl.get('label') or sl.get('title') or sl.get('headword') or '',
                    'alt': plate_alt(sl)})
    return out


def plate_alt(sl: dict) -> str:
    """Reading-order alt text from the slide's own words — never 'Slide N'."""
    parts = [sl.get(k) for k in ('label', 'headword', 'title', 'headline', 'definition', 'body', 'coda', 'callout')]
    for row in sl.get('rows') or []:
        parts.append(('Struck: ' if row.get('state') == 'struck' else '') + row.get('text', ''))
    text = '. '.join(str(p).strip().rstrip('.') for p in parts if p)
    return (text + '.') if text else ''


# ── 4. Cross-references ─────────────────────────────────────────────────────

def internal_links(body: str) -> list[str]:
    """Slugs of other essays this body links to (/blog/<slug>/ or a full URL)."""
    found = re.findall(r'(?:mazzeleczzare\.com)?/blog/([a-z0-9-]+)/?', body)
    return sorted({s for s in found if s not in ('field-notes', 'dispatches', 'artifacts')})


def backlinks(posts: dict[str, dict]) -> dict[str, list[str]]:
    """slug → sorted slugs of the published essays that link to it."""
    out: dict[str, list[str]] = {s: [] for s in posts}
    for src in sorted(posts):
        for dst in posts[src]['links']:
            if dst in out and dst != src:
                out[dst].append(src)
    return {k: sorted(set(v)) for k, v in out.items()}


LISTINGS = {
    'field-note': ('/blog/field-notes/', 'Field notes'),
    'dispatch': ('/blog/dispatches/', 'Dispatches'),
    'artifact': ('/blog/artifacts/', 'Artifacts'),
}


def project_siblings(slug: str, posts: dict[str, dict]) -> list[str]:
    """Other published essays that name the same `project:` slug, newest first
    (ties by slug). This is the constellation's own grouping (utils/nodes.ts),
    not a new graph: the apex plan's registry (burst 2) replaces the lookup,
    not the shape. No project → no siblings; tags are deliberately not used."""
    me = posts[slug]
    if not me.get('project'):
        return []
    same = [o for o in posts if o != slug and posts[o].get('project') == me['project']]
    return sorted(same, key=lambda o: (posts[o]['date'], o), reverse=True)


def end_matter_targets(slug: str, posts: dict[str, dict]) -> list[str]:
    """Every site path one essay's end matter links to: its type listing,
    its project page and its sibling essays. One function, so the reach
    count and the rendered page cannot disagree."""
    p = posts[slug]
    out = [LISTINGS.get(p['kind'], LISTINGS['field-note'])[0]]
    if p.get('project'):
        out.append(f"/project/{p['project']}/")
    out += [f'/blog/{o}/' for o in project_siblings(slug, posts)]
    return out


def reach(posts: dict[str, dict]) -> dict[str, int]:
    """Target path → how many published essay pages would link to it from
    their end matter. Measures the redesign's share of the apex plan's
    burst-3a rule (every page ≥1 inbound non-nav link)."""
    count: dict[str, int] = {}
    for slug in sorted(posts):
        for t in set(end_matter_targets(slug, posts)):
            count[t] = count.get(t, 0) + 1
    return dict(sorted(count.items()))


# ── 5. Markdown → HTML (the subset these essays use) ────────────────────────
# Content is the author's own repo text, not untrusted input: raw inline HTML
# the essays already contain (<p class="byline">, &nbsp;, <em>) passes through,
# as it does in Astro. Code is always escaped.

# Site identity comes from src/consts.ts, the repo's single source (CLAUDE.md:
# "never hardcode these inline"). Read, not copied, so a domain change reaches the mock.
_CONSTS = Path(__file__).resolve().parents[3] / 'src/consts.ts'
SITE_URL = re.search(r'export const SITE_URL = "([^"]+)"', _CONSTS.read_text(encoding='utf-8')).group(1).rstrip('/')
SITE_HOST = SITE_URL.split('://', 1)[1]


def site_href(href: str) -> str:
    """A site-root path ('/social/x.pdf') points at the live site, because the mock
    is opened from disk or a preview where '/' is not the blog. '#anchors', full URLs
    and protocol-relative '//' links are left as they are."""
    return SITE_URL + href if href.startswith('/') and not href.startswith('//') else href


def inline(s: str) -> str:
    codes: list[str] = []

    def keep(m):
        codes.append('<code>' + html.escape(m.group(1)) + '</code>')
        return f'\x00{len(codes) - 1}\x00'

    s = re.sub(r'`([^`]+)`', keep, s)
    s = re.sub(r'!\[([^\]]*)\]\(([^)]+)\)', r'<img alt="\1" src="\2">', s)
    s = re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', lambda m: f'<a href="{site_href(m.group(2))}">{m.group(1)}</a>', s)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?!\w)', r'<em>\1</em>', s)
    s = re.sub(r'(?<!\w)_(?!\s)(.+?)(?<!\s)_(?!\w)', r'<em>\1</em>', s)
    s = re.sub(r'~~(.+?)~~', r'<del>\1</del>', s)
    s = s.replace(' — ', '&#8202;—&#8202;')
    return re.sub(r'\x00(\d+)\x00', lambda m: codes[int(m.group(1))], s)


def _attrs(tag: str) -> dict:
    out = {k: v for k, v in re.findall(r'(\w+)="([^"]*)"', tag)}
    out.update({k: v for k, v in re.findall(r'(\w+)=\{(\d+)\}', tag)})
    return out


def md_to_html(body: str, ctx: dict) -> tuple[str, list[dict]]:
    """Render a post body. ctx carries:
      hero_figure  — dict(src, alt) to place as Fig. 1 after the lead, or None
      plates       — map_plates() output; plates pinned to a section render as
                     margin asides right after that section's heading
      asset        — fn(md image path) → mock-relative path
    Returns (html, figures) where figures is the numbered figure list for the
    rail; ctx['parts'] receives the SectionBreak anchors (label = the opening
    words after each break), which the rail uses when a post has under two h2s. Unknown MDX components raise, so nothing disappears silently."""
    body = re.sub(r'\{/\*.*?\*/\}', '', body, flags=re.S)
    lines = [l for l in body.splitlines() if not re.match(r'^import\s.+from\s', l)]
    out: list[str] = []
    figures: list[dict] = []
    parts: list[dict] = []
    para: list[str] = []
    sec_n = 0
    first_para_done = False
    i = 0

    has_embed = '<ArtifactEmbed' in body
    poster = ctx.get('hero_figure') if has_embed else None

    def fig(kind, src, alt, caption, link=''):
        nonlocal poster
        n = len(figures) + 1
        figures.append({'n': n, 'kind': kind, 'caption': caption or alt[:90]})
        cap = f'<figcaption><span class="fig-n">Fig. {n}</span> {inline(caption)}</figcaption>' if caption else f'<figcaption><span class="fig-n">Fig. {n}</span></figcaption>'
        if kind == 'interactive':
            # A figure-hero on a post that embeds an interactive becomes that
            # interactive's still: one picture, not the same picture twice.
            still = ''
            if poster:
                still = f'<img src="{html.escape(poster["src"])}" alt="{html.escape(poster["alt"])}" loading="lazy">'
                poster = None
            return (f'<figure class="fig fig--wide fig--interactive" id="fig-{n}">{still}<a class="fig-live" href="{html.escape(link)}">'
                    f'<span>Interactive figure</span><strong>{html.escape(alt)}</strong><em>Opens live on {SITE_HOST}</em></a>{cap}</figure>')
        return (f'<figure class="fig fig--wide" id="fig-{n}"><img src="{html.escape(src)}" alt="{html.escape(alt)}" loading="lazy">{cap}</figure>')

    def flush():
        nonlocal first_para_done
        if not para:
            return
        text = ' '.join(para).strip()
        para.clear()
        if text.startswith('<'):
            out.append(text)
            return
        cls = '' if first_para_done else ' class="lead" id="opening"'
        out.append(f'<p{cls}>{inline(text)}</p>')
        if not first_para_done:
            first_para_done = True
            if ctx.get('hero_figure') and not has_embed:
                h = ctx['hero_figure']
                out.append(fig('image', h['src'], h['alt'], h.get('caption', '')))
            out.append(plates_for(0))

    def plates_for(n):
        res = []
        for p in ctx.get('plates', []):
            if p['section'] == n and p.get('kind') != 'cover':
                res.append(f'<aside class="plate-note" aria-label="Carousel plate {p["index"]}">'
                           f'<a href="#plate-{p["index"]}"><img src="{p["src"]}" alt="{html.escape(p["alt"])}" loading="lazy">'
                           f'<span>Plate {p["index"]} of {ctx["plate_total"]} · {html.escape(p["label"])}</span></a></aside>')
        return ''.join(res)

    while i < len(lines):
        line = lines[i]
        if line.startswith('```'):
            flush()
            j = i + 1
            while j < len(lines) and not lines[j].startswith('```'):
                j += 1
            lang = line[3:].strip()
            out.append(f'<pre data-lang="{html.escape(lang)}"><code>' + html.escape('\n'.join(lines[i + 1:j])) + '</code></pre>')
            i = j + 1
            continue
        if line.startswith('<PullQuote'):
            flush()
            j = i
            while '</PullQuote>' not in lines[j]:
                j += 1
            inner = ' '.join(lines[i:j + 1])
            inner = re.sub(r'</?PullQuote[^>]*>', '', inner).strip()
            out.append(f'<blockquote class="statement"><p>{inline(inner)}</p></blockquote>')
            i = j + 1
            continue
        if line.startswith('<SectionBreak'):
            flush()
            j = i + 1
            while j < len(lines) and not lines[j].strip():
                j += 1
            label = re.sub(r'<[^>]+>|[*_`~#>]', '', lines[j] if j < len(lines) else '').split()
            parts.append({'n': len(parts) + 1, 'id': f'part-{len(parts) + 1}', 'title': ' '.join(label[:7]) + ('…' if len(label) > 7 else '')})
            out.append(f'<hr class="seam" id="part-{len(parts)}">')
            i += 1
            continue
        if line.startswith('<ArtifactEmbed'):
            flush()
            j = i
            while not lines[j].rstrip().endswith('/>'):
                j += 1
            a = _attrs(' '.join(lines[i:j + 1]))
            out.append(fig('interactive', '', a.get('title', ''), a.get('caption', ''),
                           site_href(a.get('fullscreenHref', a.get('src', '')))))
            i = j + 1
            continue
        if re.match(r'^<[A-Z]', line):
            raise ValueError(f'unknown MDX component: {line.strip()[:60]}')
        if line.startswith('<figure'):
            flush()
            j = i
            while '</figure>' not in lines[j]:
                j += 1
            block = ' '.join(lines[i:j + 1])
            img = _attrs(re.search(r'<img[^>]*>', block).group(0))
            capm = re.search(r'<figcaption>(.*?)</figcaption>', block)
            out.append(fig('image', ctx['asset'](img['src']), img.get('alt', ''), capm.group(1) if capm else ''))
            i = j + 1
            continue
        m = re.match(r'^!\[([^\]]*)\]\(([^)]+)\)\s*$', line)
        if m:
            flush()
            out.append(fig('image', ctx['asset'](m.group(2)), m.group(1), ''))
            i += 1
            continue
        if line.startswith('## '):
            flush()
            sec_n += 1
            t = line[3:].strip()
            out.append(f'<h2 id="{slugify(t)}"><span class="sec-n">§ {sec_n:02d}</span>{inline(t)}</h2>' + plates_for(sec_n))
            i += 1
            continue
        if line.startswith('### '):
            flush()
            out.append(f'<h3>{inline(line[4:].strip())}</h3>')
            i += 1
            continue
        if line.startswith('>'):
            flush()
            j, buf = i, []
            while j < len(lines) and lines[j].startswith('>'):
                buf.append(lines[j][1:].strip())
                j += 1
            out.append('<blockquote><p>' + '<br>'.join(inline(b) for b in buf if b) + '</p></blockquote>')
            i = j
            continue
        if re.match(r'^\s*([-*]|\d+\.)\s+', line):
            flush()
            ordered = bool(re.match(r'^\s*\d+\.', line))
            j, items = i, []
            while j < len(lines) and re.match(r'^\s*([-*]|\d+\.)\s+', lines[j]):
                items.append(re.sub(r'^\s*([-*]|\d+\.)\s+', '', lines[j]))
                j += 1
            tag = 'ol' if ordered else 'ul'
            out.append(f'<{tag}>' + ''.join(f'<li>{inline(x)}</li>' for x in items) + f'</{tag}>')
            i = j
            continue
        if line.startswith('|'):
            flush()
            j, rows = i, []
            while j < len(lines) and lines[j].startswith('|'):
                if not re.match(r'^\|[\s:|-]+\|$', lines[j].strip()):
                    rows.append([c.strip() for c in lines[j].strip().strip('|').split('|')])
                j += 1
            head = ''.join(f'<th>{inline(c)}</th>' for c in rows[0])
            rest = ''.join('<tr>' + ''.join(f'<td>{inline(c)}</td>' for c in r) + '</tr>' for r in rows[1:])
            out.append(f'<div class="scroll"><table><thead><tr>{head}</tr></thead><tbody>{rest}</tbody></table></div>')
            i = j
            continue
        if line.strip() == '---':
            flush()
            out.append('<hr class="seam">')
            i += 1
            continue
        if not line.strip():
            flush()
            i += 1
            continue
        para.append(line.strip())
        i += 1
    flush()
    ctx['parts'] = parts
    return '\n'.join(out), figures


# ── 6. Contrast ─────────────────────────────────────────────────────────────

def _lum(hexv: str) -> float:
    h = hexv.lstrip('#')
    rgb = [int(h[k:k + 2], 16) / 255 for k in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def contrast_ratio(fg: str, bg: str) -> float:
    a, b = sorted((_lum(fg), _lum(bg)), reverse=True)
    return (a + 0.05) / (b + 0.05)
