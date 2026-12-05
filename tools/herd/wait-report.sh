#!/usr/bin/env bash
# usage: wait-report.sh w-t03 [timeout_ms]
set -euo pipefail

name="${1:?agent name, e.g. w-t03}"
timeout="${2:-3600000}"

herdr agent wait "$name" --timeout "$timeout"
herdr agent read "$name" --source recent-unwrapped --lines 25