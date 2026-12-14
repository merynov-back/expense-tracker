# Мутаційне тестування (Stryker)

Команда: `npm run mutation` (потрібен Docker, як і для `npm test`). Конфіг: [stryker.config.json](../../stryker.config.json). HTML-звіт з'являється в `reports/mutation/index.html`, у git не комітиться.

Мутуються файли з критичною логікою (spec-task3.md): `expense-rules.ts`, `expenses.service.ts`, `db/errors.ts`, `db/client.ts`, `http/request-context.ts`.

## Результат

| | Mutation score | Вбиті | Timeout | Вижили | Без покриття |
| --- | --- | --- | --- | --- | --- |
| перший прогін (`ea8333a` + e2e) | 73.95% | 165 | 11 | 55 | 7 |
| після підсилення (`359d886`) | 90.00% | 205 | 11 | 22 | 2 |

Чому так багато вижило в першому прогоні: e2e запускає сервер окремим процесом, а Stryker вмикає мутанта тільки в процесі тестів. Тобто логи, `/ready` і розбір `X-User-Id` перевірялись тільки там, де мутації не видно.

## Що підсилив

| Що вижило | Чому це реальна дірка | Тест |
| --- | --- | --- |
| `ping()` з порожнім тілом, `/ready` без запиту до БД | `/ready` відповів би 200 при мертвій БД, а це health check для деплою | [359d886](https://github.com/merynov-back/expense-tracker/commit/359d886): TCP-проксі між застосунком і Postgres, проксі вимикається -> 503 менше ніж за 6 с -> вмикається -> 200 |
| усі `logger.info({...}, "...")` замінені на `{}` і `""` | логи з bpId - обов'язкова вимога Завдання 2, а перевіряв їх тільки e2e | [bfcb09e](https://github.com/merynov-back/expense-tracker/commit/bfcb09e): шпигун на логері, порядок і поля рядків. Тест одразу знайшов баг: `DELETE` писав `rows: 0` - виправлено в [731d41e](https://github.com/merynov-back/expense-tracker/commit/731d41e) |
| `&&` -> `\|\|` у розборі `X-User-Id` | `1.5` або `abc` пройшли б як користувач | [34b84aa](https://github.com/merynov-back/expense-tracker/commit/34b84aa) |
| `constraint === undefined` -> `false` | `isPgError(err, code)` без імені обмеження перестав би працювати для помилок, де ім'я є | [753a210](https://github.com/merynov-back/expense-tracker/commit/753a210) |
| `?.` прибраний у `mapConstraint` | `null` замість себе кидав би TypeError; старий тест перевіряв тільки "щось кинуто" | [753a210](https://github.com/merynov-back/expense-tracker/commit/753a210) |
| перевірки "db is not initialized" без покриття | виклик до `initDb` дав би незрозуміле `Cannot read properties of null` | [753a210](https://github.com/merynov-back/expense-tracker/commit/753a210) |

## Класифікація тих, що лишились (24)

| Де | Мутант | Клас | Чому |
| --- | --- | --- | --- |
| `expense-rules.ts:12` | прибрано `.slice(0, 10)` | еквівалентний | `"2026-12-15" > "2026-12-15T09:00..."` дає той самий результат, що й порівняння з датою: рядок-префікс завжди менший |
| `request-context.ts:17` | `id > 0` -> `id >= 0` | еквівалентний | `userId = 0` все одно відсікає `currentUserId()` (`!userId` -> 401) |
| `request-context.ts:17` | `typeof raw === "string"` -> `true` | еквівалентний | Node склеює повторені заголовки `x-user-id` в рядок, масиву тут не буває |
| `db/errors.ts:40` | `typeof name === "string"` -> `true` | еквівалентний | `map[undefined]` теж `undefined`, ключа `"undefined"` в мапі нема |
| `db/client.ts:45-46` | `?.` і `typeof count` в `rowsOf` | еквівалентний | драйвер завжди ставить `count` на результат, `null` не повертає |
| `db/client.ts:23, 28` | порожній SQL у `initDb` і `ping` | еквівалентний для перевірки | порожній запит теж іде на сервер і так само падає, коли БД нема |
| `expenses.service.ts:31, 39` | `?? ""` (без покриття) | недосяжний | назва є завжди: FK `ON DELETE RESTRICT` не дає видалити категорію з витратами |
| `expenses.service.ts:18, 22` | текст помилки -> `""` | прийнятний | клієнт орієнтується на код (`UNPROCESSABLE`, `CONFLICT`), текст тести свідомо не фіксують |
| `db/client.ts:24, 83` | поля логів `db connected`, `tx retry` | прийнятний | рядок старту і рядок повтору - діагностика; повтор перевірено за кількістю спроб |
| `db/client.ts:84` | пауза `20 * attempt` -> `20 / attempt` | прийнятний | змінюється тільки затримка між повторами, не поведінка |
| `db/client.ts:97` | округлення `ms` у лозі | прийнятний | формат числа в лозі; що `ms` в межах 0..5000, тест перевіряє |
| `db/client.ts:31-32` | `closeDb()` порожній, `{ timeout: 5 }` -> `{}` | прийнятний | після `closeDb()` сервер все одно робить `process.exit(0)`; чисте завершення перевіряє e2e |
| `request-context.ts:34` | прибраний `done()` в `onResponse` | прийнятний | відповідь уже відправлена; наслідок - тільки незакритий хук |

Реальних дірок серед тих, що лишились, не бачу.
