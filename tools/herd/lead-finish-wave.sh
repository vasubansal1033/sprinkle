#!/usr/bin/env bash
# usage: lead-finish-wave.sh <wave>
# After workers are DONE: coordinate, merge in wave order, test, stop panes.
set -euo pipefail

wave="${1:?wave id}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

merge_on_main=false

case "$wave" in
  E)
    agents=(w-t17)
    branches=()
    tasks=(T17)
    merge_on_main=true
    ;;
  F)
    agents=(w-t18 w-t19)
    branches=(w-t18 w-t19)
    tasks=(T18 T19)
    ;;
  G)
    agents=(w-t20 w-t21)
    branches=(w-t20 w-t21)
    tasks=(T20 T21)
    ;;
  H)
    agents=(w-t22)
    branches=(w-t22)
    tasks=(T22)
    ;;
  D)
    agents=(w-t15 w-t16)
    branches=(w-t15 w-t16)
    tasks=(T15 T16)
    ;;
  C)
    agents=(w-t13 w-t14)
    branches=(w-t13 w-t14)
    tasks=(T13 T14)
    ;;
  *)
    echo "Unknown wave $wave (C D E F G H)" >&2
    exit 1
    ;;
esac

"$ROOT/tools/herd/lead-coordinate.sh" "${agents[@]}"

if [[ "$merge_on_main" == true ]]; then
  echo "Contracts on main; skip branch merge. Running npm test..."
  npm test 2>&1 | tail -15
else
  for b in "${branches[@]}"; do
    echo "Merging $b..."
    "$ROOT/tools/herd/merge.sh" "$b"
  done
  npm run validate:packs 2>&1 | tail -5
fi

for a in "${agents[@]}"; do
  "$ROOT/tools/herd/stop-worker.sh" "$a" 2>/dev/null || true
done

echo ""
echo "LEAD: wave $wave complete on main."
echo "Mark docs/BUILD_PLAN.md for: ${tasks[*]}"