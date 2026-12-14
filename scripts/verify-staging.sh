#!/usr/bin/env bash
set -euo pipefail

if [ -z "${STAGING_URL:-}" ]; then
  echo "STAGING_URL is not set, example: STAGING_URL=https://expense-tracker-staging.onrender.com"
  exit 2
fi

git fetch -q origin main
expected=$(git rev-parse origin/main)
deployed=$(curl -fsS --max-time 90 "$STAGING_URL/version" | sed -E 's/.*"sha":"([^"]*)".*/\1/')
ready=$(curl -s -o /dev/null -w "%{http_code}" --max-time 30 "$STAGING_URL/ready")

echo "origin/main: $expected"
echo "staging:     $deployed"
echo "/ready:      $ready"

if [ "$ready" != "200" ]; then
  echo "staging is not ready"
  exit 1
fi
case "$expected" in
  "$deployed"*) echo "OK: staging runs the latest main" ;;
  *) echo "MISMATCH: staging runs another commit"; exit 1 ;;
esac
