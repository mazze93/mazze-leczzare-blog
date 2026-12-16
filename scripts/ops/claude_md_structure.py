#!/usr/bin/env python3
"""claude_md_structure.py — structural claims in CLAUDE.md, checked against the code.

check-docs-drift.sh verifies that documented *files exist*. This verifies that
CLAUDE.md's *structural claims* are still true — the kind that drifted silently
until the 2026-11-25 and 2026-12-08 CLAUDE.md audits found them by hand:

  collections  every "<N> collections" claim matches `export const collections`
               (unless it names its own explicit list, e.g. "three collections
               (`blog`, `signal`, `tesserae`)", which must itself be real)
  islands      the React components hydrated with client:* in src/ == the
               "Interactive islands (React)" bullet list == the names in the
               "Astro islands discipline" constraint
  routes       every route file under src/pages/ appears in the Routes table,
               and no URL appears in two rows (trailing slash ignored)
  bullets      no `- **`Name`**` component bullet appears twice
  sections     check-docs-drift.sh section numbers are unique, and every
               "check-docs-drift.sh §N" cited in CLAUDE.md names a real section

Stdlib only. Usage:
  python3 -I scripts/ops/claude_md_structure.py [REPO_ROOT]   # exit 1 on drift
  python3 -I scripts/ops/claude_md_structure.py --self-test    # fixture tests
Output: one line per finding, "FAIL <check>: <detail>" or "PASS <check>: <detail>".
"""
from __future__ import annotations

import re
import sys
from collections import Counter
from pathlib import Path

NUMWORDS = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
    "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
}
ROUTE_EXTS = (".astro", ".ts", ".js", ".md", ".mdx", ".html")


# ── parsing helpers (pure: text in, data out) ────────────────────────────────

def section(md: str, heading: str) -> str:
    """Body of the `## heading` section, up to the next `## `."""
    m = re.search(rf"^## {re.escape(heading)}\s*$(.*?)(?=^## |\Z)", md, re.M | re.S)
    return m.group(1) if m else ""


def config_collections(config_ts: str) -> set[str]:
    m = re.search(r"export\s+const\s+collections\s*=\s*\{([^}]*)\}", config_ts)
    if not m:
        return set()
    return {p.split(":")[0].strip() for p in m.group(1).split(",") if p.strip()}


def collection_claims(md: str):
    """Yield (count, explicit_names_or_None, snippet) for each '<N> collections'."""
    pat = re.compile(
        r"\b(" + "|".join(NUMWORDS) + r")\*{0,2}\s+collections\b\*{0,2}"
        r"(?:\s*\(([^)]*)\))?",
        re.I,
    )
    for m in pat.finditer(md):
        names = re.findall(r"`([^`]+)`", m.group(2) or "")
        # an explicit list is backticked bare identifiers only — a parenthetical
        # holding a glob or prose is not a list of collections
        explicit = names if names and all(re.fullmatch(r"\w+", n) for n in names) else None
        snippet = m.group(0) if explicit else m.group(0).split("(")[0].rstrip()
        yield NUMWORDS[m.group(1).lower()], explicit, " ".join(snippet.split())


def by_extension(_importer: str, src: str) -> bool:
    return src.endswith((".tsx", ".jsx"))


def hydrated_islands(files: dict[str, str], is_react=by_extension) -> dict[str, str]:
    """{ComponentName: 'file:line'} for every <X client:*> whose import is React.

    `is_react(importer_path, import_specifier)` decides; run() resolves
    extensionless specifiers ('./ThemeToggle') against the filesystem."""
    out: dict[str, str] = {}
    for path, text in files.items():
        imports = dict(
            (name, src)
            for name, src in re.findall(r"import\s+(\w+)\s+from\s+['\"]([^'\"]+)['\"]", text)
        )
        for i, line in enumerate(text.splitlines(), 1):
            for name in re.findall(r"<(\w+)\b[^>]*\sclient:\w+", line):
                if name in imports and is_react(path, imports[name]):
                    out.setdefault(name, f"{path}:{i}")
    return out


