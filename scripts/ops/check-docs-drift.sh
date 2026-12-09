#!/usr/bin/env bash
# check-docs-drift.sh
# Compares documented items in CLAUDE.md against actual filesystem state.
# Run manually or wire into CI / a pre-push hook.
# Exit 0 = clean. Exit 1 = drift detected.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
CLAUDE_MD="$REPO_ROOT/CLAUDE.md"
ERRORS=0

red()   { printf '\033[0;31m%s\033[0m\n' "$*"; }
green() { printf '\033[0;32m%s\033[0m\n' "$*"; }
warn()  { printf '\033[0;33m%s\033[0m\n' "$*"; }
info()  { printf '\033[0;36m%s\033[0m\n' "$*"; }

fail() { red "  ✗ $*"; ERRORS=$((ERRORS + 1)); }
pass() { green "  ✓ $*"; }

echo ""
info "=== CLAUDE.md drift check ==="
echo ""

# ── 1. Pages ──────────────────────────────────────────────────────────────────
info "── Pages (src/pages/) ──"
DOCUMENTED_PAGES=(
  "src/pages/index.astro"
  "src/pages/blog/index.astro"
  "src/pages/blog/[...slug].astro"
  "src/pages/contact.astro"
  "src/pages/about.astro"
  "src/pages/work.astro"
  "src/pages/security.astro"
  "src/pages/roadmap.astro"
  "src/pages/login.astro"
  "src/pages/admin/index.astro"
  "src/pages/writing/index.astro"
  "src/pages/studio.astro"
  "src/pages/constellation.astro"
  "src/pages/cipher-gothic.astro"
  "src/pages/support.astro"
  "src/pages/rss.xml.js"
  "src/pages/nodes-manifest.json.ts"
  "src/pages/witness/checkmate.json.ts"
  "src/pages/work/research-program-operations.astro"
  "src/pages/signal/index.astro"
  "src/pages/tesserae/index.astro"
  "src/pages/blog/artifacts.astro"
  "src/pages/blog/dispatches.astro"
  "src/pages/blog/field-notes.astro"
  "public/essays/the-breakthrough-artifact.html"
  "public/intentional-fragility/index.html"
  "public/agelace/index.html"
  "public/agelace/guide/index.html"
  "public/theatre-of-dependencies/index.html"
  "public/writing/what-i-can-stand-by/index.html"
  "public/artifacts/tessera-claude-anchor.html"
  "src/pages/project/[slug].astro"
  "src/pages/signal/[...slug].astro"
  "src/pages/tesserae/[...slug].astro"
)
for f in "${DOCUMENTED_PAGES[@]}"; do
  if [[ -f "$REPO_ROOT/$f" ]]; then
    pass "$f"
  else
    fail "$f — documented but missing"
  fi
done

# Detect undocumented pages (flat + one level deep)
while IFS= read -r actual; do
  rel="${actual#$REPO_ROOT/}"
  found=0
  for doc in "${DOCUMENTED_PAGES[@]}"; do
    [[ "$rel" == "$doc" ]] && found=1 && break
  done
  [[ $found -eq 0 ]] && warn "  ? $rel — exists but not documented in CLAUDE.md"
done < <(find "$REPO_ROOT/src/pages" -maxdepth 2 \
  \( -name "*.astro" -o -name "*.md" -o -name "*.js" -o -name "*.ts" -o -name "*.html" \) \
  | grep -v "__" | sort)
# *.html added 2026-08-02: Astro publishes .html files in src/pages/ as routes,
# but this scan omitted the extension, so src/pages/blog/the_breakthrough_artifact.html
# sat there publishing an undocumented duplicate of /essays/the-breakthrough-artifact.html
# and every drift run reported clean.

echo ""

# ── 2. Functions ──────────────────────────────────────────────────────────────
info "── Cloudflare Functions (functions/api/) ──"
DOCUMENTED_FUNCTIONS=(
  "functions/api/contact.ts"
  "functions/api/share-event.ts"
  "functions/api/login.ts"
  "functions/api/logout.ts"
  "functions/api/ingest.ts"
)
for f in "${DOCUMENTED_FUNCTIONS[@]}"; do
  if [[ -f "$REPO_ROOT/$f" ]]; then
    pass "$f"
  else
    fail "$f — documented but missing"
  fi
