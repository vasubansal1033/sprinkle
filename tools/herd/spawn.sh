#!/usr/bin/env bash
set -euo pipefail
# usage: spawn.sh T03 sonnet
task=$1
model=$2
name="w-$(echo "$task" | tr 'A-Z' 'a-z')"
dir="$HOME/projects/sprinkle-$name"
git -C ~/projects/sprinkle worktree add "$dir" -b "$name" main
(cd "$dir" && npm ci --silent)
pane=$(herdr pane split --current --direction down --cwd "$dir" --no-focus | jq -r .result.pane.pane_id)
herdr agent start "$name" --kind claude --pane "$pane" -- --model "$model"
herdr agent prompt "$name" "Do task $task. Read AGENTS.md and the brief in docs/tasks/ whose name starts with $task. Nothing else unless the brief says so."