# PLAN — CLAUDE.md drift burst (2026-12-08)

**Ask (restated).** Bring the blog's `CLAUDE.md` back in line with the code, using the
findings in `projects-workspace:docs/audits/claude-md-audit-2026-12-08.md`. The detector
goes first, so that each finding becomes a check that fails before the fix and passes
after it. Then this class of drift can't come back silently. The work is built in scripted
stages that mazze or a cheaper model can rerun without this session.

**In scope (repo `mazze93/mazze-leczzare-blog`, branch `docs/claude-md-drift-2026-12-08`,
worktree `~/Projects/tools/worktrees/mazze-leczzare-blog-docs-claude-md-drift`):**
- `scripts/ops/check-docs-drift.sh`: new structural checks, plus §10 repointed to
  `src/content/work/*.json` (audit fix F)
- `CLAUDE.md`: fixes B (collections), C (islands, once mazze decides), D (routes),
  E (duplicate CarouselStrip bullet, undocumented components)
- `docs/journal/2026-12-08-claude-md-drift/`: this burst, plus the evidence it captures

**Out of scope:** the unregistered root clone `~/Projects/mazze-leczzare-blog` (fix A,
mazze's call), `scan.py` truncation (fix G, skills repo), open PRs #259/#260 (they touch
other parts of CLAUDE.md, so expect a small rebase on whichever lands second).

## Stages (each one ends in a commit and push)

0. **Scaffold.** This journal, the worktree, and the intent row. ✓ when pushed.
1. **Detector, red.** Extend `check-docs-drift.sh`:
   - §13: the collection count that CLAUDE.md claims equals the keys of `export const collections`
   - §14: the islands-discipline list equals the React components mounted with `client:*`
   - §15: no route path appears twice in the Routes table (trailing slash ignored)
   - §16: no `- **\`Component\`**` bullet appears twice
   - §10: read `"tier": "live"` evidence hrefs from `src/content/work/*.json`, and treat
     zero matches as a FAIL
   - renumber the duplicated section headers (two §4, two §10)

   Run it on the unfixed tree, write its output to `evidence/01-red.txt`, and confirm that
   exactly the audit's findings fail, no more and no fewer.
2. **Docs, green.** Edit CLAUDE.md for B, D and E. Run again and write the output to
   `evidence/02-green.txt`. Only §14 may stay red, and only until C is decided.
3. **C.** Apply mazze's decision on the islands. Run a full `npm run docs:check` and
   write the output to `evidence/03-final.txt`.
4. **Ship.** Open a PR, wait for CI (check `mergeStateStatus`, not just the checks), then
   merge. Close out INTENTS.

## Handoff seam

Stage 1's checks are deterministic, so they are the reusable artifact. Stage 2's
"undocumented components" list is bulk work. `scripts/ops/check-docs-drift.sh` §4
already enumerates components, so its output alone could serve as the spec for a
Haiku or on-device pass.

## Constraints

- `check-docs-drift.sh` must be green before the burst checkpoints (BUILD_JOURNAL.md).
- Main is PR-only. Commit and push at every stage boundary.
