#!/usr/bin/env bash
# Commits the given files if they changed and pushes, retrying when another workflow pushed first.
# Each workflow writes only its own files, so the rebase never conflicts.
# Usage: scripts/commit.sh "message" file...
set -eu
msg=$1; shift
git add -- "$@"
git diff --cached --quiet && { echo "no changes"; exit 0; }
git -c user.name="Omshivaprakash" -c user.email="115216+omshivaprakash@users.noreply.github.com" commit -q -m "$msg" -- "$@"
for try in 1 2 3 4 5; do
  git pull --rebase -q && git push -q && exit 0
  git rebase --abort 2>/dev/null || true
  sleep $((try * 7))
done
echo "could not push after 5 tries" >&2; exit 1
