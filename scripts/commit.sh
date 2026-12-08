#!/usr/bin/env bash
# Commits the given files if they changed and pushes, retrying when another workflow pushed first.
# Each workflow writes only its own files. If two runs of the same workflow race (a queued run starts
# from an older commit), the file is regenerated whole, so this run's fresh copy wins the rebase.
# Usage: scripts/commit.sh "message" file...
set -eu
msg=$1; shift
git add -- "$@"
git diff --cached --quiet && { echo "no changes"; exit 0; }
# set for the repository, not just the commit: the rebase below rewrites commits and needs a committer too
git config user.name "Omshivaprakash"
git config user.email "115216+omshivaprakash@users.noreply.github.com"
git commit -q -m "$msg" -- "$@"
for try in 1 2 3 4 5; do
  git pull --rebase -X theirs -q && git push -q && exit 0 # in a rebase, "theirs" is this run's commit
  git rebase --abort 2>/dev/null || true
  sleep $((try * 7))
done
echo "could not push after 5 tries" >&2; exit 1
