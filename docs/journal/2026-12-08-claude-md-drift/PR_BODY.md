Fixes the CLAUDE.md drift found by the 2026-12-08 audit (`projects-workspace:docs/audits/claude-md-audit-2026-12-08.md`). Each finding was first turned into a check that fails, then fixed, so that drift of the same kind fails `docs:check` from now on.

## What changed
- **`scripts/ops/claude_md_structure.py`** (new, stdlib Python, 11 test cases built in, run with `--self-test`), wired in as **`check-docs-drift.sh` §14**. It checks:
  - the collection count, and that each collection has a table row;
  - that the React components hydrated with `client:*` match both the Interactive islands list and the islands-discipline constraint;
  - that every route file under `src/pages/**` has a Routes row, and no URL appears in two rows;
  - that no component description is duplicated;
  - that the detector's section numbers are unique and every `§N` that CLAUDE.md cites exists.

  §14 fails if the self-test fails, so a broken checker can't report green.
- **§10 was checking nothing.** It read live `/work` tiers from `work.astro`, where they no longer live, and only warned on zero matches. It now reads `src/content/work/*.json` (25 live claims) and **fails** on zero.
- **Section numbers:** the duplicates are fixed (Styles is now 4b, Skill copies is now 13).
- **CLAUDE.md:**
  - four collections, not three, plus a `work` row;
  - the duplicate `/work/research-program-operations/` row removed;
  - `/admin/editorial` added;
  - the two diverged `CarouselStrip` descriptions merged into one;
  - **`FieldFigure` sanctioned as the fifth React island** (owner decision 2026-12-08, reason recorded);
  - the skill-copy check reference updated to §13.

## Proof (`docs/journal/2026-12-08-claude-md-drift/evidence/`)
| Run | Result |
|---|---|
| `01-red.txt`: new checks, docs not yet fixed | fails on exactly the audit's 8 findings, no more and no fewer |
| `02-green.txt`: B, D and E fixed | only the 2 FieldFigure checks still fail |
| `03-final.txt`: C applied | `docs:check` exit 0 |
| `04-rebased.txt`: after #259/#260 merged, rebased onto `02c6b58` | self-test, `docs:check` (57 structural claims, including `/cathedral`), `npm run check` and 336/336 tests all exit 0 |

## Reviewer notes
- One audit item needed no edit. It asked to document the remaining components or mark the list non-exhaustive, and the section already says "Read source for full detail". The reasoning is in the journal's DECISIONS.
- This PR was held until #259/#260 merged, so the only reconciliation needed was one clean rebase.

Directed and owned by Mazze LeCzzare Frazer.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018xHHJQaPWwzaTLxaFVQVxs
