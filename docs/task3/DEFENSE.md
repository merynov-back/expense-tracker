# DEFENSE - Завдання 3: Тестування

**1. Намір і критерії.** Перевірити критичну логіку на трьох рівнях і довести, що тести ловлять баги, а не просто зелені. Що і де тестується: [spec-task3.md](../../spec-task3.md).

- unit: `expense-rules.ts` і `db/errors.ts` покриті повністю (100% гілок, поріг у `vitest.config.ts`);
- integration: репозиторії, транзакції з повтором, HTTP через `app.inject`, логи, падіння БД - на справжньому Postgres;
- e2e: справжній процес сервера на випадковому порту, `fetch`, сценарій від реєстрації до звіту, `SIGTERM`.

**2. Топ-3 місця, де зелені тести не ловили реальні баги** (знайшов Stryker, 73.95% -> 90.00%):

| # | Що не ловилось (проти spec) | Підсилення (коміт) | Першопричина |
| - | --------------------------- | ------------------ | ------------ |
| 1 | `ping()` з порожнім тілом лишав усі тести зеленими: `/ready` віддав би 200 при мертвій БД, а spec-task2 обіцяє 503 | [359d886](https://github.com/merynov-back/expense-tracker/commit/359d886) - TCP-проксі між застосунком і Postgres: вимкнув -> 503 за < 6 с -> увімкнув -> 200 | Збій БД перевіряв тільки руками (audit Завдання 2), автотесту не було |
| 2 | Логи з bpId (обов'язкова вимога) перевіряв тільки e2e в окремому процесі, а туди мутації не потрапляють: `logger.info({}, "")` виживав | [bfcb09e](https://github.com/merynov-back/expense-tracker/commit/bfcb09e) - шпигун на логері в процесі тестів. Він знайшов баг: `DELETE` писав `rows: 0`, виправлено в [731d41e](https://github.com/merynov-back/expense-tracker/commit/731d41e) | e2e - окремий процес; тепер у spec: що має бачити Stryker, перевіряється в процесі |
| 3 | `X-User-Id`: заміна `&&` на `\|\|` пропускала `1.5` і `abc` як користувача | [34b84aa](https://github.com/merynov-back/expense-tracker/commit/34b84aa) - `0`, `-1`, `1.5`, `abc`, `""` -> 401 | Тестувались тільки "є заголовок / нема" |

Ще дрібніше: слабкі перевірки в `mapConstraint(null)` і `isPgError` без імені обмеження ([753a210](https://github.com/merynov-back/expense-tracker/commit/753a210)). Кожен з 24 мутантів, що лишились, класифікований (еквівалентний / недосяжний / прийнятний): [mutation.md](mutation.md).

**3. Ключове рішення:** справжній Postgres замість моків, один контейнер з `compose.yaml` і окрема база `test_<pid>_<час>` на кожен прогін (vitest `globalSetup`, міграції тим самим `migrate()`, що й прод). Розглядав моки репозиторіїв і Testcontainers - [adr/0005-test-database.md](../../adr/0005-test-database.md).

**4. Перевірка** (чистий клон, Docker запущений):

```
npm ci
npm test            # 12 файлів, 111 passed (unit + integration + e2e), база test_* видаляється
npm run coverage    # Branches 85.59%; expense-rules.ts і db/errors.ts - 100%
npm run mutation    # Final mutation score 90.00 (було 73.95)
```

`/version` у e2e -> `{"sha":"e2e-sha"}` (SHA підставляється з `GIT_SHA`).
