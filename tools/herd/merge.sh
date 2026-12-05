#!/usr/bin/env bash
# usage: merge.sh w-t03
set -euo pipefail

name="${1:?branch name required, e.g. w-t03}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
dir="${SPRINKLE_WORKTREE_DIR:-$(dirname "$ROOT")}/sprinkle-${name}"

cd "$ROOT"
git checkout main
git merge --no-ff "$name" -m "Merge $name"
if [[ -f package.json ]]; then
  npm test 2>&1 | tail -n 30
fi
if [[ -d "$dir" ]]; then
  git worktree remove "$dir" 2>/dev/null || true
fi