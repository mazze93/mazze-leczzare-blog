# CHECKPOINT — CLAUDE.md drift burst

**Last updated:** 2026-12-08 (stage 0)
**Branch:** `docs/claude-md-drift-2026-12-08` off `origin/main` @ `30acd82`
**Worktree:** `~/Projects/tools/worktrees/mazze-leczzare-blog-docs-claude-md-drift`

- [x] 0. Scaffold: journal, worktree, intent row (container INTENTS.md)
- [ ] 1. Detector red: §13–§16 + §10 → JSON; `evidence/01-red.txt`
- [ ] 2. Docs green: B, D, E; `evidence/02-green.txt`
- [ ] 3. C applied; `npm run docs:check` → `evidence/03-final.txt`
- [ ] 4. PR → CI → merge; INTENTS outcome set

## To resume

Read this file, then PLAN.md, then DECISIONS.md. Work only inside the worktree. Before
stage 1, run `bash scripts/ops/check-docs-drift.sh` once to get the pre-change baseline.

## Needs mazze

- **C (islands):** sanction `FieldFigure` as the fifth React island (recommended), or
  replace it with a vanilla script. See DECISIONS.
- **A (root clone):** carried over from the audit, not part of this burst.
