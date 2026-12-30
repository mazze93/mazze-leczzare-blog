#!/usr/bin/env python3
"""
copy_probe.py — prose-touchstone probes for carousel slide copy.

Usage:
    python3 scripts/carousel/copy_probe.py docs/social/<slug>/slides.json src/content/blog/<slug>.md

Reads every string in slides.json (except `source` provenance notes), then
reports, per probe, the hits that are NOT verbatim in the source post. The
author's own constructions are his to keep; this flags only what the carousel
introduced. Exit code 1 if any introduced hit remains, so it can gate a build.

Probes (countable proxies for the editorial gate):
  negation_pivot  "not X. It's Y" / "isn't X, it's Y" / "not only … but"
                  / "X, not Y" / "rather than" / reversed "is A. It is not B."
                  / opening "Not X, Y." — the mold, not the words.
  triad           exactly-three-item lists and "a, b, and c" tricolons.
  em_dash         em-dash use (a cadence tell when dense).
  hedge_filler    stock filler: "truly", "crucially", "in today's",
                  "it's worth noting", "delve", "landscape", "game-changer".

No network, no side effects. Pure functions; I/O only in main().
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

# ── Patterns ──────────────────────────────────────────────────────────────
NEGATION_PIVOT = [
    re.compile(r"\b(?:is|was|are)\s+not\b[^.?!]{0,80}[.;,—-]\s*(?:it|this|that|they)(?:'s|\s+is|\s+are)\b", re.I),
    re.compile(r"\b(?:isn't|aren't|wasn't)\b[^.?!]{0,80}[,;—-]\s*(?:it|this|that|they)(?:'s|\s+is|\s+are)\b", re.I),
    re.compile(r"\bnot\s+only\b[^.?!]{0,120}\b(?:but|it\s+is|also)\b", re.I),
    re.compile(r"\bnot\s+(?:just|merely|simply)\b", re.I),
    re.compile(r",\s+not\s+\w+", re.I),
    re.compile(r"\brather\s+than\b", re.I),
    # period-joined form — the shape the first prose-touchstone regex missed
    re.compile(r"\bnot\s+\w[^.?!]{0,60}\.\s+(?:It|This|That)(?:'s|\s+is)\b"),
    # reversed order, "X is A. It is not B." — the essay itself uses this mold
    # and the forward-only patterns above never saw it (2026-11-10). The match
    # spans both sentences so `introduced()` compares the whole pair, not the
    # stock fragment ". it is not". The first sentence must make an
    # affirmative is/was/are claim: "Save the file. It is not uploaded
    # automatically." is an instruction, not a pivot (Greptile, 2026-11-24).
    # Contracted claims count too: "The log's permanent.", "It's evidence."
    # Regex cannot tell "the log's permanent" from "the user's guide", so any
    # 's counts. Recall over precision: a missed pivot ships under Mazze's
    # name, a false hit costs one rewrite (decided 2026-11-24 after four
    # rounds of Greptile edge cases on #217).
    re.compile(r"[^.?!;]*(?:\b(?:is|was|are)\b|\w['’](?:s|re)\b)[^.?!;]*[.;]\s+(?:it|this|that|they)(?:['’]s\s+not|\s+(?:is|was|are)\s+not|\s+(?:isn['’]t|wasn['’]t|aren['’]t))\b[^.?!]*", re.I),
    # opening "Not X, Y." — sentence-initial, no "it's" to anchor on (2026-11-10).
    # X runs up to 6 words and the match runs to the sentence end, so
    # "Not a quick fix, a lasting record." fires and `introduced()` compares
    # the whole sentence, not the stub "not a fix, a" (Greptile, 2026-11-24).
    # Named adverbial openers ("Not long ago,", "Not surprisingly,") and a Y that
    # starts a new clause ("..., we saved the file.") are not contrasts.
    re.compile(
        r"(?:^|(?<=[.!?]\s))not\s+"
        r"(?!(?:long\s+ago|yet|now|once|always|until|since|unlike|surprisingly|unsurprisingly|necessarily|really|exactly|quite|entirely)\b)"
        r"(?:a\s+|an\s+|the\s+)?[\w'-]+(?:\s+[\w'-]+){0,5},\s+"
        r"(?!(?:i|we|you|he|she|they|it|there|but)\b)[^.?!]+",
        re.I,
    ),
]
# "a, b, and c" AND the asyndetic "a, b, c" — the first draft of this probe
# only caught the conjoined form and missed "repeated challenges, lost time,
# tools abandoned" (2026-10-30). Probing the probe is the point.
# Items run up to 12 words: the 4-word cap missed "I corrected it, logged the
# correction, and left the original wrong version visible." (2026-11-10).
TRICOLON_ITEM = r"[\w'-]+(?:\s+[\w'-]+){0,11}"
TRICOLON = re.compile(rf"\b{TRICOLON_ITEM},\s+{TRICOLON_ITEM},\s+(?:(?:and|or)\s+)?{TRICOLON_ITEM}[.:;]", re.I)
EM_DASH = re.compile(r"—")
FILLER = re.compile(r"\b(?:truly|crucially|in today's|it's worth noting|delve|landscape|game-?changer|unlock|seamless)\b", re.I)


# ── Pure helpers ──────────────────────────────────────────────────────────
def collect_strings(node, skip_keys=("source", "slug", "url", "theme", "kind")) -> list[str]:
    """Flatten every user-visible string in the slides tree."""
    out: list[str] = []
    if isinstance(node, str):
        out.append(node)
    elif isinstance(node, list):
        for item in node:
            out.extend(collect_strings(item, skip_keys))
    elif isinstance(node, dict):
        for key, value in node.items():
            if key in skip_keys:
                continue
            out.extend(collect_strings(value, skip_keys))
    return out


def normalise(text: str) -> str:
    return re.sub(r"\s+", " ", text.replace("’", "'").replace("*", "")).strip().lower()


def introduced(hit: str, post_norm: str) -> bool:
    """A hit is 'introduced' when its matched text does not occur in the post."""
    return normalise(hit) not in post_norm


def triad_lists(slides: dict) -> list[list[str]]:
    """Every `list` field with exactly three items."""
    return [s["list"] for s in slides["slides"] if isinstance(s.get("list"), list) and len(s["list"]) == 3]


def run_probes(slides: dict, post_text: str) -> dict[str, list[str]]:
    post_norm = normalise(post_text)
    strings = collect_strings(slides)
    report: dict[str, list[str]] = {"negation_pivot": [], "tricolon": [], "triad_list": [], "em_dash": [], "hedge_filler": []}
    for s in strings:
        for pat in NEGATION_PIVOT:
            for m in pat.finditer(s):
                if introduced(m.group(0), post_norm):
                    report["negation_pivot"].append(s)
        for m in TRICOLON.finditer(s):
            if introduced(m.group(0), post_norm):
                report["tricolon"].append(s)
        if EM_DASH.search(s):
            report["em_dash"].append(s)
        if FILLER.search(s):
            report["hedge_filler"].append(s)
    report["triad_list"] = [" | ".join(lst) for lst in triad_lists(slides)]
    return {k: sorted(set(v)) for k, v in report.items()}


NEGATION_CASES = [
    "The control is not a detector. It's a policy.",   # period-joined
    "The control isn't a detector, it's a policy.",    # comma-joined
    "This is not only a tool but a stance.",
    "Govern it as code, not vibes.",
    "The break is the record. It is not the failure.",  # reversed (2026-11-10)
    "The log is a ledger. It’s not a backup.",          # reversed, curly apostrophe
    "The log’s a ledger. It is not a backup.",          # reversed, contracted first claim (2026-11-24)
    "The log’s permanent. It is not temporary.",        # contraction + adjective (2026-11-24)
    "It’s evidence. It is not proof.",                  # contraction + bare noun (2026-11-24)
    "This is a policy. It isn't a detector.",           # reversed, contraction
    "Not a fix, a record.",                             # opening "Not X, Y"
    "Not a quick fix, a lasting record.",               # opening, multiword X (2026-11-24)
    "Not supply, demand.",                              # opening, -ly noun is not an adverb (2026-11-24)
]
TRICOLON_CASES = [
    "What is stored, who can access it, how it ages inside systems you will never see.",
    "It costs time, trust, and money.",
    "It costs repeated challenges, lost time, tools abandoned.",
    "I corrected it, logged the correction, and left the original wrong version visible.",  # long items
]
# Must stay silent: the reversed-pivot pattern needs an affirmative first
# sentence and a negated second one. Known, accepted false hits (recall over
# precision, see NEGATION_PIVOT): a possessive first sentence ("Read the
# user's guide. It is not…") and an unlisted adverb opener ("Not
# unexpectedly, …"). Rewrite the line or add the adverb to the opener list.
CLEAN_CASES = [
    "The break is the record. It is what the check left behind.",
    "Save the file. It is not uploaded automatically.",  # instruction, not a pivot (2026-11-24)
    "Not long ago, we saved the file.",                  # time phrase, not a pivot (2026-11-24)
    "Not surprisingly, the build failed.",               # adverbial opener (2026-11-24)
]
# (slide, post): a pivot the post does not contain verbatim must still fire,
# even when the post holds a pivot with the same opening.
SOURCE_DIFF_CASES = [("Not a fix, a record.", "Not a fix, a workaround.")]


def self_test() -> None:
    """Probe the probe: restated forms of the mold must still fire."""
    post = ""
    for c in NEGATION_CASES:
        hits = run_probes({"slides": [{"body": c}]}, post)["negation_pivot"]
        assert hits, f"probe blind to: {c!r}"
    for c in TRICOLON_CASES:
        hits = run_probes({"slides": [{"body": c}]}, post)["tricolon"]
        assert hits, f"tricolon probe blind to: {c!r}"
    for c in CLEAN_CASES:
        hits = run_probes({"slides": [{"body": c}]}, post)["negation_pivot"]
        assert not hits, f"negation probe false positive on: {c!r}"
    for c, src in SOURCE_DIFF_CASES:
        hits = run_probes({"slides": [{"body": c}]}, src)["negation_pivot"]
        assert hits, f"negation probe exempted a changed pivot: {c!r} vs post {src!r}"


# ── Entry point ───────────────────────────────────────────────────────────
def main(argv: list[str]) -> int:
    if len(argv) != 3:
        print(__doc__)
        return 2
    self_test()
    slides = json.loads(Path(argv[1]).read_text())
    post = Path(argv[2]).read_text()
    report = run_probes(slides, post)
    blocking = report["negation_pivot"] + report["hedge_filler"]
    for probe, hits in report.items():
        print(f"{probe:15} {len(hits)}")
        for h in hits:
            print(f"    · {h}")
    print(f"\nself-test: negation probe {len(NEGATION_CASES)}/{len(NEGATION_CASES)}, "
          f"tricolon probe {len(TRICOLON_CASES)}/{len(TRICOLON_CASES)} restated forms, "
          f"{len(CLEAN_CASES)} clean case(s) silent, "
          f"{len(SOURCE_DIFF_CASES)} changed-pivot case(s) caught")
    return 1 if blocking else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
