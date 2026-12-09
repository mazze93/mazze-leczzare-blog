# CHECKPOINT — CLAUDE.md drift burst

**Last updated:** 2026-12-08 (stage 3)
**Branch:** `docs/claude-md-drift-2026-12-08` off `origin/main` @ `30acd82`
**Worktree:** `~/Projects/tools/worktrees/mazze-leczzare-blog-docs-claude-md-drift`

- [x] 0. Scaffold: journal, worktree, intent row (container INTENTS.md)
- [x] 1. Detector red: §14 structural (`claude_md_structure.py`, 11 fixture tests) + §10 → JSON (0 → 25 live claims verified) + renumber 4b/13; `evidence/01-red.txt` fails on exactly the audit's 8 findings
- [x] 2. Docs green: B, D, E + §13 citation; `evidence/02-green.txt` — only the 2 FieldFigure (C) checks red
- [x] 3. C applied (FieldFigure sanctioned); `npm run docs:check` exit 0 → `evidence/03-final.txt`
- [ ] 4. PR → CI → merge; INTENTS outcome set

## To resume

Read this file, then PLAN.md, then DECISIONS.md. Work only inside the worktree. Before
stage 1, run `bash scripts/ops/check-docs-drift.sh` once to get the pre-change baseline.

## Needs mazze

- ~~C (islands)~~ decided: sanction FieldFigure (see DECISIONS).
- ~~Merge order~~ decided: open this PR only after #259/#260 merge.
- **A (root clone):** carried over from the audit, not part of this burst.