done

while IFS= read -r actual; do
  rel="${actual#$REPO_ROOT/}"
  found=0
  for doc in "${DOCUMENTED_FUNCTIONS[@]}"; do
    [[ "$rel" == "$doc" ]] && found=1 && break
  done
  [[ $found -eq 0 ]] && warn "  ? $rel — exists but not documented in CLAUDE.md"
done < <(find "$REPO_ROOT/functions/api" -maxdepth 1 -name "*.ts" 2>/dev/null | sort)

echo ""

# ── 3. Layouts ────────────────────────────────────────────────────────────────
info "── Layouts (src/layouts/) ──"
DOCUMENTED_LAYOUTS=(
  "src/layouts/BlogPost.astro"
  "src/layouts/HomepageLayout.astro"
)
for f in "${DOCUMENTED_LAYOUTS[@]}"; do
  if [[ -f "$REPO_ROOT/$f" ]]; then
    pass "$f"
  else
    fail "$f — documented but missing"
  fi
done

echo ""

# ── 4. Key components ─────────────────────────────────────────────────────────
info "── Key components (src/components/) ──"
DOCUMENTED_COMPONENTS=(
  "src/components/BreathingHero.astro"
  "src/components/AuthorCoda.astro"
  "src/components/PostQuoteShare.tsx"
  "src/components/ContactForm.tsx"
  "src/components/ThemeToggle.tsx"
  "src/components/Verse.astro"
  "src/components/PullQuote.astro"
  "src/components/Triptych.astro"
  "src/components/Colophon.astro"
  "src/components/CarouselStrip.astro"
  "src/components/blog/PullQuote.astro"
  "src/components/blog/MentorQuote.astro"
  "src/components/blog/VerseBlock.astro"
  "src/components/blog/ArtifactEmbed.astro"
  "src/components/Compass.astro"
  "src/components/CompassLink.astro"
  "src/components/SectionBreak.astro"
  "src/components/Seam.astro"
  "src/components/TransmissionFeed.astro"
  "src/components/constellation/AirlockStrip.astro"
  "src/components/constellation/AstrolabeChrome.astro"
  "src/components/constellation/ConstellationNodes.tsx"
)
for f in "${DOCUMENTED_COMPONENTS[@]}"; do
  if [[ -f "$REPO_ROOT/$f" ]]; then
    pass "$f"
  else
    fail "$f — documented but missing"
  fi
done

echo ""

# ── 4b. Styles ────────────────────────────────────────────────────────────────
info "── Styles (src/styles/) ──"
DOCUMENTED_STYLES=(
  "src/styles/global.css"
  "src/styles/homepage.css"
  "src/styles/compass.css"
  "src/styles/constellation-pages.css"
  "src/styles/haven-ink.tokens.css"
)
for f in "${DOCUMENTED_STYLES[@]}"; do
  if [[ -f "$REPO_ROOT/$f" ]]; then
    pass "$f"
  else
    fail "$f — documented but missing"
  fi
done

while IFS= read -r actual; do
  rel="${actual#$REPO_ROOT/}"
  found=0
  for doc in "${DOCUMENTED_STYLES[@]}"; do
    [[ "$rel" == "$doc" ]] && found=1 && break
  done
  [[ $found -eq 0 ]] && warn "  ? $rel — exists but not documented in CLAUDE.md"
done < <(find "$REPO_ROOT/src/styles" -maxdepth 1 -name "*.css" 2>/dev/null | sort)

echo ""

# ── 5. Consts ─────────────────────────────────────────────────────────────────
info "── Site constants (src/consts.ts) ──"
DOCUMENTED_CONSTS=(
  "SITE_TITLE"
  "SITE_DESCRIPTION"
  "SITE_URL"
  "SITE_AUTHOR"
  "SITE_EMAIL"
  "SITE_GITHUB_URL"
  "SITE_TWITTER"
  "SITE_REPO_URL"
  "SITE_DEFAULT_OG_IMAGE"
  "COMPASS_LABEL"
  "TURNSTILE_SITE_KEY"
)
CONSTS_FILE="$REPO_ROOT/src/consts.ts"
for c in "${DOCUMENTED_CONSTS[@]}"; do
  if grep -q "export const $c" "$CONSTS_FILE" 2>/dev/null; then
    pass "$c"
  else
    fail "$c — documented in CLAUDE.md but not exported from consts.ts"
  fi
