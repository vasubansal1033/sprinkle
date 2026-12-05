#!/usr/bin/env bash
# usage: lead-finish-wave.sh D
# After workers are DONE: coordinate, merge in wave order, test, mark board, stop panes.
set -euo pipefail

wave="${1:?D}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

case "$wave" in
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
    echo "Only waves C and D wired; pass C or D" >&2
    exit 1
    ;;
esac

"$ROOT/tools/herd/lead-coordinate.sh" "${agents[@]}"

for b in "${branches[@]}"; do
  echo "Merging $b..."
  "$ROOT/tools/herd/merge.sh" "$b"
done

npm run validate:packs 2>&1 | tail -5

for a in "${agents[@]}"; do
  "$ROOT/tools/herd/stop-worker.sh" "$a" 2>/dev/null || true
done

echo ""
echo "LEAD: wave $wave complete on main. Tests ran during merge."
echo "Update docs/BUILD_PLAN.md ✅ for: ${tasks[*]}"