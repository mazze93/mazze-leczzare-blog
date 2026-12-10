# CHECKPOINT — CLAUDE.md drift burst

**Last updated:** 2026-12-08 (2026-12-10, stage 4: rebased + green; PR creation blocked by GitHub 500)
**Branch:** `docs/claude-md-drift-2026-12-08` off `origin/main` @ `30acd82`
**Worktree:** `~/Projects/tools/worktrees/mazze-leczzare-blog-docs-claude-md-drift`

- [x] 0. Scaffold: journal, worktree, intent row (container INTENTS.md)
- [x] 1. Detector red: §14 structural (`claude_md_structure.py`, 11 fixture tests) + §10 → JSON (0 → 25 live claims verified) + renumber 4b/13; `evidence/01-red.txt` fails on exactly the audit's 8 findings
- [x] 2. Docs green: B, D, E + §13 citation; `evidence/02-green.txt` — only the 2 FieldFigure (C) checks red
- [x] 3. C applied (FieldFigure sanctioned); `npm run docs:check` exit 0 → `evidence/03-final.txt`
- [~] 4. #259/#260 merged 2026-12-09; clean rebase onto `02c6b58`; self-test, docs:check, check, 336/336 tests all exit 0 → `evidence/04-rebased.txt`. **PR creation fails server-side** (see below); then CI → merge

## To resume (stage 4, a mechanical handoff any model or mazze can run)

The gate is that #259 and #260 are both MERGED or CLOSED. Check with:

    gh pr view 259 -R mazze93/mazze-leczzare-blog --json state -q .state
    gh pr view 260 -R mazze93/mazze-leczzare-blog --json state -q .state

Then run these from the worktree:

    cd ~/Projects/tools/worktrees/mazze-leczzare-blog-docs-claude-md-drift
    git fetch origin && git rebase origin/main
    #   Conflicts are expected only in CLAUDE.md's Routes table and the CI table.
    #   Keep both sides: their new rows (e.g. /cathedral), plus this branch's removal of the
    #   duplicate /work/research-program-operations/ row and the /admin/editorial row.
    python3 -I scripts/ops/claude_md_structure.py --self-test
    npm run -s docs:check        # must print "no drift detected", exit 0
    git push --force-with-lease  # rebased branch, ours only; never force main

If docs:check fails after the rebase, treat it as real drift the other PRs introduced (for
example, a new page without a Routes row). Fix CLAUDE.md, not the checker, and give each
fix its own commit. Then open the PR with base `main` and head
`docs/claude-md-drift-2026-12-08`. Write the body from PLAN.md and the three
evidence files, ending with the attribution lines. Wait for CI, then confirm
`mergeStateStatus` is CLEAN (green checks alone are not enough), then merge. Last,
set the outcome on the container's `docs/journal/INTENTS.md` row for 2026-12-08.

## Stage 4 blocker (2026-12-10 17:10 UTC)

Every way of creating the PR failed, and nothing was created (`gh pr list --head` returned empty):
- github-mcp-gateway: "authorization … expired and could not be refreshed" (failed twice,
  so it is a real lapse, not a race). It needs a reconnect, which is mazze's call.
- `gh pr create`: GraphQL "Something went wrong" (`E167:2009:657F:153A7:6B1ADD05`,
  `E17D:34B03B:1C7523E:513D34A:6B1ADD2D`).
- REST `POST /pulls` with a one-line body: HTTP 500. That rules out the body content.

At the same time, the branch is on the remote at `b1846da`, `GET compare/main...branch` returns
200, and githubstatus.com says "All Systems Operational". So the failure is specific to PR
creation on this repo. A GitHub App or webhook that fires on PR creation is the first
suspect; this is unverified.

To retry, run:

    gh pr create -R mazze93/mazze-leczzare-blog --base main \
      --head docs/claude-md-drift-2026-12-08 \
      --title "docs(claude-md): fix audit drift, and add checks so it can't recur" \
      --body-file docs/journal/2026-12-08-claude-md-drift/PR_BODY.md

Or use the web: https://github.com/mazze93/mazze-leczzare-blog/compare/main...docs/claude-md-drift-2026-12-08

## Needs mazze

- ~~C (islands)~~ decided: sanction FieldFigure (see DECISIONS).
- ~~Merge order~~ decided: open this PR only after #259/#260 merge.
- **A (root clone):** carried over from the audit, not part of this burst.
