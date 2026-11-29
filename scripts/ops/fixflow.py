#!/usr/bin/env python3
"""One fix, start to PR, without the ad hoc plumbing.

    fixflow.py start  <branch> [--from REF]       worktree off origin/main (or REF)
    fixflow.py prove  <branch> [--base REF] CHECK...  main fails, branch passes
    fixflow.py ship   <branch> --message FILE      gates, commit, push, PR body
    fixflow.py done   <branch>                     stop preview, archive (never delete)
    fixflow.py status <branch>

Every step reads state before acting, so re-running one is a no-op, not a
repeat. A CHECK is any script called as `CHECK <base_url>` that exits 0 or 1
(scripts/ops/login_check.py, logout_check.py). Checks always run from the
branch worktree, so a new check can prove a bug on a base that predates it.

Never merges, never force-pushes, never deletes anything: the PR and the
merge are separate, explicit steps. `done` checks the branch is on
origin/main, stops its preview and pins its commits with a local
`archive/<branch>` tag; removing the worktree and branch is left to mazze.
Version history: scripts/ops/FIXFLOW.md.

Builds are stamped: dist/fixflow-stamp.txt holds a hash of the source state the
build came from (HEAD tree + uncommitted changes), and is served by the
preview, so "is this server serving this build" is a fetch, not a guess.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
import time
import urllib.request
import zlib
from pathlib import Path

__version__ = "1.1.0"  # semver; history in scripts/ops/FIXFLOW.md

PLAYWRIGHT = "playwright==1.65.2"
WT_ROOT = Path.home() / "Projects/tools/worktrees"
REGISTERED_CLONE = Path.home() / "Projects/blog/mazze-leczzare-blog"
ORIGIN_SLUG = "mazze93/mazze-leczzare-blog"
REPO_NAME = "mazze-leczzare-blog"
REF_PORT = 4398
TRAILER = ("Signed-off-by: Mazze LeCzzare Frazer <mazze@mazzeleczzare.com>",
           "Co-Authored-By: ", "Claude-Session: ")
OWNER_LINE = "Directed and owned by Mazze LeCzzare Frazer."


class Stop(Exception):
    """A refusal: state isn't what this step needs. Nothing was changed."""


def sh(cmd: list[str], cwd: Path | None = None, check: bool = True,
       quiet: bool = False) -> subprocess.CompletedProcess:
    if not quiet:
        print(f"  → {' '.join(cmd)}" + (f"   ({cwd.name})" if cwd else ""))
    p = subprocess.run(cmd, cwd=cwd, text=True, capture_output=True)
    if check and p.returncode:
        raise Stop(f"{cmd[0]} failed ({p.returncode}):\n{(p.stdout + p.stderr)[-1500:]}")
    return p


def git(*args: str, cwd: Path, check: bool = True) -> str:
    return sh(["git", *args], cwd=cwd, check=check, quiet=True).stdout.strip()


def resolve_repo(start: Path) -> Path | None:
    """The blog's main clone, as seen from `start`, or None if `start` isn't in it.

    Identified by its origin remote, not by location: ~/Projects is itself a
    git repo (the workspace container), so "the repo this file sits in" was
    wrong for any copy of the script outside the blog (the 1.0.0 bug).
    """
    if not start.is_dir():
        return None
    p = sh(["git", "rev-parse", "--path-format=absolute", "--git-common-dir"],
           cwd=start, check=False, quiet=True)
    if p.returncode:
        return None
    common = Path(p.stdout.strip())
    root = common.parent if common.name == ".git" else common
    url = sh(["git", "remote", "get-url", "origin"], cwd=root, check=False, quiet=True).stdout
    return root if url.strip().removesuffix(".git").endswith(ORIGIN_SLUG) else None


def main_repo() -> Path:
    for start in (Path(__file__).resolve().parent, REGISTERED_CLONE):
        if (repo := resolve_repo(start)) is not None:
            return repo
    raise Stop(f"can't find a clone whose origin is {ORIGIN_SLUG} "
               f"(looked beside this script and at {REGISTERED_CLONE})")


