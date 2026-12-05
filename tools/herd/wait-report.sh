#!/usr/bin/env bash
# usage: wait-report.sh w-t13 [timeout_ms]
set -euo pipefail

name="${1:?agent name, e.g. w-t03}"
timeout="${2:-3600000}"

herdr agent wait "$name" --timeout "$timeout"
text="$(herdr agent read "$name" --source recent-unwrapped --lines 120 2>&1 || true)"
echo "$text"
if grep -qE 'STATUS:\s*(DONE|BLOCKED)' <<<"$text"; then
  exit 0
fi
if grep -qE '^\s*TASK:\s*T[0-9]+' <<<"$text" && grep -qE 'TESTS:' <<<"$text"; then
  echo "(STATUS line not in scrollback; TASK/TESTS present — treating as done)" >&2
  exit 0
fi
echo "" >&2
echo "No STATUS or TASK report in last 120 lines. Worker may be stuck on a Grok chip; check pane or re-run spawn." >&2
exit 1