def documented_island_bullets(md: str) -> set[str]:
    m = re.search(r"\*\*Interactive islands \(React\):\*\*\n((?:- .*\n)+)", md)
    if not m:
        return set()
    return {
        Path(n).stem
        for n in re.findall(r"^- \*\*`([^`]+)`\*\*", m.group(1), re.M)
    }


def islands_constraint(md: str) -> set[str]:
    m = re.search(r"^- \*\*Astro islands discipline\*\*(.*)$", md, re.M)
    if not m:
        return set()
    # names are the backticked tokens before the first sentence end
    head = m.group(1).split(" only.")[0]
    return set(re.findall(r"`(\w+)`", head))


def route_rows(md: str) -> list[tuple[list[str], list[str]]]:
    """[(urls, files)] for each Routes table body row."""
    rows = []
    for line in section(md, "Routes").splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) < 2 or not cells[0].startswith("`/"):
            continue
        rows.append((re.findall(r"`([^`]+)`", cells[0]), re.findall(r"`([^`]+)`", cells[1])))
    return rows


def norm_url(u: str) -> str:
    return u.rstrip("/") or "/"


def duplicate_bullets(md: str) -> dict[str, int]:
    c = Counter(re.findall(r"^- \*\*`([^`]+)`\*\*", md, re.M))
    return {k: v for k, v in c.items() if v > 1}


def drift_sections(sh: str) -> list[str]:
    return re.findall(r"^# ── (\d+[a-z]?)\. ", sh, re.M)


def cited_sections(md: str) -> set[str]:
    return set(re.findall(r"check-docs-drift\.sh`?\s+§(\d+[a-z]?)", md))


# ── checks (each returns [(ok, check, detail)]) ──────────────────────────────

def check_collections(md, config_ts):
    real = config_collections(config_ts)
    if not real:
        return [(False, "collections", "no `export const collections = {…}` in src/content.config.ts")]
    res = []
    for n, names, snip in collection_claims(md):
        if names is not None:
            bad = [x for x in names if x not in real]
            ok = n == len(names) and not bad
            res.append((ok, "collections", f"'{snip}' lists {len(names)} name(s)"
                        + (f"; not collections: {bad}" if bad else "")))
        else:
            res.append((n == len(real), "collections",
                        f"'{snip}' claims {n}; content.config.ts exports {len(real)} {sorted(real)}"))
    table = section(md, "Content Collections")
    for name in sorted(real):
        res.append((f"| `{name}` |" in table, "collections",
                    f"`{name}` has a row in the Content Collections table"))
    return res


def check_islands(md, files, is_react=by_extension):
    hyd = hydrated_islands(files, is_react)
    bullets = documented_island_bullets(md)
    rule = islands_constraint(md)
    res = []
    for name, where in sorted(hyd.items()):
        res.append((name in bullets, "islands", f"{name} ({where}) in the Interactive islands list"))
        res.append((name in rule, "islands", f"{name} ({where}) in the islands-discipline constraint"))
    for name in sorted((bullets | rule) - set(hyd)):
        res.append((False, "islands", f"{name} documented as an island but nothing hydrates it"))
    return res


def check_routes(md, route_files):
    rows = route_rows(md)
    res = []
    seen = Counter(norm_url(u) for urls, _ in rows for u in urls if u.startswith("/"))
    for url, n in sorted(seen.items()):
        if n > 1:
            res.append((False, "routes", f"{url} appears in {n} Routes rows"))
    documented = [f for _, files in rows for f in files]
    for rf in sorted(route_files):
        ok = any(rf == d or (d.endswith("/") and rf.startswith(d)) for d in documented)
        res.append((ok, "routes", f"{rf} in the Routes table"))
    return res