def wt_path(branch: str) -> Path:
    return WT_ROOT / f"{REPO_NAME}-{branch.replace('/', '-')}"


def port_for(branch: str) -> int:
    return 4400 + (zlib.crc32(branch.encode()) % 200) * 2


def require_wt(branch: str) -> Path:
    p = wt_path(branch)
    if not p.exists():
        raise Stop(f"no worktree at {p}; run `start {branch}` first")
    head = git("rev-parse", "--abbrev-ref", "HEAD", cwd=p)
    if head != branch:
        raise Stop(f"{p} is on {head}, not {branch}")
    return p


# ── build + preview ──────────────────────────────────────────────────────────

def source_key(wt: Path) -> str:
    h = hashlib.sha256(git("rev-parse", "HEAD^{tree}", cwd=wt).encode())
    h.update(sh(["git", "diff", "HEAD", "--binary"], cwd=wt, quiet=True).stdout.encode())
    for f in sorted(git("ls-files", "--others", "--exclude-standard", cwd=wt).splitlines()):
        h.update(f.encode())
        h.update((wt / f).read_bytes())
    return h.hexdigest()[:16]


def ensure_deps(wt: Path) -> None:
    lock = hashlib.sha256((wt / "package-lock.json").read_bytes()).hexdigest()
    stamp = wt / "node_modules/.fixflow-lock"
    if stamp.exists() and stamp.read_text() == lock:
        return
    sh(["npm", "ci", "--silent"], cwd=wt)
    stamp.write_text(lock)


def ensure_build(wt: Path, script: str = "build") -> str:
    key = source_key(wt)
    stamp = wt / "dist/fixflow-stamp.txt"
    if script == "build" and stamp.exists() and stamp.read_text() == key:
        print(f"  ✓ build current ({wt.name} @ {key})")
        return key
    ensure_deps(wt)
    sh(["npm", "run", "-s", script], cwd=wt)
    stamp.write_text(key)  # the build wipes dist/, so always rewrite
    return key


def served_stamp(port: int) -> str | None:
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/fixflow-stamp.txt", timeout=2) as r:
            return r.read().decode().strip()
    except Exception:
        return None


def listeners(port: int) -> list[tuple[int, str]]:
    """(pid, cwd) of each process listening on port.

    Fails loud: lsof exits 1 with no output when nothing listens, and that is
    the only failure read as "port free". Any other failure stops the run, so
    a broken lsof can't pass for an idle port.
    """
    p = sh(["lsof", "-ti", f"tcp:{port}", "-sTCP:LISTEN"], check=False, quiet=True)
    if p.returncode not in (0, 1) or (p.returncode == 1 and (p.stdout + p.stderr).strip()):
        raise Stop(f"lsof failed on port {port} ({p.returncode}): {(p.stdout + p.stderr).strip()}")
    out = []
    for pid in p.stdout.split():
        cwd = sh(["lsof", "-a", "-p", pid, "-d", "cwd", "-Fn"], quiet=True).stdout
        where = next((l[1:] for l in cwd.splitlines() if l.startswith("n")), None)
        if where is None:
            raise Stop(f"can't read the working directory of pid {pid} on port {port}")
        out.append((int(pid), where))
    return out


def stop_preview(port: int, wt: Path) -> None:
    for pid, cwd in listeners(port):
        if Path(cwd).resolve() != wt.resolve():
            raise Stop(f"port {port} belongs to pid {pid} in {cwd}, not {wt}; not killing it")
        sh(["kill", str(pid)])


def ensure_preview(wt: Path, port: int, key: str) -> str:
    url = f"http://127.0.0.1:{port}"
    if served_stamp(port) == key:
        print(f"  ✓ preview {url} serves {key}")
        return url
    if listeners(port):
        stop_preview(port, wt)  # refuses if the port is someone else's
        time.sleep(1)
    print(f"  → astro preview --port {port}   ({wt.name})")
    subprocess.Popen(["npx", "astro", "preview", "--port", str(port), "--host", "127.0.0.1"],
                     cwd=wt, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                     start_new_session=True)
    for _ in range(40):
        if served_stamp(port) == key:
            return url
        time.sleep(0.5)
    raise Stop(f"preview on {port} never served stamp {key}")


