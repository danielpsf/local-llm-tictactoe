#!/bin/zsh
# Runs the 3 models one after the other on this Mac, with power samples from macmon.
# Usage (repo root): tools/bench-machine.sh <out-dir>
# Keeps the Mac awake for the whole run. Writes <out-dir>/DONE at the end.
OUT=${1:-results/runs-laptop}; L=${LMS:-$HOME/.lmstudio/bin/lms}
mkdir -p "$OUT"
log() { echo "$(date '+%F %T') $*" >> "$OUT/bench.log"; }
LOGDIR="$HOME/.lmstudio/server-logs"
for pair in "qwen4:qwen4-35b-a3b" "muse:meta/muse-glimmer" "inkling:thinkingmachines/inkling-2-mini"; do
  T=${pair%%:*}; M=${pair#*:}
  SL=$(ls -t "$LOGDIR"/*/*.log 2>/dev/null | head -1); N=$(wc -l < "$SL" 2>/dev/null || echo 0)
  log "start $T ($M)"
  macmon pipe -i 1000 > "$OUT/$T.power.jsonl" 2>/dev/null &
  MP=$!
  BENCH_DIR="$OUT" LMS="$L" tools/run.sh "$M" "$T" >> "$OUT/bench.log" 2>&1
  RC=$?
  kill $MP 2>/dev/null
  SL2=$(ls -t "$LOGDIR"/*/*.log 2>/dev/null | head -1)
  if [ "$SL2" = "$SL" ]; then tail -n +$((N+1)) "$SL" > "$OUT/$T.server.log"; else cp "$SL2" "$OUT/$T.server.log"; fi
  log "done $T rc=$RC"
  $L unload --all >/dev/null 2>&1
  sleep 60  # let the machine cool and settle before the next model
done
log "all done"
touch "$OUT/DONE"