done

# Detect undocumented exports
while IFS= read -r line; do
  const_name=$(echo "$line" | grep -oE 'export const [A-Z_]+' | awk '{print $3}')
  [[ -z "$const_name" ]] && continue
  found=0
  for doc in "${DOCUMENTED_CONSTS[@]}"; do
    [[ "$const_name" == "$doc" ]] && found=1 && break
  done
  [[ $found -eq 0 ]] && warn "  ? $const_name — exported from consts.ts but not documented in CLAUDE.md"
done < <(grep 'export const' "$CONSTS_FILE" 2>/dev/null)

echo ""

# ── 6. Ops scripts ────────────────────────────────────────────────────────────
info "── Ops scripts (scripts/ops/) ──"
DOCUMENTED_SCRIPTS=(
  "scripts/ops/update-context-cache.sh"
  "scripts/ops/prune-context-cache.sh"
  "scripts/ops/session-handoff.sh"
  "scripts/ops/setup-hooks.sh"
  "scripts/ops/verify-docs-integrity.sh"
  "scripts/ops/verify-lockfile.sh"
  "scripts/ops/check-docs-drift.sh"
)
for f in "${DOCUMENTED_SCRIPTS[@]}"; do
  if [[ -f "$REPO_ROOT/$f" ]]; then
    pass "$f"
  else
    fail "$f — documented but missing"
  fi
done

while IFS= read -r actual; do
  rel="${actual#$REPO_ROOT/}"
  found=0
  for doc in "${DOCUMENTED_SCRIPTS[@]}"; do
    [[ "$rel" == "$doc" ]] && found=1 && break
  done
  [[ $found -eq 0 ]] && warn "  ? $rel — exists but not documented in CLAUDE.md"
done < <(find "$REPO_ROOT/scripts/ops" -maxdepth 1 -name "*.sh" 2>/dev/null | sort)

echo ""

# ── 7. Content schema ─────────────────────────────────────────────────────────
info "── Content schema (src/content.config.ts) ──"
CONFIG_FILE="$REPO_ROOT/src/content.config.ts"
DOCUMENTED_SCHEMA_FIELDS=(
  "title"
  "description"
  "pubDate"
  "updatedDate"
  "heroImage"
  "subtitle"
  "category"
  "author"
  "tags"
  "readingTime"
  "heroImageOG"
  "heroImageAlt"
  "featured"
  "slug"
  "draft"
)
for field in "${DOCUMENTED_SCHEMA_FIELDS[@]}"; do
  if grep -q "$field:" "$CONFIG_FILE" 2>/dev/null; then
    pass "schema field: $field"
  else
    fail "schema field: $field — documented but not found in content.config.ts"
  fi
done

echo ""

