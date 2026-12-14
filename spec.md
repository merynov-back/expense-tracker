# spec: expense-tracker

## Намір

Людина записує свої витрати по категоріях і в кінці місяця дивиться, скільки пішло на кожну категорію. Один сервіс з HTTP API, без фронтенду.

## Модулі

| Модуль | Що робить | Від кого залежить |
| --- | --- | --- |
| `users` | створити користувача, отримати за id | ні від кого |
| `categories` | категорії користувача: список, створити, видалити | `users` |
| `expenses` | витрати: додати, список за місяць, звіт за місяць | `categories` |
| `shared` | конфіг, класи помилок | ні від кого |
| `app` | збирає Fastify, глобальний обробник помилок, `/health`, `/version` | усі модулі |

```mermaid
flowchart LR
  app --> users
  app --> categories
  app --> expenses
  expenses --> categories
  categories --> users
  users --> shared
  categories --> shared
  expenses --> shared
```

Модулі звертаються один до одного тільки через свій `index.ts`.

## Дані

```mermaid
erDiagram
  USERS ||--o{ CATEGORIES : has
  USERS ||--o{ EXPENSES : has
  CATEGORIES ||--o{ EXPENSES : groups
  USERS {
    int id PK
    string name
  }
  CATEGORIES {
    int id PK
    int user_id FK
    string name
  }
  EXPENSES {
    int id PK
    int user_id FK
    int category_id FK
    int amount
    date spent_at
    string note
  }
```

`amount` - ціле число в копійках, щоб не було помилок округлення.

## Як оновлюються дані

1. **Додати витрату** `POST /expenses`: беремо користувача з `X-User-Id`, перевіряємо що категорія його, вставляємо рядок в `expenses`.
2. **Видалити категорію** `DELETE /categories/:id`: якщо в категорії є витрати - 409, нічого не видаляємо.
3. **Звіт за місяць** `GET /reports/monthly?month=2026-12`: тільки читання, `SUM(amount)` з групуванням по категоріях.

## Критерії приймання

- pre-commit блокує коміт з помилкою Biome.
- pre-push блокує push, якщо не збирається `tsc` або падає smoke-тест.
- `GET /health` відповідає 200.
- Між модулями немає циклів.
- `npm run check` проходить на чистому клоні.

## Out of scope

- Справжня авторизація (поки тільки заголовок `X-User-Id`).
- Валюти, фронтенд.
- БД: з'явиться в Завданні 2, зараз сервіси - заглушки.
