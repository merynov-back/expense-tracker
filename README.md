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

## CI/CD

- CI: `.github/workflows/ci.yml` на кожен PR і push у `main`: `biome ci`, `tsc`, межі модулів, усі тести, commitlint. `main` захищена: тільки PR і зелений `ci`.
- CD: Render збирає `Dockerfile` після зеленого CI (`render.yaml`). Контейнер при старті робить `migrate structure`, потім запускає сервер; трафік переключається після 200 на `/ready`.
- Міграції: `npm run migrate` (структура, на старті), `npm run migrate:data` і `npm run migrate:indexes` - окремо після деплою.

Підключити стейдж (один раз):

1. Neon: створити проєкт, скопіювати connection string (`...?sslmode=require`).
2. Render: New -> Blueprint -> цей репозиторій; у `DATABASE_URL` вставити рядок з Neon.
3. Перевірити: `STAGING_URL=https://<сервіс>.onrender.com npm run verify:staging`.

## Навантаження і профіль

```
npm run seed:big                              # окрема база perf: 2020 користувачів, 840 000 витрат
npm run load                                  # build, сервер, autocannon по сценаріях spec-task5, 3 повтори
npm run load -- after                         # те саме з іншою міткою
SCENARIO="S1 list (active" npm run profile    # один сценарій під --cpu-prof
```

Результати і логи - у `reports/perf/<мітка>.*` (не в git): таблиця перцентилів, RSS, CPU Node і Postgres, час SQL з логів, топ функцій. Що виміряно і що змінено: [docs/task5](docs/task5/DEFENSE.md).

## Структура

```
src/
  app.ts            збирає Fastify, глобальний обробник помилок
  server.ts         старт: initDb, listen, graceful stop
  http/             хук контексту запиту
  shared/           конфіг, помилки, контекст (AsyncLocalStorage), логер
  db/               пул, транзакції з повтором, міграції, seed
  modules/<name>/   index.ts, *.routes.ts, *.service.ts, *.repo.ts
packages/
  expense-core/     правила і сервіс витрат, залежності через порти (ADR-0008)
migrations/         SQL-міграції
scripts/demo.sh, scripts/perf/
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
- Завдання 4: [DEFENSE](docs/task4/DEFENSE.md), [аудит CI](docs/task4/ci-audit.md)
- Завдання 5: [DEFENSE](docs/task5/DEFENSE.md), [профіль і EXPLAIN](docs/task5/profile.md), [до / після](docs/task5/results/ab.md)
