# DEFENSE - Завдання 1: Фундамент і структура застосунку

**1. Намір і критерії.** Каркас бекенду для обліку витрат: три модулі-заглушки (`users`, `categories`, `expenses`) з межами зі spec, хуки (Biome на commit, `tsc` + межі модулів + smoke-тест на push) і власні стандарти. Специфікація: [spec.md](../../spec.md), стандарти: [standards/](../../standards/).

**2. Топ-3, які я знайшов і виправив** (перша версія проти spec):

| # | Що було не так (проти якого пункту spec) | Виправлення (коміт) | Що треба було одразу написати в spec |
| - | ---------------------------------------- | ------------------- | ------------------------------------ |
| 1 | Критерій "між модулями немає циклів" насправді не перевірявся: dependency-cruiser з TypeScript 7.0 писав "no dependency violations found (0 modules)" і був зелений ([4521670](https://github.com/merynov-back/expense-tracker/commit/452167023cde00a1b1a34d9e76a3063a44b3e846)). | [450cc72](https://github.com/merynov-back/expense-tracker/commit/450cc721e14d99b563c22d9808d06176dd3cffd8) - TS 6, тепер 18 модулів | Критерій має вимагати, що перевірка щось перевірила: "у виводі більше 0 модулів" ([41af1ac](https://github.com/merynov-back/expense-tracker/commit/41af1ac2a1fa713b5a9f330b4b4c8fcee3dfe984)). |
| 2 | Цикл `categories <-> expenses`: сценарій "категорію з витратами не видаляємо (409)" я зробив імпортом `expenses` у `categories`, а в таблиці модулів `categories` залежить тільки від `users`. | [4589863](https://github.com/merynov-back/expense-tracker/commit/4589863214e25f4c2aaa836c0b741f227074302b) | Для правила між двома модулями писати, хто його тримає. Тепер: FK `ON DELETE RESTRICT`, `categories` про `expenses` не знає. |
| 3 | `shared/http.ts` притягнув Fastify в `shared`, хоча по spec там тільки конфіг і помилки; через нього сервіс міг би залежати від HTTP. | [1f1e01f](https://github.com/merynov-back/expense-tracker/commit/1f1e01f676c758e0765ad38be25c30c387778e6b) - окремий `src/http/` + правила `shared-no-fastify`, `services-know-no-http` | У spec не було місця для HTTP-хелперів. Додав рядок `http` і правило "сервіси не імпортують fastify". |

**3. Ключове рішення:** модулі по предметній області з `index.ts` як публічним API замість папок по шарах (`routes/`, `services/`) чи одного файлу на модуль. Головна причина - у Завданні 5 модуль треба винести в бібліотеку, а це простіше, коли він в одній папці. Межі не на словах, а в `.dependency-cruiser.cjs`. Деталі: [adr/0001-module-structure.md](../../adr/0001-module-structure.md), вибір інструментів: [adr/0002-tooling.md](../../adr/0002-tooling.md).

**4. Перевірка:**

- Чистий клон гілки, `npm ci && npm run check`: Biome - 23 файли без помилок, `deps` - no dependency violations (18 modules, 35 dependencies), smoke - 3 passed.
- `npm run start:local` -> `/health` -> `{"status":"ok"}`, `/version` -> `{"sha":"5c591df"}` (коміт [5c591df](https://github.com/merynov-back/expense-tracker/commit/5c591df3a4171bfce9859767381d866d9dc62d8a)).
- Хуки блокують брудний коміт і push: [hook-proof.md](hook-proof.md).
- Відповідність spec і структури: таблиця модулів у spec = правила в `.dependency-cruiser.cjs`; правило перевірене навмисним імпортом `fastify` у `users.service.ts` (2 помилки, зміну відкотив).
