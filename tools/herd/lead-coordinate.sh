#!/usr/bin/env bash
# usage: lead-coordinate.sh w-t15 w-t16 ...
# Waits for Herdr workers, prints STATUS reports. Exit 1 if any fail or miss STATUS.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
wait_one="$ROOT/tools/herd/wait-report.sh"
timeout_ms="${LEAD_WAIT_MS:-3600000}"
failed=0
agents=("$@")

if [[ ${#agents[@]} -eq 0 ]]; then
  echo "usage: lead-coordinate.sh <agent-name>..." >&2
  exit 1
fi

if [[ "${HERDR_ENV:-}" != 1 ]]; then
  echo "lead-coordinate.sh must run inside a Herdr pane (HERDR_ENV=1)" >&2
  exit 1
fi

echo "# Lead: waiting on ${#agents[@]} worker(s) (timeout ${timeout_ms}ms each)"

for name in "${agents[@]}"; do
  echo ""
  echo "## $name"
  if ! "$wait_one" "$name" "$timeout_ms"; then
    failed=1
  fi
done

if [[ "$failed" -ne 0 ]]; then
  echo ""
  echo "LEAD: one or more workers failed wait or STATUS check." >&2
  exit 1
fi

echo ""
echo "LEAD: all workers reported STATUS. Ready to merge branches."