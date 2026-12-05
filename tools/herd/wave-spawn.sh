#!/usr/bin/env bash
# usage: wave-spawn.sh 1   (wave 1 = T02–T06 parallel via herdr)
set -euo pipefail

wave="${1:?wave number}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
spawn="$ROOT/tools/herd/spawn.sh"

case "$wave" in
  1)
    tasks=(T02 T03 T04 T05 T06)
    T05_EXTRA="${T05_ALAR_ONLY:-${SPRINKLE_T05_ALAR_ONLY:-}}"
    if [[ "$T05_EXTRA" == 1 || "$T05_EXTRA" == true || "$T05_EXTRA" == yes ]]; then
      T05_NOTE="Human chose Alar-only: leave GOOGLE_TRANSLATE_API_KEY unset; skip Google round trip; single-source confidence OK if brief allows."
    else
      T05_NOTE=""
    fi
    for t in "${tasks[@]}"; do
      if [[ "$t" == T05 ]]; then
        "$spawn" T05 claude-haiku-5-5-thinking-medium $T05_NOTE &
      else
        "$spawn" "$t" composer-2.5-fast &
      fi
    done
    wait
    echo "Wave 1 workers spawned. Lead: herdr agent list; wait each with herdr agent wait w-t02 --timeout 3600000"
    ;;
  2)
    "$spawn" T07 composer-2.5-fast &
    "$spawn" T08 composer-2.5-fast &
    wait
    ;;
  *)
    echo "Unknown wave $wave (use 1 or 2)" >&2
    exit 1
    ;;
esac