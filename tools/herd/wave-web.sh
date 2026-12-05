#!/usr/bin/env bash
# usage: wave-web.sh E|F|G|H
set -euo pipefail

wave="${1:?E F G or H}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
spawn="$ROOT/tools/herd/spawn.sh"

case "$wave" in
  E)
    "$spawn" T17 composer-2.5-fast
    ;;
  F)
    "$spawn" T18 composer-2.5-fast
    "$spawn" T19 composer-2.5-fast
    ;;
  G)
    "$spawn" T20 composer-2.5-fast
    "$spawn" T21 composer-2.5-fast
    ;;
  H)
    "$spawn" T22 composer-2.5-fast
    ;;
  *)
    echo "Unknown web wave $wave" >&2
    exit 1
    ;;
esac