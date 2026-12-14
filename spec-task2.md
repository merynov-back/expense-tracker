# spec: Завдання 2 - прототип і БД

Доповнює [spec.md](spec.md). Користувач-ініціатор - заголовок `X-User-Id`, ID процесу - `X-Request-Id` або новий UUID.

## Сценарії

| Запит | Що робить | Відповідь |
| --- | --- | --- |
| `POST /users {name}` | створити користувача, `X-User-Id` не потрібен | 201 |
| `GET /users/:id` | тільки свій профіль | 200, чужий - 403 |
| `GET /categories` | свої категорії за назвою | 200 |
| `POST /categories {name}` | нова категорія, назва унікальна в межах користувача | 201, дубль - 409 |
| `DELETE /categories/:id` | видалити свою категорію без витрат | 204, є витрати - 409, чужа/нема - 404 |
| `POST /expenses {categoryId, amount, spentAt, note?}` | додати витрату; `Idempotency-Key` в заголовку - повтор не створює дубль | 201, повтор - 200 з тим самим записом |
| `GET /expenses?month=2026-12` | витрати за місяць з назвою категорії | 200 |
| `GET /reports/monthly?month=2026-12` | сума по кожній категорії за місяць, від більшої | 200 |

## Помилки

| Ситуація | Код | Хто вирішує |
| --- | --- | --- |
| нема або кривий `X-User-Id` | 401 | хук HTTP |
| тіло/параметри не за схемою | 400 | схема Fastify |
| `spentAt` у майбутньому | 422 | сервіс |
| категорія не моя або нема | 404 | БД: складений FK `(category_id, user_id)` |
| той самий `Idempotency-Key`, але інше тіло | 409 | сервіс |
| БД недоступна | 503 за кілька секунд, а не зависання | глобальний обробник |
| тимчасова помилка БД (serialization, deadlock) | до 3 повторів, потім 503 | шар БД |

## Схема БД (PostgreSQL)

```
users      (id int PK, name text 1..100, created_at)
categories (id int PK, user_id -> users, name text, UNIQUE(user_id, name), UNIQUE(id, user_id))
expenses   (id int PK, user_id -> users, category_id, amount int > 0, spent_at date, note text,
            idempotency_key text, created_at,
            FK (category_id, user_id) -> categories(id, user_id) ON DELETE RESTRICT,
            UNIQUE(user_id, idempotency_key))
INDEX expenses(user_id, spent_at)
```

Складений FK тримає правило "категорія належить користувачу" в самій БД, тому `expenses` не ходить у `categories` для перевірки.

## Запити

- список за місяць: `WHERE user_id = $1 AND spent_at >= $2 AND spent_at < $3` (по індексу);
- звіт: те саме + `GROUP BY category_id`, назви категорій - одним запитом через `categories`;
- створення: одна транзакція - вставка з `ON CONFLICT (user_id, idempotency_key) DO NOTHING`, якщо рядок не вставився - читаємо існуючий.

## Шари

- `*.routes.ts` - тільки HTTP: схеми, коди відповідей.
- `*.service.ts` - бізнес-правила і доступ, SQL не знає.
- `*.repo.ts` - SQL і транзакції. Спочатку на статичних даних, потім на Postgres з тим самим інтерфейсом.
- Контекст запиту (ID процесу, користувач, поточна транзакція) - AsyncLocalStorage, без протягування параметрів.

## Критерії приймання

- Усі сценарії з таблиці працюють через API спершу на статиці, потім на БД.
- Кожен рядок логу запиту, включно з кожним SQL і його результатом, має `bpId`; `grep <bpId>` дає весь запит.
- SQL і `begin` трапляються тільки в `*.repo.ts` і `src/db/` (перевіряє `npm run deps`).
- Один глобальний обробник помилок, без try/catch на все тіло функцій.
- Список витрат і звіт - фіксована кількість запитів, не залежить від кількості рядків.
- Старт падає одразу, якщо `SELECT now()` не пройшов.

## Out of scope

Пагінація, редагування витрат, видалення користувача, авторизація.