def check_bullets(md):
    d = duplicate_bullets(md)
    if not d:
        return [(True, "bullets", "no component bullet appears twice")]
    return [(False, "bullets", f"`{k}` has {v} bullets") for k, v in sorted(d.items())]


def check_sections(md, sh):
    nums = drift_sections(sh)
    res = []
    for k, v in sorted(Counter(nums).items()):
        if v > 1:
            res.append((False, "sections", f"check-docs-drift.sh has {v} sections numbered {k}"))
    for c in sorted(cited_sections(md)):
        res.append((c in nums, "sections", f"CLAUDE.md cites check-docs-drift.sh §{c}"))
    return res


# ── IO ───────────────────────────────────────────────────────────────────────

def run(root: Path) -> list[tuple[bool, str, str]]:
    md = (root / "CLAUDE.md").read_text(encoding="utf-8")
    config_ts = (root / "src/content.config.ts").read_text(encoding="utf-8")
    sh = (root / "scripts/ops/check-docs-drift.sh").read_text(encoding="utf-8")
    astro = {
        str(p.relative_to(root)): p.read_text(encoding="utf-8", errors="replace")
        for p in sorted((root / "src").rglob("*.astro"))
    }
    def is_react(importer: str, spec: str) -> bool:
        if not spec.startswith("."):
            return False
        base = str((root / importer).parent / spec)
        if spec.endswith((".tsx", ".jsx")):
            return Path(base).is_file()
        return any(Path(base + ext).is_file() for ext in (".tsx", ".jsx"))

    pages = root / "src/pages"
    route_files = [
        str(p.relative_to(root))
        for p in sorted(pages.rglob("*"))
        if p.is_file() and p.suffix in ROUTE_EXTS
        and not any(part.startswith("_") for part in p.relative_to(pages).parts)
        and not p.name.endswith((".test.ts", ".d.ts"))
    ]
    return (check_collections(md, config_ts) + check_islands(md, astro, is_react)
            + check_routes(md, route_files) + check_bullets(md) + check_sections(md, sh))


def main(argv: list[str]) -> int:
    if argv[1:2] == ["--self-test"]:
        return self_test()
    root = Path(argv[1] if len(argv) > 1 else Path(__file__).resolve().parents[2])
    results = run(root)
    for ok, check, detail in results:
        print(f"{'PASS' if ok else 'FAIL'} {check}: {detail}")
    return 0 if all(ok for ok, _, _ in results) else 1


# ── self-test: each check must fail on its drift case and pass when fixed ─────

