# fixflow

`scripts/ops/fixflow.py` takes one fix from a fresh worktree to a pushed branch with a
PR body. It proves the fix with a check that fails on the base and passes on the
branch. Every step reads state before it acts, so re-running a step is a no-op.

```sh
python3 scripts/ops/fixflow.py --version
python3 scripts/ops/fixflow.py start  fix/thing                    # worktree off origin/main
python3 scripts/ops/fixflow.py prove  fix/thing scripts/ops/x_check.py \
        --expect 'second swap\n\s+expected one POST'                # base fails *this* way
python3 scripts/ops/fixflow.py ship   fix/thing --message msg.txt  # gates, commit, push, PR body
python3 scripts/ops/fixflow.py done   fix/thing                    # after merge: archive
python3 scripts/ops/fixflow.py status fix/thing
```

## Contract

- **Fail loud.** An unexpected state stops the step with `×` and a non-zero exit. It is
  never read as a benign default. Refusals change nothing.
- **A check** is any script run as `CHECK <base_url>`. It exits 0 on pass and 1 when the
  bug is there. It prints `check failed:` when it crashes.
- **Proof** means two things. The check passes on the branch. On the base it exits
  exactly 1 and its output matches `--expect`. Fixflow reports a crash, a traceback, any
  other exit code, or a different failure, but never counts one as proof.
- **Builds are stamped.** `dist/fixflow-stamp.txt` holds a hash of the source state,
  and the preview serves it. A build happens only when the source changes, and a preview
  counts only if it serves the right stamp.
- **Fixflow never deletes anything.** It never merges and never force-pushes. `done`
  checks that the branch's changes are on `origin/main`, stops the branch's preview, and
  pins its commits with an annotated tag, `archive/<branch>`, pushed to origin by name.
  A squash merge, plus GitHub auto-deleting merged branches, leaves those commits nowhere
  else. A tag that exists only on this Mac would die with it. Removing the worktree and branch is mazze's call: `done`
  prints the commands, using `branch -d`, never `-D`.
- **It finds the repo by its remote**, `mazze93/mazze-leczzare-blog`. It looks beside
  the script first, then at `~/Projects/blog/mazze-leczzare-blog`. It never goes by the
  script's location alone.

## Tests

| Test | What it pins | Cost |
|---|---|---|
| `fixflow.py selftest-classify` | 7 base outcomes. Only the expected symptom counts as `reproduced`. | instant |
| `fixflow.py selftest-repo` | Repo resolution. `~/Projects` and non-repos are rejected. | instant |
| `fixflow_selftest.sh` | Replays #247 end to end, with refusals. | about 2 min |

## Versioning

Semver, in `__version__`:

- **Major**: a change to a step's contract that breaks existing use, such as a renamed
  flag or a different exit-code meaning.
- **Minor**: new behaviour, or a step's effects changing in a compatible way.
- **Patch**: a fix that changes no contract.

Each release is an annotated tag, `fixflow-vX.Y.Z`, on the merge commit that ships it,
and is pushed to origin by name (never `--tags`). Old versions stay in git history and
are never overwritten in place.

## Changelog

### 1.1.0 (2026-11-29)

- **Changed: `done` archives and never deletes.** 1.0.0 ran `git worktree remove` and
  `git branch -D`. Now it tags `archive/<branch>`, keeps both, and prints the removal
  commands. The trigger was mazze's instruction "do not delete the work" plus a side-agent
  note that `-D` after a squash merge drops the branch's own commits from the machine.
- **Fixed: repo resolution.** 1.0.0 took the git repo the script file sat in. A copy
  outside the blog resolved `~/Projects`, the workspace container, which is also a git
  repo. It then fetched the wrong remote, compared against a stale `origin/main`, and
  made `done` refuse a merged branch. The refusal was safe, but the resolution was wrong.
  1.1.0 matches on the origin remote and falls back to the registered clone. Pinned by
  `selftest-repo`.
- **Changed: fail loud.** `listeners()` treated any `lsof` error as "port free". Now only
  its no-match exit (1, no output) means free. Any other failure, or an unreadable
  process working directory, stops the run. (mazze, 2026-11-29: "prefer failing loud".)
- **Changed: archive tags are pushed.** `done` pushes `archive/<branch>` by name and checks
  that origin has the same object. If origin already has a different one, it stops rather
  than overwrite it. (A side-agent note: local-only tags die with the laptop.)
- Added `--version` and this document.

### 1.0.0 (2026-11-29, #248, `6a1a275`)

- The four steps, `start`, `prove`, `ship` and `done`; stamped builds and previews; a
  reference worktree for the baseline.
- `--expect`, added in review: a base failure counts as proof only when it shows the
  expected symptom.
- `fixflow_selftest.sh` replaying #247: 10 of 10 steps held.
