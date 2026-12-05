#!/usr/bin/env bash
# usage: cleanup-worktrees.sh  — remove sprinkle-w-t* worktrees and merged w-t* branches
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BASE="$(dirname "$ROOT")"

cd "$ROOT"
for dir in "$BASE"/sprinkle-w-t*; do
  [[ -d "$dir" ]] || continue
  echo "Removing worktree $dir"
  git worktree remove "$dir" --force
done

for b in $(git branch --list 'w-t*'); do
  b="${b#\* }"
  git branch -d "$b" 2>/dev/null || echo "skip branch $b (not fully merged?)"
done

git worktree list
echo "Done."