def ensure_ref(base: str) -> tuple[Path, str]:
    """A detached worktree at `base`, built, previewed on REF_PORT."""
    repo = main_repo()
    sha = git("rev-parse", base, cwd=repo)
    ref = WT_ROOT / f"{REPO_NAME}-ref"
    if not ref.exists():
        sh(["git", "worktree", "add", "--detach", str(ref), sha], cwd=repo)
    elif git("rev-parse", "HEAD", cwd=ref) != sha:
        if git("status", "--porcelain", cwd=ref):
            raise Stop(f"{ref} has local changes; it's a read-only baseline, inspect it")
        sh(["git", "checkout", "-q", "--detach", sha], cwd=ref)
    key = ensure_build(ref)
    return ref, ensure_preview(ref, REF_PORT, key)


# ── steps ────────────────────────────────────────────────────────────────────

def cmd_start(a: argparse.Namespace) -> int:
    repo, wt = main_repo(), wt_path(a.branch)
    sh(["git", "fetch", "-q", "origin"], cwd=repo)
    if wt.exists():
        require_wt(a.branch)
        print(f"  ✓ worktree exists: {wt}")
    elif git("branch", "--list", a.branch, cwd=repo):
        sh(["git", "worktree", "add", str(wt), a.branch], cwd=repo)
    else:
        sh(["git", "worktree", "add", "-b", a.branch, str(wt), a.from_ref], cwd=repo)
    exclude = Path(git("rev-parse", "--path-format=absolute", "--git-path", "info/exclude", cwd=wt))
    if ".fixflow/" not in exclude.read_text(errors="replace").splitlines():
        with exclude.open("a") as f:
            f.write("\n.fixflow/\n")
    ensure_deps(wt)
    print(f"✓ {wt}  (preview port {port_for(a.branch)})")
    return 0


def run_check(wt: Path, check: str, url: str) -> tuple[int, str]:
    if not (wt / check).exists():
        raise Stop(f"{check} not found in {wt}")
    p = sh(["uv", "run", "-q", "--with", PLAYWRIGHT, "python", check, url], cwd=wt,
           check=False, quiet=True)
    return p.returncode, (p.stdout + p.stderr).strip()


# A check signals "the bug is here" by exiting exactly 1 with scenario lines.
# `check failed:` is what the ops checks print when they crash (page missing,
# selector gone, timeout), and any other exit code is the tool itself failing
# (uv, Python, an install). Neither is evidence of the bug.
CRASH = re.compile(r"^\s*check failed:|Traceback \(most recent call last\)", re.M)


def classify_base(rc: int, out: str, expect: str) -> str:
    """'reproduced' only when the base fails the way the bug predicts."""
    if rc == 0:
        return "passes"          # proves nothing: the bug isn't on the base
    if rc != 1 or CRASH.search(out):
        return "broken"          # failed for a reason other than the bug
    if not re.search(expect, out, re.M):
        return "other-failure"   # failed, but not with the expected symptom
    return "reproduced"


BASE_WHY = {"passes": "base already passes: proves nothing",
            "broken": "base check crashed or the tool failed: not evidence",
            "other-failure": "base failed, but not with --expect's symptom"}