# ── 8. Static asset references resolve ────────────────────────────────────────
# Added 2026-08-02. Every font a standalone page under public/ asks for must
# actually exist at the URL it asks for. This is a *resolver*, not a grep: URLs
# are resolved against the referring page's own URL, because the pages disagree
# about convention — /artifacts/tessera-claude-anchor.html uses root-absolute
# `/fonts/…` while /intentional-fragility/ uses relative `./fonts/…` into its own
# sibling directory. Grepping for the string "/fonts/" matches both and tells
# you nothing; it substring-matches "./fonts/" and silently resolves to the
# wrong file. That mistake was made twice in one session, in both directions
# (phantom orphans, then phantom 404s), which is why this check exists.
info "── Static asset references (public/**.html → fonts) ──"
REF_TOTAL=0
REF_BAD=0
while IFS= read -r page; do
  pagerel="${page#$REPO_ROOT/public}"
  pagedir="$(dirname "$pagerel")"
  while IFS= read -r url; do
    [[ -z "$url" ]] && continue
    REF_TOTAL=$((REF_TOTAL + 1))
    if [[ "$url" == /* ]]; then
      target="$REPO_ROOT/public$url"
    else
      target="$REPO_ROOT/public$pagedir/${url#./}"
    fi
    if [[ ! -f "$target" ]]; then
      fail "$pagerel → $url (resolves to a file that does not exist)"
      REF_BAD=$((REF_BAD + 1))
    fi
  done < <(grep -oE 'url\(["'"'"']?[^)"'"'"']+\.woff2?["'"'"']?\)' "$page" 2>/dev/null \
             | sed -E 's/^url\(["'"'"']?//; s/["'"'"']?\)$//')
done < <(find "$REPO_ROOT/public" -name "*.html" | sort)
[[ $REF_BAD -eq 0 ]] && pass "$REF_TOTAL font reference(s) resolve"

echo ""

# ── 9. No third-party font requests outside /artifacts/ ───────────────────────
# Added 2026-08-02. functions/_middleware.ts grants the relaxed ARTIFACT_CSP
# (which permits fonts.googleapis.com / fonts.gstatic.com) only to /artifacts/*.
# Everywhere else gets `style-src 'self' 'unsafe-inline'; font-src 'self'`, so a
# CDN font link on any other path is blocked by the browser and the page renders
# in fallback typefaces — silently, with no build error. That is exactly how
# /essays/the-breakthrough-artifact.html shipped broken.
info "── Third-party font requests (CSP compliance) ──"
CDN_BAD=0
while IFS= read -r page; do
  pagerel="${page#$REPO_ROOT/}"
  case "$pagerel" in
    public/artifacts/*) continue ;;   # ARTIFACT_CSP permits CDN fonts here
  esac
  # Only <link>/@import that actually fetch — prose and comments mentioning the
  # hostname are fine (a blog post about self-hosting fonts legitimately does).
  if grep -qE '<link[^>]+fonts\.(googleapis|gstatic)\.com|@import[^;]*fonts\.googleapis\.com' "$page" 2>/dev/null; then
    fail "$pagerel — fetches CDN fonts, but CSP outside /artifacts/ is font-src 'self' (self-host instead)"
    CDN_BAD=$((CDN_BAD + 1))
  fi
done < <(find "$REPO_ROOT/public" "$REPO_ROOT/src/pages" -name "*.html" 2>/dev/null | sort)
[[ $CDN_BAD -eq 0 ]] && pass "no CSP-blocked font requests outside /artifacts/"

echo ""

# ── 10. "Live" tier claims on /work actually resolve ──────────────────────────
# Added 2026-08-05. /work tiers every claim by evidence grade, and the `live`
# tier makes a specific promise to the reader: "Deployed and running. Don't
# take my word — click it." That promise was a hand-authored string in a TS
# object with nothing checking it, and on the day the page shipped two `live`
# entries — /blog/what-we-dont-know-yet/ and /blog/architecture-of-forgetting/
# — pointed at routes that did not exist. Caught by hand, not by the repo.
# A tier system nothing verifies is prose, not evidence; this makes it an
# assertion.
#
# The list is derived from src/content/work/*.json on every run — the same
# collection the page renders from — so it cannot drift from what is published.
# (Until 2026-12-08 this read src/pages/work.astro; the entries moved to the
# `work` collection and the extractor matched nothing for weeks while the run
# still ended green. Zero live claims is now a failure, not a warning.) Never
# maintain a second copy of it here: a checker that decides "aligned" by
# different logic than the writer uses will eventually just lie.
info "── /work \"Live\" tier claims resolve ──"

WORK_DIR="$REPO_ROOT/src/content/work"
LIVE_TOTAL=0; LIVE_BAD=0; LIVE_UNREACHABLE=0; LIVE_EXT=0; LIVE_REFUSED=0
LIVE_NOANSWER_LIST=(); LIVE_REFUSED_LIST=()

if ! compgen -G "$WORK_DIR/*.json" >/dev/null; then
  fail "no src/content/work/*.json — cannot verify tier claims"
else
  # Ground truth for internal routes is the build output when it exists.
  # docs:check does not build (see .github/workflows/docs-integrity.yml), so
  # fall back to source resolution and say which mode was used — a check that
  # silently no-ops when it cannot run is worse than one that admits it.
  if [[ -d "$REPO_ROOT/dist" ]]; then
    LIVE_MODE="dist/ (build output)"
  else
    LIVE_MODE="source (dist/ absent — run a build for ground truth)"
  fi

  # Resolve an internal route the way Astro publishes it: a static file under
  # public/, a content-collection entry, or a page route. Draft posts count as
  # missing, because a draft does not render.
  resolve_internal() {
    local path="${1#/}"; path="${path%/}"
    [[ -z "$path" ]] && return 0                      # "/" always exists

    if [[ -d "$REPO_ROOT/dist" ]]; then
      [[ -f "$REPO_ROOT/dist/$path" || -f "$REPO_ROOT/dist/$path/index.html" ]] && return 0
      return 1
    fi

    # Endpoint routes (src/pages/<path>.json.ts etc.) publish at their own path,
    # including ones whose last segment carries an extension.
    local ep
    for ep in "$REPO_ROOT/src/pages/$path.ts" "$REPO_ROOT/src/pages/$path.js"; do
      [[ -f "$ep" ]] && return 0
    done

    # A path whose last segment has an extension is a plain asset.
    if [[ "${path##*/}" == *.* ]]; then
      [[ -f "$REPO_ROOT/public/$path" ]] && return 0
      return 1
    fi

    [[ -f "$REPO_ROOT/public/$path/index.html" ]] && return 0
    [[ -f "$REPO_ROOT/src/pages/$path.astro" ]] && return 0
    [[ -f "$REPO_ROOT/src/pages/$path/index.astro" ]] && return 0

    # Content collections: /<collection>/<slug>/ → src/content/<collection>/<slug>.md|mdx
    local coll="${path%%/*}" slug="${path#*/}"
    case "$coll" in
      blog|signal|tesserae)
        local f
        for f in "$REPO_ROOT/src/content/$coll/$slug.md" "$REPO_ROOT/src/content/$coll/$slug.mdx"; do
          if [[ -f "$f" ]]; then
            grep -qE '^draft:[[:space:]]*true' "$f" && return 1   # drafts do not render
            return 0
          fi
        done
        ;;
    esac
    return 1
  }

  while IFS= read -r href; do
    [[ -z "$href" ]] && continue
    LIVE_TOTAL=$((LIVE_TOTAL + 1))
    href="${href%%#*}"                                # strip anchors before resolving

    if [[ "$href" == /* ]]; then
      if ! resolve_internal "$href"; then
        fail "work/*.json tier:live → $href (route does not exist — the page tells the reader to click it)"
        LIVE_BAD=$((LIVE_BAD + 1))
      fi
    else
      LIVE_EXT=$((LIVE_EXT + 1))
      # Only a definitive negative from a server is drift, and there are two
      # distinct ways to fail to get one.
      #
      #   no answer  — a connection error. We never reached anything. Not
      #                evidence the claim is false; failing CI on someone
      #                else's DNS would be a checker that lies the other way.
      #
      #   refused    — 401/403/429. We DID reach the server and it refused
      #                *this client*. That is a fact about the requester, not
      #                about whether the thing is deployed.
      #
      # Added 2026-09-17. Both zones run Cloudflare Bot Fight Mode, which 403s
      # datacenter ASNs and, on the Free plan, sits ahead of the WAF and cannot
      # be skipped by a custom rule. So an external claim pointing at one of
      # those zones is refused from a GitHub Actions runner while resolving 200
      # from a browser — four green sites reported as four drift errors.
      #
      # The tier promises "a reader can click it". A 403 aimed at a CI runner
      # does not break that promise; a 403 aimed at everyone would — and from
      # inside CI the two are indistinguishable. So a refusal is reported as
      # UNVERIFIED, by name and out loud, and never folded silently into a pass.
      # 404/410 and 5xx stay hard drift: there the server is answering about
      # the resource itself, which is exactly the claim under test.
      code="$(curl -sS -L -o /dev/null -w '%{http_code}' \
                --max-time 12 --retry 1 \
                -A 'mazzeleczzare-drift-check/1.0' \
                "$href" 2>/dev/null)" || code=""
      if [[ -z "$code" || "$code" == "000" ]]; then
        LIVE_UNREACHABLE=$((LIVE_UNREACHABLE + 1))
        LIVE_NOANSWER_LIST+=("$href")
      elif [[ "$code" == "401" || "$code" == "403" || "$code" == "429" ]]; then
        LIVE_REFUSED=$((LIVE_REFUSED + 1))
        LIVE_REFUSED_LIST+=("$href (HTTP $code)")
      elif [[ "$code" =~ ^[45] ]]; then
        fail "work/*.json tier:live → $href (HTTP $code — claimed deployed and running)"
        LIVE_BAD=$((LIVE_BAD + 1))
      fi
    fi
  done < <(python3 -I - "$WORK_DIR" <<'PY'
import json, sys
from pathlib import Path
for f in sorted(Path(sys.argv[1]).glob("*.json")):
    entry = json.loads(f.read_text(encoding="utf-8"))
    if entry.get("tier") == "live":
        for ev in entry.get("evidence", []):
            if isinstance(ev, dict) and ev.get("href"):
                print(ev["href"])
PY
)

  if [[ $LIVE_TOTAL -eq 0 ]]; then
    fail "no tier:live evidence links found in src/content/work/*.json — extractor broken or every entry downgraded"
  else
    if [[ $LIVE_UNREACHABLE -gt 0 ]]; then
      if [[ $LIVE_UNREACHABLE -eq $LIVE_EXT ]]; then
        warn "  ? all $LIVE_EXT external URL(s) unreachable — no network; external claims UNVERIFIED this run"
      else
        warn "  ? $LIVE_UNREACHABLE of $LIVE_EXT external URL(s) did not answer — UNVERIFIED (not counted as drift)"
      fi
      for u in "${LIVE_NOANSWER_LIST[@]}"; do
        warn "      no answer: $u"
      done
    fi
    if [[ $LIVE_REFUSED -gt 0 ]]; then
      warn "  ? $LIVE_REFUSED of $LIVE_EXT external URL(s) refused the checker — UNVERIFIED, NOT confirmed live:"
      for u in "${LIVE_REFUSED_LIST[@]}"; do
        warn "      refused: $u"
      done
      warn "      An access response means the server refused this client. It is not"
      warn "      evidence the site is down, and it is not evidence the site is up."
      warn "      Cloudflare Bot Fight Mode 403s datacenter IPs, so expect this in CI"
      warn "      and treat it as a real signal from a browser or a home network."
      warn "      To actually verify: run this script from a non-datacenter network."
    fi
    if [[ $LIVE_BAD -eq 0 ]]; then
      if [[ $((LIVE_REFUSED + LIVE_UNREACHABLE)) -gt 0 ]]; then
        # Never let the summary line claim more than was actually checked: if
        # any external claim went unverified, the count says so here, not only
        # in the warning above.
        pass "$LIVE_TOTAL \"Live\" claim(s): internal resolve via $LIVE_MODE — external $((LIVE_EXT - LIVE_REFUSED - LIVE_UNREACHABLE))/$LIVE_EXT verified, $((LIVE_REFUSED + LIVE_UNREACHABLE)) UNVERIFIED (above)"
      else
        pass "$LIVE_TOTAL \"Live\" claim(s) resolve — internal via $LIVE_MODE"
      fi
    fi
  fi
fi

echo ""

# ── 11. Every public/**.html page is in the sitemap's customPages ─────────────
# Added 2026-09-03. Astro's router never sees public/ — the sitemap integration
# has to be told about each standalone HTML page by hand, in astro.config.mjs's
# `customPages` array, and that file's own comment says to add a page "in the
# same commit" it ships. That step was missed for two essays that shipped
# 2026-08-05: they were added to /writing/ by hand that session, but never to
# customPages, so they were live, linked from the site, and absent from the one
# surface (the sitemap) meant to account for everything. §1 above checks that
# documented pages still exist; nothing checked the reverse — that every real
# page got documented somewhere. This does, for the sitemap specifically: it is
# the one surface search engines and any indexing tool actually read, so it is
# the one worth asserting rather than trusting.
info "── public/**.html pages are all in astro.config.mjs customPages ──"
ASTRO_CONFIG="$REPO_ROOT/astro.config.mjs"
SITEMAP_BAD=0
SITEMAP_TOTAL=0

if [[ ! -f "$ASTRO_CONFIG" ]]; then
  fail "astro.config.mjs not found — cannot verify sitemap customPages"
else
  while IFS= read -r page; do
    [[ -z "$page" ]] && continue
    rel="${page#$REPO_ROOT/public}"
    SITEMAP_TOTAL=$((SITEMAP_TOTAL + 1))
    # public/foo/index.html -> /foo/ ; public/foo.html -> /foo.html (kept as-is)
    if [[ "$rel" == */index.html ]]; then
      route="${rel%index.html}"
    else
      route="$rel"
    fi
    if ! grep -qF "mazzeleczzare.com${route}\"" "$ASTRO_CONFIG"; then
      fail "public${rel} → expected \"…mazzeleczzare.com${route}\" in astro.config.mjs customPages (missing — invisible to the sitemap)"
      SITEMAP_BAD=$((SITEMAP_BAD + 1))
    fi
  done < <(find "$REPO_ROOT/public" -name "*.html" | sort)

  [[ $SITEMAP_BAD -eq 0 ]] && pass "$SITEMAP_TOTAL public/**.html page(s) present in customPages"
