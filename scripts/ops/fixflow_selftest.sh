#!/usr/bin/env bash
# Replays a merged fix through fixflow.py and checks each step's contract:
#   prove counts only the expected symptom on the base as proof (not a crash,
#   a tool failure or a different failure); it holds on the pre-fix base; a
#   second prove reuses builds; a base that already passes is refused; start
#   is idempotent; done refuses a branch that was never pushed.
# Default replay: #247 (admin Sign out), fix 882e428 over pre-fix 512e531.
#   scripts/ops/fixflow_selftest.sh [FIX_REF] [PRE_FIX_REF] [CHECK] [EXPECT_REGEX]
# Leaves the throwaway worktree and branch for inspection; remove with
#   git worktree remove <path> && git branch -D fixflow-selftest
set -uo pipefail
cd "$(dirname "$0")/../.."
FIX=${1:-882e428} PRE=${2:-512e531} CHECK=${3:-scripts/ops/logout_check.py}
EXPECT=${4:-'second swap\n\s+expected one POST'}
B=fixflow-selftest
ff() { python3 scripts/ops/fixflow.py "$@"; }
fail=0
step() {  # step <name> <expected exit: 0|1> <cmd...>
  local name=$1 want=$2; shift 2
  local s; s=$(date +%s)
  "$@"; local got=$?
  local mark="✓"; if [ "$got" != "$want" ]; then mark="×"; fail=1; fi
  echo "$mark $name: exit $got (want $want), $(( $(date +%s) - s ))s"
  echo
}
step "start"                         0 ff start "$B" --from "$FIX"
step "version"                       0 ff --version
step "classifier: non-bug failures aren't proof" 0 ff selftest-classify
step "repo resolution (1.0.0 bug)"  0 ff selftest-repo
step "prove without --expect refused" 1 ff prove "$B" --base "$PRE" "$CHECK"
step "prove: pre-fix fails, fix passes" 0 ff prove "$B" --base "$PRE" "$CHECK" --expect "$EXPECT"
step "prove again (no rebuild)"      0 ff prove "$B" --base "$PRE" "$CHECK" --expect "$EXPECT"
step "prove: wrong symptom refused"  1 ff prove "$B" --base "$PRE" "$CHECK" --expect 'no such symptom'
step "prove: base already fixed"     1 ff prove "$B" --base "$FIX" "$CHECK" --expect "$EXPECT"
step "start again (no-op)"           0 ff start "$B" --from "$FIX"
step "status"                        0 ff status "$B"
step "done refuses unpushed"         1 ff done "$B"
[ $fail = 0 ] && echo "selftest: all steps held" || echo "selftest: FAILED"
exit $fail