def cmd_prove(a: argparse.Namespace) -> int:
    if not a.no_baseline and len(a.expect) != len(a.checks):
        raise Stop("give one --expect REGEX per check: the failure the bug produces on the "
                   "base (e.g. 'second swap\\n\\s+expected one POST'). Any failure is not proof.")
    for e in a.expect:
        re.compile(e)
    wt = require_wt(a.branch)
    key = ensure_build(wt)
    url = ensure_preview(wt, port_for(a.branch), key)
    ref_url = None
    if not a.no_baseline:
        _, ref_url = ensure_ref(a.base)
    rows, ok = [], True
    for i, check in enumerate(a.checks):
        b_rc, b_out = run_check(wt, check, url)
        if ref_url:
            r_rc, r_out = run_check(wt, check, ref_url)
            base_state = classify_base(r_rc, r_out, a.expect[i])
        else:
            r_rc, r_out, base_state = -1, "(skipped)", "skipped"
        good = b_rc == 0 and not CRASH.search(b_out) and base_state in ("reproduced", "skipped")
        ok &= good
        rows.append({"check": check, "expect": a.expect[i] if a.expect else None,
                     "base_state": base_state, "base_rc": r_rc, "branch_passed": b_rc == 0,
                     "base_passed": r_rc == 0,
                     "base_out": r_out, "branch_out": b_out, "verdict": good})
    print(f"\n| check | {a.base} | {a.branch} | verdict |\n|---|---|---|---|")
    for r in rows:
        why = "" if r["verdict"] else (" (branch fails)" if not r["branch_passed"]
                                       else f" ({BASE_WHY.get(r['base_state'], '')})")
        print(f"| `{Path(r['check']).name}` | {r['base_state']} "
              f"| {'pass' if r['branch_passed'] else 'fail'}"
              f" | {'✓' if r['verdict'] else '×'}{why} |")
    for r in rows:
        if not r["verdict"]:
            print(f"\n── {r['check']} on branch ──\n{r['branch_out']}\n── on base ──\n{r['base_out']}")
    out = wt / ".fixflow"
    out.mkdir(exist_ok=True)
    (out / "prove.json").write_text(json.dumps(
        {"key": key, "base": a.base, "base_sha": git("rev-parse", a.base, cwd=wt),
         "ok": ok, "rows": rows}, indent=2))
    return 0 if ok else 1


def cmd_ship(a: argparse.Namespace) -> int:
    wt = require_wt(a.branch)
    msg = Path(a.message).read_text()
    lines = msg.rstrip().splitlines()
    if not lines or len(lines[0]) > 72:
        raise Stop("commit subject missing or over 72 chars")
    idx = [next((i for i, l in enumerate(lines) if l.startswith(t)), -1) for t in TRAILER]
    if -1 in idx or idx != sorted(idx):
        raise Stop("trailer must be Signed-off-by (mazze), then Co-Authored-By, then Claude-Session")
    proof = wt / ".fixflow/prove.json"
    if not proof.exists():
        raise Stop("no prove result; run `prove` first")
    p = json.loads(proof.read_text())
    if not p["ok"] or p["key"] != source_key(wt):
        raise Stop("prove result is failing or stale for the current source; re-run `prove`")
    key = ensure_build(wt, script="check")  # astro build && tsc
    sh(["npm", "run", "-s", "docs:check"], cwd=wt)
    if key != p["key"]:
        raise Stop("source changed during the gates; re-run `prove`")
    if git("status", "--porcelain", cwd=wt):
        sh(["git", "add", "-A"], cwd=wt)
        sh(["git", "commit", "-q", "-F", str(Path(a.message).resolve())], cwd=wt)
    else:
        print("  ✓ nothing to commit")
    upstream = git("rev-parse", "@{u}", cwd=wt, check=False)
    if upstream != git("rev-parse", "HEAD", cwd=wt):
        sh(["git", "push", "-q", "-u", "origin", a.branch], cwd=wt)  # never --force
    else:
        print("  ✓ already pushed")
    session = next(l for l in lines if l.startswith("Claude-Session: ")).split(": ", 1)[1]
    body_lines = lines[1:idx[0]]
    table = ["| check | base | expected symptom on base | branch |", "|---|---|---|---|"] + [
        f"| `{Path(r['check']).name}` | {r['base_state']} | "
        f"{'`' + r['expect'].replace('|', '\\|') + '`' if r['expect'] else '—'} "
        f"| {'pass' if r['branch_passed'] else 'fail'} |" for r in p["rows"]]
    body = "\n".join(body_lines).strip() + (
        f"\n\n## Proof (`fixflow.py prove`, base `{p['base_sha'][:7]}`)\n\n" + "\n".join(table)
        + "\n\n`npm run check` and `npm run docs:check` pass.\n\n"
        f"{OWNER_LINE}\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)\n\n{session}\n")
    (wt / ".fixflow/pr.md").write_text(body)
    print(f"✓ pushed {git('rev-parse', '--short', 'HEAD', cwd=wt)}; PR title: {lines[0]}\n"
          f"  PR body: {wt / '.fixflow/pr.md'}")
    return 0


