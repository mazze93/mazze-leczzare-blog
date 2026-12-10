# DECISIONS — CLAUDE.md drift burst

Append-only. `date · decision · why · how to reverse`.

## 2026-12-08 · Load-bearing assumption: nobody has fixed this drift yet

**Assumption.** No branch or open PR already fixes the collections, islands, route or
CarouselStrip drift, and none already repoints detector §10.
**Checked.** Two open PRs touch `CLAUDE.md`: #260 `claude/ci-qol-1796400441` and #259
`claude/project-thread-2kmgjb`. Their diffs add `/cathedral`, the cathedral scripts,
CI rows, and Header/Footer rewrites. Neither touches the collections, islands, the
duplicate route row, CarouselStrip, or §10. Twelve other remote branches differ from main
on CLAUDE.md, but all of them are from 2026-11-29 or earlier, and the drift is still
present on `origin/main` @ `30acd82`. **The assumption holds.** Expect a textual
rebase against #259/#260 in the Routes table.

## 2026-12-08 · Work in a fresh worktree off origin/main, not in the registered clone

**Why.** The registered clone has `journal/apex-navigation-plan` checked out, and that
branch isn't merged. Editing there would tangle this burst with the apex plan.
**Reverse.** `git worktree remove` the path in PLAN.md and delete the branch.

## 2026-12-08 · The intent row goes in the container's INTENTS.md, not the blog's

**Why.** `docs/journal/INTENTS.md` exists only on the unmerged apex branch. Creating it on
main here would cause an add/add conflict when apex lands. The container's
`~/Projects/docs/journal/INTENTS.md` exists, and `ws abandoned` reads it.
**Reverse.** Move the row once apex merges.

## 2026-12-08 · Detector first: every finding becomes a failing check before it is fixed

**Why.** The 11-25 audit flagged this drift, and nothing landed in 13 days. A finding in a
report decays. A failing check in `docs:check` (which CI runs) does not. The red run is
also the evidence that each check actually detects its case.
**Reverse.** Delete §13–§16 and restore §10 from git.

## 2026-12-08 · Recommendation on C: sanction FieldFigure as the fifth island

**Evidence.** `3d7385e` (2026-08-02) was "hydrate the masthead field-line plate as a React
island". Its doc comment states why it needs hydration: it draws itself in, breathes, and
leans toward the pointer. It was a deliberate design decision, and the docs didn't keep
up. It is not a rule violation. **Pending mazze's decision.**

## 2026-12-08 · Merge order against #259/#260: land this burst after them (pending mazze)

**Why.** Both PRs edit the Routes table (`/cathedral` row) and rewrite the Header/Footer
bullets. This burst touches only the `/work/research-program-operations` and `/admin`
rows, the collections section, the islands lines and the CarouselStrip bullets, so it
doesn't touch Header/Footer at all. The overlap is textual, in the Routes table, and
small. If #259/#260 land first, the only resolution needed is a rebase of this branch,
which the detector re-verifies. If this burst lands first, two PRs from other sessions
each need a hand-resolve. Those PRs aren't this session's to merge.
**Reverse.** n/a. This is an ordering choice. The detector stays valid either way.

## 2026-12-08 · mazze decided: sanction FieldFigure; drift PR waits for #259/#260

The answers came at the Phase 0 gate. FieldFigure becomes the fifth sanctioned island.
This branch is pushed as it goes, but the PR opens only once #259 and #260 are merged.

## 2026-12-08 · Structural checks live in Python, not in the bash detector

**Why.** These checks parse Markdown tables and TS imports. In bash/awk they would be
untestable, and §10's awk extractor going silently blind is the example. As a stdlib-only
Python module with `--self-test` fixtures, each check is proven to fail on its own drift
case. §14 runs the self-test first and fails if the checker itself is broken. CI
(ubuntu-latest) has python3.
**Reverse.** Delete §14 and `scripts/ops/claude_md_structure.py`.

## 2026-12-08 · Renumbered detector sections: Styles 4→4b, Skill copies 10→13

**Why.** There were two §4s and two §10s. CLAUDE.md cites "§10" for the skill-copy check,
which was ambiguous. 4b keeps §5–§12 stable, because CLAUDE.md cites §8, §9 and §12.
The skill-copy citation changes to §13 in stage 2. The new `sections` check fails on a
duplicate number or a citation of a section that doesn't exist.
**Reverse.** Restore the headers from git.

## 2026-12-08 · Audit fix E, second half (undocumented components): no change, on purpose

**Why.** The Components section opens with "Read source for full detail — these are the
non-obvious points". It already says it isn't exhaustive. The 12-08 audit item that
asked to "add the components or mark the list non-exhaustive" was already satisfied, so
the audit overreached here. Only the duplicated CarouselStrip bullet was real drift. It
was merged so the first bullet's CI/`astro:page-load` text and the second bullet's
per-deck theme text both survive. The structural checker deliberately doesn't require
every component to be documented.

## 2026-12-10 · Widen docs-integrity path triggers to what the checks read
- **Decision:** add `scripts/ops/claude_md_structure.py`, `src/**/*.astro|tsx|jsx`, `src/content/work/**` to both path filters.
- **Why:** a side-agent note warned the stricter check would redden unrelated PRs. Verified against the script: external 401/403/429/timeouts only warn (since 2026-09-17); the real cause was the filter — a PR adding an island or a live claim never ran the check, so the *next* PR inherited the failure.
- **Reverse:** drop the five entries from `.github/workflows/docs-integrity.yml`.
