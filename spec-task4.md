# spec: Завдання 4 - CI/CD і розгортання

Доповнює [spec.md](spec.md). Гілка за замовчуванням тут `main` (у завданні `master`, сенс той самий).

## CI (GitHub Actions, `.github/workflows/ci.yml`)

Один job `ci` на кожен PR у `main` і кожен push у `main`:

1. `npm ci`
2. `biome ci .` - формат і лінт
3. `npm run build` - `tsc`
4. `npm run deps` - межі модулів і шарів
5. `npm test` - unit + integration + e2e на Postgres з `services` раннера (не стейдж-БД)
6. `commitlint` по всіх комітах PR (conventional commits)

## Політика мерджа

Захист `main`: тільки через PR, обов'язковий зелений `ci`, гілка має бути актуальною з `main`, force push і видалення заборонені, правила діють і на адміна.

## CD

Push у `main` -> CI зелений -> Render сам збирає Docker-образ з репозиторію і деплоїть на стейдж (`render.yaml`). Секрети (`DATABASE_URL`) є тільки в Render.

## Межі доступу

- Раннер CI не має доступу до БД staging/prod: у GitHub немає жодного секрету БД.
- Без SSH з GitHub Actions: деплой ініціює Render, а не CI.
- Міграції виконуються при старті контейнера (`migrate && server`), однаково на staging і prod.

## Міграції без простою

| Крок | Команда | Коли |
| --- | --- | --- |
| структура (блокуючі, швидкі) | `npm run migrate` | старт контейнера, `lock_timeout` 5 с |
| дані (неблокуючі, пачками) | `npm run migrate:data` | окремо після деплою, не на старті |
| індекси (`CREATE INDEX CONCURRENTLY`) | `npm run migrate:indexes` | окремо, не на старті і не в транзакції |
| seed | `npm run seed` | тільки локально |

Blue-green: Render переводить трафік на нову версію тільки коли `GET /ready` відповідає 200; до того працює стара. Зміни схеми тільки expand/contract: нова колонка спершу nullable, видалення - через реліз.

## Критерії приймання

- Брудний PR (формат, лінт, типи, тест, коміт) - CI червоний, кнопка merge заблокована.
- `/version` на стейджі = SHA останнього коміту `main` (`npm run verify:staging`).
- Образ стартує з порожньою БД: міграції, потім 200 на `/ready`.

## Out of scope

Прод-оточення (той самий образ і механізм, інший сервіс), алерти, ручний відкат кнопкою.
