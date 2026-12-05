#!/usr/bin/env bash
# usage: stop-worker.sh w-t08
set -euo pipefail

name="${1:?agent name}"
pane="$(herdr agent get "$name" 2>/dev/null | jq -r '.result.agent.pane_id // empty' || true)"
herdr agent send-keys "$name" ctrl+c 2>/dev/null || true
sleep 0.5
herdr agent send-keys "$name" ctrl+c 2>/dev/null || true
if [[ -n "$pane" ]]; then
  herdr pane close "$pane" 2>/dev/null || true
fi
echo "Stopped $name (pane ${pane:-none})"