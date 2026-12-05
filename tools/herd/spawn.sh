#!/usr/bin/env bash
# usage: spawn.sh T03 composer-2.5-fast
set -euo pipefail

task="${1:?task id required, e.g. T03}"
model="${2:-composer-2.5-fast}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
name="w-$(echo "$task" | tr 'A-Z' 'a-z')"
dir="${SPRINKLE_WORKTREE_DIR:-$(dirname "$ROOT")}/sprinkle-${name}"

git -C "$ROOT" worktree add "$dir" -b "$name" main
if [[ -f "$dir/package-lock.json" ]]; then
  (cd "$dir" && npm ci --silent)
fi

if ! command -v herdr >/dev/null 2>&1; then
  echo "herdr not installed. Worktree ready at: $dir"
  echo "Run worker manually: claude --model $model"
  echo "Prompt: Do task $task. Read AGENTS.md and docs/tasks/${task}-*.md only."
  exit 0
fi

pane="$(herdr pane split --current --direction down --cwd "$dir" --no-focus | jq -r .result.pane.pane_id)"
herdr agent start "$name" --kind claude --pane "$pane" -- --model "$model"
herdr agent prompt "$name" "Do task $task. Read AGENTS.md and the brief in docs/tasks/ whose name starts with $task. Nothing else unless the brief says so. One atomic commit when done: <task id>: <what it does>. Do not push."