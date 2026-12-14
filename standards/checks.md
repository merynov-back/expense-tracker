# Перевірки

| Перевірка | Команда | Коли |
| --- | --- | --- |
| формат + лінт (тільки змінені файли) | `lint-staged` -> `biome check` | pre-commit |
| формат + лінт (весь проєкт) | `npm run lint` | pre-push, `npm run check` |
| збірка (типи) | `npm run build` (`tsc`) | pre-push, `npm run check` |
| межі модулів, цикли | `npm run deps` (dependency-cruiser) | pre-push, `npm run check` |
| smoke-тест | `npm run test:smoke` | pre-push, `npm run check` |

Чому так:

- pre-commit має бути швидким (до пари секунд), тому там тільки Biome по staged файлах.
- Збірка і тести довші, їх запускаю на pre-push, щоб не дратували на кожному коміті.
- `npm run check` запускає все підряд. Те саме потім буде в CI (Завдання 4).
- Biome в хуці тільки перевіряє, нічого не переписує сам. Так видно, що саме не так, і в коміт не потрапляють зміни, яких я не бачив.
