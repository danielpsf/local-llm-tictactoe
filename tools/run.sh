#!/bin/zsh
# Runs the prompt against one LM Studio model and records load time, generation stats and memory samples.
# Usage: tools/run.sh <lms-model-key> <tag>
# The Mac also runs CI jobs, so a run does not start while a GitHub Actions job is active.
M=$1; T=$2; D=${BENCH_DIR:-./results/runs}; L=${LMS:-lms}
mkdir -p "$D"
if pgrep -f Runner.Worker >/dev/null; then echo "CI job running, abort"; exit 2; fi
P="Build a complete tic-tac-toe game with a polished UI as ONE self-contained HTML file (inline CSS and JavaScript, no external libraries or network requests). Requirements: 3x3 board playable by mouse and keyboard; two modes: two players on the same device, and play against the computer (the computer must never lose); show whose turn it is; detect wins and draws; highlight the winning line; keep a score tally across rounds; a restart button. Output only the full file in a single \`\`\`html code block."
$L unload --all >/dev/null 2>&1
s=$(date +%s.%N); $L load $M --context-length 32768 --gpu max -y > $D/$T.load.log 2>&1; e=$(date +%s.%N)
echo "load_s $(echo "$e-$s"|bc)" > $D/$T.metrics
# a failed load would let lms chat load the model on its own with default settings
$L ps 2>/dev/null | grep -q "$M" || { echo "load failed, see $D/$T.load.log"; exit 3; }
( while true; do echo "$(date +%s) $(memory_pressure | tail -1 | grep -o "[0-9]*%")"; sleep 2; done ) > $D/$T.samples &
SP=$!
# stdin must be closed: lms chat waits on an open stdin before it sends the prompt
s=$(date +%s.%N); $L chat $M --stats --dont-fetch-catalog -y -p "$P" < /dev/null > $D/$T.out 2>&1; e=$(date +%s.%N)
kill $SP
echo "gen_wall_s $(echo "$e-$s"|bc)" >> $D/$T.metrics
$L ps >> $D/$T.metrics 2>&1
