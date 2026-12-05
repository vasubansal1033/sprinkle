#!/usr/bin/env bash
# usage: spawn.sh T03 [model] [extra prompt line...]
# Default worker: grok in a git worktree pane, one atomic commit per AGENTS.md
set -euo pipefail

task="${1:?task id required, e.g. T03}"
shift
model="${1:-composer-2.5-fast}"
shift || true
extra="${*:-}"

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
name="w-$(echo "$task" | tr 'A-Z' 'a-z')"
dir="${SPRINKLE_WORKTREE_DIR:-$(dirname "$ROOT")}/sprinkle-${name}"

if [[ ! -d "$ROOT/.git" ]]; then
  echo "Not a git repo: $ROOT" >&2
  exit 1
fi

if [[ "$task" == T10 || "$task" == T17 ]]; then
  dir="$ROOT"
  git -C "$ROOT" checkout main
else
  if git -C "$ROOT" show-ref --verify --quiet "refs/heads/$name"; then
    if [[ ! -d "$dir" ]]; then
      git -C "$ROOT" worktree add "$dir" "$name"
    fi
  else
    git -C "$ROOT" worktree add "$dir" -b "$name" main
  fi
fi

if [[ -f "$dir/package-lock.json" ]]; then
  (cd "$dir" && npm ci --silent)
fi

agent_name="$name"
case "$task" in
  T10) agent_name="w-t10" ;;
  T11) agent_name="w-t11" ;;
  T12) agent_name="w-t12" ;;
  T13) agent_name="w-t13" ;;
  T14) agent_name="w-t14" ;;
  T15) agent_name="w-t15" ;;
  T16) agent_name="w-t16" ;;
  T17) agent_name="w-t17" ;;
  T18) agent_name="w-t18" ;;
  T19) agent_name="w-t19" ;;
  T20) agent_name="w-t20" ;;
  T21) agent_name="w-t21" ;;
  T22) agent_name="w-t22" ;;
esac
pane="$(herdr pane split --current --direction down --cwd "$dir" --no-focus | jq -r .result.pane.pane_id)"
herdr agent start "$agent_name" --kind grok --pane "$pane" -- -m "$model"

prompt="Do task $task. Read AGENTS.md and the brief in docs/tasks/ whose name starts with $task. Nothing else unless the brief says so. Git: create commit yourself before you report; message <task id>: <what it does>. Do not push. Ignore Grok follow-up chips (Commit/Push/Build anything); do not wait for user. Your last output must be ONLY the 6-line STATUS block from AGENTS.md (starts with STATUS: DONE or BLOCKED)."
if [[ -n "$extra" ]]; then
  prompt="$prompt $extra"
fi
herdr agent prompt "$agent_name" "$prompt"

echo "Spawned $agent_name in $dir (pane $pane)"