def cmd_done(a: argparse.Namespace) -> int:
    repo, wt = main_repo(), require_wt(a.branch)
    sh(["git", "fetch", "-q", "origin"], cwd=repo)
    if git("status", "--porcelain", cwd=wt):
        raise Stop(f"{wt} has uncommitted changes")
    if git("rev-parse", "@{u}", cwd=wt, check=False) != git("rev-parse", "HEAD", cwd=wt):
        raise Stop("HEAD isn't pushed to its upstream")
    base = git("merge-base", "origin/main", "HEAD", cwd=wt)
    files = git("diff", "--name-only", base, "HEAD", cwd=wt).splitlines()
    if files and sh(["git", "diff", "--quiet", "HEAD", "origin/main", "--", *files],
                    cwd=wt, check=False, quiet=True).returncode:
        raise Stop("the branch's changes aren't on origin/main (unmerged, or main moved on "
                   "those files since); remove by hand if you mean it")
    # Archive, never delete (mazze, 2026-11-29: "do not delete the work").
    # A squash merge leaves the branch's own commits nowhere but here, and
    # GitHub auto-deletes merged branches, so pin them with a tag and push it:
    # a tag only on this Mac dies with the Mac (the repo already keeps its
    # archive/* tags on origin). The worktree and branch stay; removing them
    # is mazze's call, printed below.
    stop_preview(port_for(a.branch), wt)
    tag, head = f"archive/{a.branch}", git("rev-parse", "HEAD", cwd=wt)
    existing = git("rev-parse", "-q", "--verify", f"refs/tags/{tag}^{{commit}}", cwd=repo, check=False)
    if existing and existing != head:
        raise Stop(f"tag {tag} already pins {existing[:7]}, not HEAD {head[:7]}; inspect it")
    if not existing:
        sh(["git", "tag", "-a", tag, head, "-m",
            f"fixflow done: {a.branch} merged to origin/main; archived, not deleted"], cwd=repo)
    push_tag(repo, tag)
    print(f"✓ archived {a.branch} @ {head[:7]} as tag {tag} (on origin); worktree and branch kept\n"
          f"  To remove them yourself:\n"
          f"    git -C {repo} worktree remove {wt}\n"
          f"    git -C {repo} branch -d {a.branch}   # -d, not -D: the tag keeps the commits")
    return 0


def push_tag(repo: Path, tag: str) -> None:
    """Push one tag by name (never --tags) and confirm origin has the same object."""
    local = git("rev-parse", f"refs/tags/{tag}", cwd=repo)
    remote = git("ls-remote", "origin", f"refs/tags/{tag}", cwd=repo).split()
    if remote and remote[0] == local:
        return
    if remote:
        raise Stop(f"origin's {tag} is {remote[0][:7]}, local is {local[:7]}; not overwriting it")
    sh(["git", "push", "-q", "origin", f"refs/tags/{tag}"], cwd=repo)
    remote = git("ls-remote", "origin", f"refs/tags/{tag}", cwd=repo).split()
    if not remote or remote[0] != local:
        raise Stop(f"pushed {tag} but origin doesn't show it")