fi

echo ""

# ── 12. Standalone pages with their own CSP survive Cloudflare's edge rewrites ─
# Added 2026-10-18. Cloudflare rewrites pages at the edge after they leave
# Pages: Rocket Loader turns inline <script> into a deferred type and injects a
# loader from /cdn-cgi/, and Cloudflare Fonts swaps Google Fonts links for
# same-origin /cf-fonts/ files. A page that ships its own meta CSP without
# 'self' blocks both — the theatre-of-dependencies stage went live (#202) as a
# static shell with no script running and fallback fonts. `astro preview` runs
# no edge features, so nothing local can see it; this asserts the two rules.
info "── Standalone pages with their own CSP survive edge rewrites ──"
EDGE_OUT="$(python3 - "$REPO_ROOT/public" <<'PYEOF'
import pathlib, re, sys
root = pathlib.Path(sys.argv[1]); bad = []; n = 0
for page in sorted(root.rglob("*.html")):
    html = page.read_text(encoding="utf-8", errors="replace")
    # match the value up to its own closing quote: CSP sources are single-quoted
    m = re.search(r'<meta[^>]+http-equiv=["\']Content-Security-Policy["\'][^>]*content=(["\'])(.*?)\1', html, re.I | re.S)
    if not m:
        continue
    n += 1
    rel = page.relative_to(root.parent)
    csp = {d.split()[0]: d.split()[1:] for d in (x.strip() for x in m.group(2).split(";")) if d}
    for directive in ("script-src", "font-src"):
        srcs = csp.get(directive, csp.get("default-src", []))
        if "'self'" not in srcs:
            bad.append(f"{rel} — meta CSP {directive} lacks 'self' (blocks Cloudflare's /cdn-cgi loader or /cf-fonts files)")
    for tag in re.findall(r"<script\b[^>]*>", html, re.I):
        if re.search(r"\bsrc\s*=", tag, re.I):
            continue
        t = re.search(r'\btype\s*=\s*["\']([^"\']+)', tag, re.I)
        if t and t.group(1).lower() not in ("text/javascript", "module", "application/javascript"):
            continue  # data blocks (application/json) never execute
        if 'data-cfasync="false"' not in tag:
            bad.append(f"{rel} — inline {tag[:40]}… lacks data-cfasync=\"false\" (Rocket Loader would defer it behind a CSP-blocked loader)")
