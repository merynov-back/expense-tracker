# expense-tracker

Невеликий бекенд для обліку особистих витрат: користувачі, категорії, витрати і звіт за місяць.

API на Fastify + PostgreSQL. Сценарії і помилки описані в [spec-task2.md](spec-task2.md).

## Запуск

Потрібні Node 24 (`.nvmrc`) і Docker.

```
npm install          # заодно ставить git-хуки (husky)
cp .env.example .env
npm run db:up        # Postgres у Docker на порту 56432
npm run migrate
npm run seed         # тестові дані, тільки локально
npm run dev          # запуск без збірки, з перезапуском
npm run demo         # усі сценарії зі spec curl-ом
npm run check        # lint + build + deps + smoke-тест
```

## Тести

```
npm test             # unit + integration + e2e; сам піднімає Postgres і окрему базу на прогін
npm run test:unit    # тільки unit, без Docker
npm run coverage     # покриття, пороги у vitest.config.ts
npm run mutation     # Stryker, звіт у reports/mutation/index.html
```

Що і на якому рівні тестується: [spec-task3.md](spec-task3.md).

```
curl localhost:3100/health   # процес живий
curl localhost:3100/ready    # і БД відповідає
curl localhost:3100/version  # {"sha":"..."}
curl "localhost:3100/reports/monthly?month=2026-12" -H "x-user-id: 1"
```

Кожна відповідь має заголовок `x-request-id`. За ним в логах знаходиться весь запит разом з SQL.

## Структура

```
src/
  app.ts            збирає Fastify, глобальний обробник помилок
  server.ts         старт: initDb, listen, graceful stop
  http/             хук контексту запиту
  shared/           конфіг, помилки, контекст (AsyncLocalStorage), логер
  db/               пул, транзакції з повтором, міграції, seed
  modules/<name>/   index.ts, *.routes.ts, *.service.ts, *.repo.ts
migrations/         SQL-міграції
scripts/demo.sh
tests/unit, tests/integration, tests/e2e, tests/setup
```

Межі модулів і шарів описані в [spec.md](spec.md), [spec-task2.md](spec-task2.md) і перевіряються `npm run deps`.

## Документи

- [spec.md](spec.md)
- [standards/](standards/) - формат spec, шаблон ADR, мій DoD, перелік перевірок
- [adr/](adr/)
- Завдання 1: [DEFENSE](docs/task1/DEFENSE.md), [доказ роботи хуків](docs/task1/hook-proof.md)
- Завдання 2: [DEFENSE](docs/task2/DEFENSE.md), [аудит: N+1, збої](docs/task2/audit.md)
- Завдання 3: [DEFENSE](docs/task3/DEFENSE.md), [мутаційне тестування](docs/task3/mutation.md)
