# DEFENSE - Завдання 2: Робочий застосунок (прототип -> БД)

**1. Намір і критерії.** Усі сценарії обліку витрат (користувачі, категорії, витрати з ідемпотентністю, звіт за місяць) спершу на статичних даних ([9c7fb67](https://github.com/merynov-back/expense-tracker/commit/9c7fb67)), потім на PostgreSQL з тим самим інтерфейсом репозиторіїв ([40706fb](https://github.com/merynov-back/expense-tracker/commit/40706fb)). Сценарії, помилки і схема: [spec-task2.md](../../spec-task2.md).

**2. Топ-3, які я знайшов і виправив** (перша версія проти spec):

| # | Що було не так (проти якого пункту spec) | Виправлення (коміт) | Що треба було одразу написати в spec |
| - | ---------------------------------------- | ------------------- | ------------------------------------ |
| 1 | Порожнє або криве JSON-тіло давало 500, а spec каже 400: глобальний обробник знав тільки `AppError` і помилки схеми. Знайшов прогоном `scripts/demo.sh` на прототипі. | [07b8648](https://github.com/merynov-back/expense-tracker/commit/07b8648) | У таблиці помилок окремий рядок "кривий/порожній JSON -> 400, не 500". |
| 2 | Витрату за сьогодні відхиляло як "дату в майбутньому" з 00:00 до 02:00 за Києвом: сервер порівнював з датою в UTC. | [37935b1](https://github.com/merynov-back/expense-tracker/commit/37935b1) | "Майбутнє" треба визначати з урахуванням часових поясів: пізніше, ніж сьогодні в UTC+14. |
| 3 | `/ready` робив `select 1` прямо в `app.ts`, хоча по spec SQL тільки в `*.repo.ts` і `src/db/`. Знайшло нове правило dependency-cruiser. | [e214d8e](https://github.com/merynov-back/expense-tracker/commit/e214d8e) | Критерій "SQL тільки в репозиторіях" поширюється і на службові ендпойнти. |

**N+1:** `GET /expenses` брав назву категорії по одній на кожен рядок через API модуля `categories`: 106 запитів на 105 рядків, 51 мс. Після батч-запиту `getCategoryNames(ids)` - 2 запити, 15 мс ([0ce2959](https://github.com/merynov-back/expense-tracker/commit/0ce2959)). Звіт - так само. **Збої:** БД впала -> 503 за кілька мс і без рестарту після повернення; на старті без БД - вихід одразу; хост не відповідає - вихід за 5 с; 6 паралельних POST з одним `Idempotency-Key` -> 1 рядок. Логи і цифри: [audit.md](audit.md).

**3. Ключове рішення:** контекст запиту через AsyncLocalStorage: хук кладе `bpId` і користувача, логер дописує `bpId` у кожен рядок через `mixin`, репозиторій бере поточну транзакцію з ALS. Розглядав явний `ctx` першим аргументом, DI-контейнер awilix і `request` Fastify - [adr/0004-request-context.md](../../adr/0004-request-context.md). БД і бібліотека: PostgreSQL + `postgres` (tagged templates) замість `pg` і Prisma - [adr/0003-database-and-sql.md](../../adr/0003-database-and-sql.md).

**4. Перевірка** (чистий клон, порожня БД):

```
npm ci && npm run check        # Biome 35 файлів, deps 34 модулі без порушень, smoke 3 passed
npm run db:up && npm run migrate && npm run seed
npm run build && npm run start:local
npm run demo                   # 201 200 403 200 201 409 201 200 409 404 422 400 409 200 200 401
```

Коди збігаються з таблицею сценаріїв у spec. `/version` -> `{"sha":"99e5939"}`. Кожна відповідь має `x-request-id`; `grep <id>` по логу дає весь запит з кожним SQL і кількістю рядків.