print(n)
print("\n".join(bad))
PYEOF
)"
EDGE_N="$(printf '%s\n' "$EDGE_OUT" | head -1)"
EDGE_BAD=0
while IFS= read -r line; do
  [[ -z "$line" ]] && continue
  fail "$line"
  EDGE_BAD=$((EDGE_BAD + 1))
done < <(printf '%s\n' "$EDGE_OUT" | tail -n +2)
[[ $EDGE_BAD -eq 0 ]] && pass "${EDGE_N:-0} page(s) with their own CSP are edge-rewrite safe"

echo ""

# ── 13. Skill copies (this repo's copy vs the skills repo's source) ───────────
# .claude/skills/run-mazze-leczzare-blog/ is a COPY of the skill published from
# ~/Projects/skills/claude-code-skills. Two tracked copies in two repos is a
# drift generator: on 2026-09-21 the published one had rotted into naming a
# macOS user that doesn't exist here, a framework major two behind, and a
# nine-entry route map for a fifty-page site. Nothing compared them, so nothing
# caught it. This does — when the source repo is present. When it isn't (CI, a
# fresh clone), it says so rather than passing silently.
info "── Skill copies vs their source repo ──"
SKILLS_SRC="${SKILLS_REPO:-$HOME/Projects/skills/claude-code-skills/skills}"
SKILL_PAIRS=0
SKILL_BAD=0
if [[ ! -d "$SKILLS_SRC" ]]; then
  warn "  ? skills source repo not found at $SKILLS_SRC — copies UNVERIFIED this run"
  warn "      (set SKILLS_REPO=<path>/skills to check them)"
