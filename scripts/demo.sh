#!/usr/bin/env bash
# проганяє всі сценарії зі spec-task2.md проти запущеного сервера
# використання: BASE=http://localhost:3000 bash scripts/demo.sh
BASE=${BASE:-http://localhost:3000}
U=${DEMO_USER:-1}
MONTH=$(date +%Y-%m)
TODAY=$(date +%Y-%m-%d)

call() {
  local method=$1 url=$2 body=$3
  shift 3
  echo "> $method $url $body"
  curl -s -o /dev/stdout -w " [%{http_code}]\n" -X "$method" "$BASE$url" \
    -H "content-type: application/json" "$@" ${body:+-d "$body"}
}

call POST /users '{"name":"Demo"}'
call GET /users/$U '' -H "x-user-id: $U"
call GET /users/2 '' -H "x-user-id: $U"
call GET /categories '' -H "x-user-id: $U"
call POST /categories '{"name":"Demo-cat"}' -H "x-user-id: $U"
call POST /categories '{"name":"Demo-cat"}' -H "x-user-id: $U"
call POST /expenses "{\"categoryId\":1,\"amount\":2500,\"spentAt\":\"$TODAY\"}" -H "x-user-id: $U" -H "idempotency-key: demo-$$"
call POST /expenses "{\"categoryId\":1,\"amount\":2500,\"spentAt\":\"$TODAY\"}" -H "x-user-id: $U" -H "idempotency-key: demo-$$"
call POST /expenses "{\"categoryId\":1,\"amount\":9999,\"spentAt\":\"$TODAY\"}" -H "x-user-id: $U" -H "idempotency-key: demo-$$"
call POST /expenses '{"categoryId":4,"amount":100,"spentAt":"2026-01-01"}' -H "x-user-id: $U"
call POST /expenses '{"categoryId":1,"amount":100,"spentAt":"2999-01-01"}' -H "x-user-id: $U"
call POST /expenses '{"categoryId":1,"amount":-5,"spentAt":"2026-01-01"}' -H "x-user-id: $U"
call DELETE /categories/1 '' -H "x-user-id: $U"
call GET "/expenses?month=$MONTH" '' -H "x-user-id: $U"
call GET "/reports/monthly?month=$MONTH" '' -H "x-user-id: $U" -H "x-request-id: demo-report-$$"
call GET /categories ''
