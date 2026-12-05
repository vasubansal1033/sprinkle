#!/usr/bin/env bash
# usage: wait-report.sh w-t13 [timeout_ms]
set -euo pipefail

name="${1:?agent name, e.g. w-t03}"
timeout="${2:-3600000}"

herdr agent wait "$name" --timeout "$timeout"
text="$(herdr agent read "$name" --source recent-unwrapped --lines 120 2>&1 || true)"
echo "$text"
if ! grep -qE 'STATUS:\s*(DONE|BLOCKED)' <<<"$text"; then
  echo "" >&2
  echo "No STATUS: DONE/BLOCKED in last 40 lines. Worker may be stuck on a Grok chip; check pane or re-run spawn." >&2
  exit 1
fi