def self_test() -> int:
    import unittest

    MD = (
        "## Routes\n\n| URL | File | Notes |\n| --- | --- | --- |\n"
        "| `/work` | `src/pages/work.astro` | x |\n"
        "| `/work/rpo` | `src/pages/work/rpo.astro` | x |\n"
        "| `/work/rpo/` | `src/pages/work/rpo.astro` | dup |\n"
        "| `/signal`, `/signal/[slug]/` | `src/pages/signal/` | dir |\n\n"
        "## Content Collections\n\nDefined. **Three collections** here.\n\n"
        "| Collection | x |\n| --- | --- |\n| `blog` | x |\n\n"
        "Fields on **all three** collections (`blog`, `signal`, `tesserae`).\n\n"
        "## Components\n\n**Interactive islands (React):**\n- **`ThemeToggle.tsx`** — t\n\n"
        "- **`Strip.astro`** — a\n- **`Strip.astro`** — b\n\n"
        "## Key Constraints\n\n- **Astro islands discipline** — React is used for `ThemeToggle` only. More.\n"
        "- Enforced by `check-docs-drift.sh` §9.\n"
    )
    CFG = "export const collections = { blog, signal, tesserae, work };"
    ASTRO = {
        "src/pages/work.astro": "import FieldFigure from '../components/work/FieldFigure.tsx';\n<FieldFigure client:visible />",
        "src/components/Header.astro": "import ThemeToggle from './ThemeToggle.tsx';\n<ThemeToggle client:load />",
        "src/components/X.astro": "import Strip from './Strip.astro';\n<Strip client:load />",
    }
    SH = "# ── 1. A ──\n# ── 4. B ──\n# ── 4. C ──\n# ── 9. D ──\n"

    def fails(results):
        return [d for ok, _, d in results if not ok]

    class T(unittest.TestCase):
        def test_collections_count_drift(self):
            f = fails(check_collections(MD, CFG))
            self.assertTrue(any("claims 3" in d for d in f))
            self.assertTrue(any("`work` has a row" in d for d in f))
            self.assertFalse(any("all three" in d for d in f))  # explicit list is fine

        def test_collections_explicit_list_must_be_real(self):
            f = fails(check_collections("two collections (`blog`, `nope`)", CFG))
            self.assertTrue(any("nope" in d for d in f))

        def test_collections_fixed(self):
            md = MD.replace("**Three collections**", "**Four collections**").replace(
                "| `blog` | x |", "| `blog` | x |\n| `signal` | x |\n| `tesserae` | x |\n| `work` | x |")
            self.assertEqual(fails(check_collections(md, CFG)), [])

        def test_islands_only_react_imports_count(self):
            hyd = hydrated_islands(ASTRO)
            self.assertEqual(set(hyd), {"FieldFigure", "ThemeToggle"})

        def test_collections_glob_parenthetical_is_not_a_list(self):
            f = fails(check_collections("**Three collections** (all glob, `src/content/<n>/*.md`)", CFG))
            self.assertTrue(any("claims 3" in d for d in f))

        def test_islands_extensionless_import_resolved_by_callback(self):
            files = {"a.astro": "import T from './T';\n<T client:load />"}
            self.assertEqual(hydrated_islands(files), {})
            self.assertEqual(set(hydrated_islands(files, lambda _i, s: s == "./T")), {"T"})

        def test_islands_drift_and_fix(self):
            self.assertTrue(any("FieldFigure" in d for d in fails(check_islands(MD, ASTRO))))
            md = MD.replace("- **`ThemeToggle.tsx`** — t\n",
                            "- **`ThemeToggle.tsx`** — t\n- **`work/FieldFigure.tsx`** — f\n")
            md = md.replace("`ThemeToggle` only", "`ThemeToggle` and `FieldFigure` only")
            self.assertEqual(fails(check_islands(md, ASTRO)), [])

        def test_islands_phantom(self):
            md = MD.replace("`ThemeToggle` only", "`ThemeToggle`, `Ghost` only")
            self.assertTrue(any("Ghost documented" in d for d in fails(check_islands(md, ASTRO))))

        def test_routes_duplicate_and_undocumented(self):
            f = fails(check_routes(MD, ["src/pages/work.astro", "src/pages/signal/index.astro",
                                        "src/pages/admin/editorial/index.astro"]))
            self.assertIn("/work/rpo appears in 2 Routes rows", f)
            self.assertIn("src/pages/admin/editorial/index.astro in the Routes table", f)
            self.assertEqual(len(f), 2)  # directory row covers signal/index.astro

        def test_bullets(self):
            self.assertEqual(fails(check_bullets(MD)), ["`Strip.astro` has 2 bullets"])
            self.assertEqual(fails(check_bullets("- **`A`** x\n- **`B`** y\n")), [])

        def test_sections(self):
            f = fails(check_sections(MD, SH))
            self.assertEqual(f, ["check-docs-drift.sh has 2 sections numbered 4"])
            self.assertTrue(fails(check_sections(MD.replace("§9", "§7"), SH.replace("4. C", "5. C"))))

    r = unittest.TextTestRunner(verbosity=1).run(unittest.defaultTestLoader.loadTestsFromTestCase(T))
    return 0 if r.wasSuccessful() else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