def cmd_status(a: argparse.Namespace) -> int:
    wt, port = wt_path(a.branch), port_for(a.branch)
    print(f"worktree  {wt} ({'present' if wt.exists() else 'absent'})")
    if wt.exists():
        key = source_key(wt)
        built = (wt / "dist/fixflow-stamp.txt").read_text() if (wt / "dist/fixflow-stamp.txt").exists() else None
        print(f"source    {key}  build {'current' if built == key else built or 'none'}")
        print(f"preview   :{port} serves {served_stamp(port) or 'nothing'}")
        proof = wt / ".fixflow/prove.json"
        if proof.exists():
            p = json.loads(proof.read_text())
            print(f"prove     {'ok' if p['ok'] else 'FAILED'} vs {p['base_sha'][:7]}"
                  f"{'' if p['key'] == key else ' (stale)'}")
    print(f"ref       :{REF_PORT} serves {served_stamp(REF_PORT) or 'nothing'}")
    return 0


def selftest_classify() -> int:
    """Each way a base can fail that is NOT the bug must not count as proof."""
    bug = "✓ full load\n× second swap\n    expected one POST to /api/logout, saw []\n"
    exp = r"second swap\n\s+expected one POST"
    cases = [
        ("real symptom", 1, bug, "reproduced"),
        ("base passes", 0, "✓ full load\n✓ second swap\n", "passes"),
        ("check crashed", 1, "× second swap\n    check failed: Timeout 30000ms exceeded\n", "broken"),
        ("python traceback", 1, "Traceback (most recent call last):\n  ...\nImportError: x\n", "broken"),
        ("uv/tool failure", 2, "error: Failed to download playwright\n", "broken"),
        ("command not found", 127, "", "broken"),
        ("wrong symptom", 1, "× full load\n    stayed on /admin/ after a successful sign out\n",
         "other-failure"),
    ]
    bad = 0
    for name, rc, out, want in cases:
        got = classify_base(rc, out, exp)
        bad += got != want
        print(f"{'✓' if got == want else '×'} {name}: {got} (want {want})")
    return 1 if bad else 0


def selftest_repo() -> int:
    """1.0.0 regression: a copy outside the blog resolved ~/Projects as the repo."""
    here = Path(__file__).resolve().parent
    cases = [
        ("this script's own worktree", here, "blog"),
        ("~/Projects (a different git repo)", Path.home() / "Projects", None),
        ("~/Projects/tools/worktrees (inside that repo)", WT_ROOT, None),
        ("home (not a repo)", Path.home(), None),
        ("registered clone", REGISTERED_CLONE, "blog"),
    ]
    bad = 0
    for name, start, want in cases:
        got = resolve_repo(start)
        ok = (got is None) if want is None else (got is not None and resolve_repo(got) == got)
        bad += not ok
        print(f"{'✓' if ok else '×'} {name}: {got or 'rejected'}")
    try:
        print(f"✓ main_repo() → {main_repo()}")
    except Stop as e:
        print(f"× main_repo(): {e}")
        bad += 1
    return 1 if bad else 0


def main() -> int:
    ap = argparse.ArgumentParser(description=(__doc__ or "").split("\n\n")[0])
    ap.add_argument("--version", action="version", version=f"fixflow {__version__}")
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("start"); s.add_argument("branch"); s.add_argument("--from", dest="from_ref", default="origin/main")
    s = sub.add_parser("prove"); s.add_argument("branch"); s.add_argument("checks", nargs="+")
    s.add_argument("--base", default="origin/main"); s.add_argument("--no-baseline", action="store_true")
    s.add_argument("--expect", action="append", default=[], metavar="REGEX",
                   help="per check, in order: the failure the bug must produce on the base")
    sub.add_parser("selftest-classify")
    sub.add_parser("selftest-repo")
    s = sub.add_parser("ship"); s.add_argument("branch"); s.add_argument("--message", required=True)
    for name in ("done", "status"):
        sub.add_parser(name).add_argument("branch")
    a = ap.parse_args()
    if a.cmd == "selftest-classify":
        return selftest_classify()
    if a.cmd == "selftest-repo":
        return selftest_repo()
    if not re.fullmatch(r"[\w./-]+", a.branch) or ".." in a.branch:
        print(f"× bad branch name: {a.branch}")
        return 2
    try:
        return {"start": cmd_start, "prove": cmd_prove, "ship": cmd_ship,
                "done": cmd_done, "status": cmd_status}[a.cmd](a)
    except Stop as e:
        print(f"× {e}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
