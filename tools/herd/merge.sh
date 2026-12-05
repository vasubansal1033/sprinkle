#!/usr/bin/env bash
set -euo pipefail
# usage: merge.sh w-t03
name=$1
cd ~/projects/sprinkle
git merge --no-ff "$name" -m "Merge $name"
npm test 2>&1 | tail -n 30
git worktree remove "$HOME/projects/sprinkle-$name"