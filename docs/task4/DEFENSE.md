# DEFENSE - Завдання 4: CI/CD і розгортання

**1. Намір і критерії.** CI, що блокує брудний PR, і CD на стейдж з того самого Docker-образу, з міграціями при старті і переключенням трафіку тільки після готовності. Специфікація: [spec-task4.md](../../spec-task4.md).

**2. Топ-3, які я знайшов і виправив** (перша версія проти spec):

| # | Що було не так (проти якого пункту spec) | Виправлення | Що треба було одразу написати в spec |
| - | ---------------------------------------- | ----------- | ------------------------------------ |
| 1 | Раннер міграцій із Завдання 2 запускав усе одним кроком у транзакції без `lock_timeout`: індекс на великій таблиці або зайнята таблиця тримали б старт невідомо скільки. Проти "міграції без простою". | [89c5f5b](https://github.com/merynov-back/expense-tracker/commit/89c5f5b) - структура / дані / індекси, `lock_timeout 5s`; тест [e1771a7](https://github.com/merynov-back/expense-tracker/commit/e1771a7): заблокована таблиця -> `55P03` за 5 с | Для кожного виду міграцій - коли запускається і скільки може чекати |
| 2 | `/version` брав тільки `GIT_SHA`, а Render його не ставить: на стейджі було б `dev`. Проти "`/version` = SHA коміту `main`". | [eff3356](https://github.com/merynov-back/expense-tracker/commit/eff3356) - спершу `RENDER_GIT_COMMIT`, потім `GIT_SHA` з build arg | Звідки береться SHA на кожному оточенні |
| 3 | Перша версія захисту `main` вимагала тільки статус `ci`, без обов'язкового PR: коміт, що пройшов CI в іншій гілці, можна було б запушити прямо. Проти "тільки через PR". | налаштування захисту + доказ у [ci-audit.md](ci-audit.md) ([902f2fd](https://github.com/merynov-back/expense-tracker/commit/902f2fd)): прямий push -> `GH006 ... must be made through a pull request` | Політика мерджа як перелік прапорців, які можна звірити з `gh api` |

Дрібне: `actions/checkout@v4` і `setup-node@v4` працювали на застарілому Node 20 (попередження в першому прогоні) -> v7 ([fbe85c5](https://github.com/merynov-back/expense-tracker/commit/fbe85c5)).

**3. Ключове рішення:** GitHub Actions для CI + Render для CD з Docker-образу. Деплой ініціює Render після зеленого CI (`autoDeployTrigger: checksPass`), тому в GitHub нема ні секретів БД, ні SSH. Розглядав GitLab CI, Fly.io і VPS з SSH - [adr/0006-ci-cd-and-hosting.md](../../adr/0006-ci-cd-and-hosting.md). Міграції: [adr/0007-zero-downtime-migrations.md](../../adr/0007-zero-downtime-migrations.md).

**4. Перевірка:**

- CI блокує брудний PR: 5 навмисних порушень (формат, лінт, типи, тест, коміт) -> 5 червоних прогонів, PR `BLOCKED`: [ci-audit.md](ci-audit.md). Зелені прогони - на кожному коміті PR цього завдання.
- Образ як на стейджі, порожня БД: `docker build --build-arg GIT_SHA=$(git rev-parse --short HEAD) -t expense-tracker:local .` і `docker run` з `DATABASE_URL` -> `migration applied` -> `/ready` 200 -> `/version` `{"sha":"e1771a7"}`; процес працює від користувача `node`.
- `npm run verify:staging` перевірений на цьому образі: збіг SHA з `origin/main` -> `OK`, інший SHA -> `MISMATCH`.
- Стейдж на Render + Neon: підключення через їх веб-інтерфейс описане в README (розділ CI/CD); після підключення - `STAGING_URL=... npm run verify:staging`.
