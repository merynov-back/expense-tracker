# Аудит Завдання 2

Все нижче знято на локальному запуску 15.12.2026: `npm run db:up && npm run migrate && npm run seed && npm run dev`, сценарії з `scripts/demo.sh`. Логи скорочені: прибрав `time`, `pid`, `hostname`.

## N+1

**Де:** `GET /expenses` і `GET /reports/monthly`. Сервіс `expenses` брав назву категорії через публічний API модуля `categories` по одній на кожен рядок (`getCategory(id)` у циклі). На статичних даних цього не видно, на Postgres - один SELECT на кожну витрату.

**Як знайшов:** порахував рядки `"db query"` з однаковим `bpId`. Додав 100 витрат через `generate_series` і викликав список з `X-Request-Id: n1-before-list`.

До ([40706fb](https://github.com/merynov-back/expense-tracker/commit/40706fb), цикл з'явився ще в прототипі [9c7fb67](https://github.com/merynov-back/expense-tracker/commit/9c7fb67)): **106 запитів** на 105 рядків, 51 мс.

```
{"level":30,"bpId":"n1-before-list","userId":1,"db":"expenses.listByMonth","rows":105,"ms":9.4,"msg":"db query"}
{"level":30,"bpId":"n1-before-list","userId":1,"db":"categories.findOne","rows":1,"ms":1.8,"msg":"db query"}
{"level":30,"bpId":"n1-before-list","userId":1,"db":"categories.findOne","rows":1,"ms":0.7,"msg":"db query"}
... ще 103 рядки categories.findOne ...
{"level":30,"bpId":"n1-before-list","userId":1,"method":"GET","url":"/expenses?month=2026-12","status":200,"ms":51.1,"msg":"request done"}
```

Після ([0ce2959](https://github.com/merynov-back/expense-tracker/commit/0ce2959)): **2 запити** незалежно від кількості рядків, 15 мс. У `categories` з'явився `getCategoryNames(ids)` - один `where id = any($ids)`.

```
{"level":30,"bpId":"n1-after-list","userId":1,"db":"expenses.listByMonth","rows":105,"ms":9.3,"msg":"db query"}
{"level":30,"bpId":"n1-after-list","userId":1,"db":"categories.namesByIds","rows":3,"ms":2.2,"msg":"db query"}
{"level":30,"bpId":"n1-after-list","userId":1,"method":"GET","url":"/expenses?month=2026-12","status":200,"ms":15.0,"msg":"request done"}
```

Звіт: було 1 + кількість категорій, стало 2.

Чому не JOIN: таблиця `categories` належить модулю `categories`, і `expenses` не має читати її напряму (межі з ADR-0001). Два запити замість одного - свідома ціна за межу модуля.

## Поведінка на збоях

| Що зробив | Що вийшло |
| --- | --- |
| `docker compose stop db` при запущеному сервері, `GET /categories` | 503 за 3 мс, у лозі `ECONNREFUSED` з тим самим bpId |
| те саме, `POST /expenses` (транзакція) | 503, `tx begin` -> `tx rollback`, нічого не записано |
| `docker compose start db`, той самий запит | 200, пул сам перепідключився, рестарт сервера не потрібен |
| старт сервера при вимкненій БД | процес завершується одразу з `db is not reachable on start` |
| старт з хостом, який не відповідає (`10.255.255.1`) | завершується через 5.1 с (`connect_timeout: 5`), а не через 30 с за замовчуванням |
| 6 паралельних `POST /expenses` з одним `Idempotency-Key` | 201 + п'ять 200, у БД рівно 1 рядок |

```
{"level":30,"bpId":"db-down-post","userId":1,"tx":"expenses.create","attempt":1,"msg":"tx begin"}
{"level":40,"bpId":"db-down-post","userId":1,"tx":"expenses.create","attempt":1,"msg":"tx rollback"}
{"level":40,"bpId":"db-down-post","userId":1,"code":"UNAVAILABLE","msg":"database is unavailable, try later"}
{"level":30,"bpId":"db-down-post","userId":1,"method":"POST","url":"/expenses","status":503,"ms":1.3,"msg":"request done"}
```

## Крайові випадки, знайдені на прототипі

- Глобальний обробник віддавав 500 на помилки самого Fastify (порожнє або криве JSON-тіло), хоча це 400. Виправлено в [07b8648](https://github.com/merynov-back/expense-tracker/commit/07b8648).
- Витрату за сьогодні відхиляло як "дату в майбутньому" з 00:00 до 02:00 за Києвом: сервер брав дату в UTC. Виправлено в [37935b1](https://github.com/merynov-back/expense-tracker/commit/37935b1), межа тепер - сьогодні в UTC+14.
- `/ready` робив `select 1` прямо в `app.ts`, а по spec SQL тільки в репозиторіях. Знайшло нове правило dependency-cruiser, виправлено в [e214d8e](https://github.com/merynov-back/expense-tracker/commit/e214d8e).

## Що лишилось

- Повтор транзакції на `40001`/`40P01` написаний, але в живому прогоні не спрацьовував: на READ COMMITTED з цими запитами такі помилки не виникають. Перевірю тестом у Завданні 3.
- Окрема БД на прогін/гілку не зроблена, локально одна база в Docker на порту 56432. Для тестів у Завданні 3.
