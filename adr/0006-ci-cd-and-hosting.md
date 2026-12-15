# ADR-0006: CI на GitHub Actions, CD через Render з Docker-образу

- **Status:** accepted
- **Date:** 2026-12-15

## Context

Потрібно: CI, що блокує мердж; авто-деплой на стейдж після коміту в `main`; сервіс доступний з інтернету; CI не має доступу до БД стейджу/проду; без SSH з Actions на машину. Бюджет - нуль.

## Decision Drivers

- деплой ініціює хостинг, а не CI (тоді секрети БД не потрапляють у GitHub);
- безкоштовно і без власного сервера;
- той самий Docker-образ, що я перевіряю локально;
- health check перед переключенням трафіку (blue-green з завдання).

## Considered Options

### CI: GitHub Actions
- плюси: репозиторій уже на GitHub, статус `ci` прямо в правилах захисту гілки, `services: postgres` для тестів;
- мінуси: прив'язка до GitHub.

### CI: GitLab CI
- плюси: теж безкоштовно;
- мінуси: дзеркалити репозиторій, а захист гілки все одно на GitHub.

### CD: Render (web service з Dockerfile)
- плюси: сам тягне репозиторій, `autoDeployTrigger: checksPass` - деплой тільки після зеленого CI; `healthCheckPath` - трафік на нову версію тільки після 200; конфіг у репозиторії (`render.yaml`); безкоштовний план;
- мінуси: безкоштовний інстанс засинає, перший запит до 50 с; БД треба брати окремо (Neon).

### CD: Fly.io
- плюси: справжні машини, швидкий старт;
- мінуси: потрібна картка навіть для безкоштовного використання; деплой зазвичай з CI через `flyctl` з токеном - секрет у GitHub.

### CD: VPS + SSH з Actions
- плюси: повний контроль;
- мінуси: прямо заборонено умовою (SSH з Actions), сервер треба адмініструвати.

## Decision

GitHub Actions для CI, Render для CD, Neon Postgres для стейдж-БД. `render.yaml` описує сервіс; `DATABASE_URL` задається тільки в Render (`sync: false`).

## Consequences

- У GitHub немає жодного секрету БД, CI тестує на своєму тимчасовому Postgres.
- `/version` бере SHA з `RENDER_GIT_COMMIT`, який Render ставить сам ([eff3356](https://github.com/merynov-back/expense-tracker/commit/eff3356)).
- Підключення Render і Neon робиться один раз руками в їх веб-інтерфейсі (OAuth GitHub), з репозиторію це не автоматизувати.
- Прод - другий сервіс у тому ж `render.yaml` з іншою БД, механізм той самий.
