#!/usr/bin/env bash
# usage: wave-ingest.sh A|B|C|D
set -euo pipefail

wave="${1:?A B C or D}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
spawn="$ROOT/tools/herd/spawn.sh"

case "$wave" in
  A)
    # contracts on main
    "$spawn" T10 composer-2.5-fast "Runs on branch main; do not create a worktree."
    ;;
  B)
    "$spawn" T11 composer-2.5-fast
    "$spawn" T12 composer-2.5-fast
    ;;
  C)
    "$spawn" T13 composer-2.5-fast
    "$spawn" T14 composer-2.5-fast
    ;;
  D)
    "$spawn" T15 composer-2.5-fast
    "$spawn" T16 claude-haiku-5-5-thinking-medium
    ;;
  *)
    echo "Unknown ingest wave $wave" >&2
    exit 1
    ;;
esac