else
  while IFS= read -r local_skill; do
    name="$(basename "$(dirname "$local_skill")")"
    src="$SKILLS_SRC/$name/$(basename "$local_skill")"
    [[ -f "$src" ]] || continue
    SKILL_PAIRS=$((SKILL_PAIRS + 1))
    if ! cmp -s "$local_skill" "$src"; then
      fail ".claude/skills/$name/$(basename "$local_skill") differs from $src — the two copies have drifted"
      SKILL_BAD=$((SKILL_BAD + 1))
    fi
  done < <(find "$REPO_ROOT/.claude/skills" -type f \( -name "SKILL.md" -o -name "*.cjs" \) | sort)
  if [[ $SKILL_PAIRS -eq 0 ]]; then
    warn "  ? no skill file in .claude/skills/ has a counterpart in the source repo"
  elif [[ $SKILL_BAD -eq 0 ]]; then
    pass "$SKILL_PAIRS skill file(s) identical to the skills repo"
  fi
fi

echo ""

# ── 14. Structural claims in CLAUDE.md match the code ─────────────────────────
# Added 2026-12-08. Sections above check that documented files exist; this
# checks that CLAUDE.md's structural claims are still true: collection count,
# React islands vs client:* mounts, every src/pages route in the Routes table
# with no URL in two rows, no duplicated component bullet, unique section
# numbers here and real "§N" citations. Each case was drift an audit found by
# hand (2026-11-25, 2026-12-08). Logic + fixture tests:
# scripts/ops/claude_md_structure.py (run with --self-test).
info "── Structural claims (scripts/ops/claude_md_structure.py) ──"
if ! command -v python3 >/dev/null; then
  fail "python3 not found — structural claims UNVERIFIED"
elif ! python3 -I "$REPO_ROOT/scripts/ops/claude_md_structure.py" --self-test >/dev/null 2>&1; then
  fail "claude_md_structure.py --self-test failed — the checker itself is broken"
else
  STRUCT_OUT="$(python3 -I "$REPO_ROOT/scripts/ops/claude_md_structure.py" "$REPO_ROOT" || true)"
  STRUCT_N=0
  while IFS= read -r line; do
    case "$line" in
      PASS*) STRUCT_N=$((STRUCT_N + 1)) ;;
      FAIL*) fail "${line#FAIL }" ;;
    esac
  done <<< "$STRUCT_OUT"
  pass "$STRUCT_N structural claim(s) hold"
fi

echo ""

# ── Summary ───────────────────────────────────────────────────────────────────
if [[ $ERRORS -eq 0 ]]; then
  green "=== All documented items verified — no drift detected ==="
else
  red "=== $ERRORS drift error(s) found — update CLAUDE.md or restore missing files ==="
  exit 1
fi
