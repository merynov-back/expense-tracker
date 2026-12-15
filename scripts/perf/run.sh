#!/bin/sh
set -e

label="${1:-baseline}"
port="${PERF_PORT:-3199}"
out="reports/perf"
mkdir -p "$out"

npm run build --silent

flags=""
if [ "$PROFILE" = "1" ]; then
  rm -rf "$out/prof"
  flags="--cpu-prof --cpu-prof-dir=$out/prof"
fi

DATABASE_URL="${PERF_DATABASE_URL:-postgres://app:app@localhost:56432/perf}" \
PORT="$port" LOG_LEVEL=info \
node $flags dist/server.js > "$out/$label.log" 2>&1 &
pid=$!

for _ in $(seq 1 50); do
  curl -fs "http://localhost:$port/ready" > /dev/null && break
  sleep 0.2
done

: > "$out/$label.rss"
( while kill -0 "$pid" 2> /dev/null; do ps -o rss= -p "$pid" >> "$out/$label.rss"; sleep 1; done ) &
sampler=$!

BASE="http://localhost:$port" node scripts/perf/load.ts "$label" || true

kill -TERM "$pid"
wait "$pid" 2> /dev/null || true
kill "$sampler" 2> /dev/null || true
wait "$sampler" 2> /dev/null || true

sort -n "$out/$label.rss" | awk 'NR==1{min=$1} {max=$1} END{printf "rss MB: min %d, max %d\n", min/1024, max/1024}'
node scripts/perf/analyze.ts "$label" | tee "$out/$label.analysis.md"
