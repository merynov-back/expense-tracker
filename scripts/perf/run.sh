#!/bin/sh
set -e

label="${1:-load}"
port="${PERF_PORT:-3199}"
out="reports/perf"
mkdir -p "$out"

npm run build --silent

flags=""
if [ "$PROFILE" = "1" ]; then
  rm -rf "$out/prof-$label"
  flags="--cpu-prof --cpu-prof-dir=$out/prof-$label"
fi

DATABASE_URL="${PERF_DATABASE_URL:-postgres://app:app@localhost:56432/perf}" \
PORT="$port" LOG_LEVEL=info GIT_SHA="$(git rev-parse --short HEAD 2> /dev/null || echo dev)" \
node $flags dist/server.js > "$out/$label.log" 2>&1 &
pid=$!

for _ in $(seq 1 50); do
  curl -fs "http://localhost:$port/ready" > /dev/null && break
  sleep 0.2
done
echo "version: $(curl -fs "http://localhost:$port/version")"

: > "$out/$label.rss"
( while kill -0 "$pid" 2> /dev/null; do ps -o rss=,%cpu= -p "$pid" >> "$out/$label.rss"; sleep 1; done ) &
sampler=$!

: > "$out/$label.dbcpu"
( while kill -0 "$pid" 2> /dev/null; do docker stats --no-stream --format "{{.CPUPerc}}" "${PERF_DB_CONTAINER:-expense-tracker-db-1}" >> "$out/$label.dbcpu" 2> /dev/null || break; done ) &
dbsampler=$!

BASE="http://localhost:$port" node scripts/perf/load.ts "$label" || true

kill -TERM "$pid"
wait "$pid" 2> /dev/null || true
kill "$sampler" 2> /dev/null || true
wait "$sampler" 2> /dev/null || true
kill "$dbsampler" 2> /dev/null || true
wait "$dbsampler" 2> /dev/null || true

sort -n "$out/$label.rss" | awk 'NR==1{min=$1} {max=$1} END{printf "rss MB: min %d, max %d\n", min/1024, max/1024}'
awk '$2>0{s+=$2; n++} END{if(n) printf "node cpu %%: avg %d over %d s\n", s/n, n}' "$out/$label.rss"
tr -d "%" < "$out/$label.dbcpu" | awk '$1>1{s+=$1; n++} END{if(n) printf "postgres cpu %%: avg %d over %d samples\n", s/n, n}'
node scripts/perf/analyze.ts "$label" | tee "$out/$label.analysis.md"
