# expense-tracker

Невеликий бекенд для обліку особистих витрат: користувачі, категорії, витрати і звіт за місяць.

Зараз (Завдання 1) готовий каркас: модулі-заглушки, `/health`, `/version`, хуки і перевірки. Бізнес-логіка і БД - у Завданні 2.

## Запуск

Потрібен Node 24 (`.nvmrc`).

```
npm install          # заодно ставить git-хуки (husky)
npm run dev          # запуск без збірки, з перезапуском
npm run build        # tsc -> dist/
npm run start:local  # dist/ + SHA поточного коміта в /version
npm run check        # lint + build + deps + smoke-тест
```

```
curl localhost:3000/health   # {"status":"ok"}
curl localhost:3000/version  # {"sha":"..."}
```

## Структура

```
src/
  app.ts            збирає Fastify, глобальний обробник помилок
  server.ts         старт
  http/             хелпери для роутів
  shared/           конфіг, помилки
  modules/
    users/          index.ts - публічний API модуля
    categories/
    expenses/
tests/smoke.test.ts
```

Межі модулів описані в [spec.md](spec.md) і перевіряються `npm run deps`.

## Документи

- [spec.md](spec.md)
- [standards/](standards/) - формат spec, шаблон ADR, мій DoD, перелік перевірок
- [adr/](adr/)
- Завдання 1: [DEFENSE](docs/task1/DEFENSE.md), [доказ роботи хуків](docs/task1/hook-proof.md)
