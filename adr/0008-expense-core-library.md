# ADR-0008: Бібліотека expense-core, межа і DI

- **Status:** accepted
- **Date:** 2026-12-15

## Context

Профіль під навантаженням ([docs/task5/profile.md](../docs/task5/profile.md)) показав, що найдорожче місце - збирання списку витрат за місяць: ціна росте з кількістю рядків, ~20% CPU йшло в сам сервіс витрат. Тут же живуть правила (місяць, дата з майбутнього, ідемпотентність), на яких тримається коректність. Умова завдання: винести такий модуль в окрему бібліотеку, залежності через DI, типізований контракт, базовий модуль не знає про реалізації.

До цього `expenses.service.ts` сам імпортував репозиторій (а через нього `postgres`), `currentUserId()` з AsyncLocalStorage і помилки з HTTP-кодами. Перевірити логіку без бази було неможливо, тільки інтеграційними тестами.

## Decision Drivers

- бібліотека не знає ні про Postgres, ні про Fastify, ні про `src/`;
- контракт видно з типів, без читання коду;
- додаток збирається і деплоїться так само, як раніше (один образ);
- малий проєкт: без DI-контейнера і без публікації в npm.

## Considered Options

### A. Залишити в `src/modules/expenses`, тільки оптимізувати
- плюси: нуль змін у збиранні;
- мінуси: умова не виконана; межа тримається тільки на правилах dependency-cruiser.

### B. npm workspace `packages/expense-core`, DI через параметри фабрики
- плюси: окремий `package.json` і `tsconfig`, власні тести без БД; залежності явні в типі `ExpenseDeps`; нічого не тягне в рантайм;
- мінуси: треба зібрати пакет перед додатком (`npm run build:lib`), Dockerfile копіює ще одну папку.

### C. DI-контейнер (awilix, tsyringe)
- плюси: автоматичне зв'язування, life-cycle;
- мінуси: для трьох залежностей це більше коду, ніж саме зв'язування; tsyringe потребує `experimentalDecorators` і `emitDecoratorMetadata`, а `npm run dev` запускає `.ts` через type stripping у Node, який декоратори не перетворює.

### D. Окремий репозиторій і пакет у npm
- плюси: справжня незалежність версій;
- мінуси: два PR на кожну зміну, публікація, версіонування - для навчального проєкту зайве.

## Decision

Варіант B.

Публічний контракт (`packages/expense-core/src/index.ts`):

- порти, які дає додаток: `ExpenseStore` (`listByMonth`, `sumByCategory`, `create`), `CategoryNames` (`namesOf(userId)`), необов'язковий годинник `now: () => Date`;
- фабрика `createExpenseService(deps): ExpenseService` з методами `create`, `listMonth`, `monthlyReport`; користувач - явний параметр, без AsyncLocalStorage;
- помилки правил - `ExpenseRuleError` з `reason: "FUTURE_DATE" | "IDEMPOTENCY_CONFLICT"`, без HTTP-кодів;
- чисті функції `monthRange`, `isFutureDate`, `samePayload` і типи `Expense`, `NewExpense`, ...

Зв'язування - один раз у `src/modules/expenses/expenses.service.ts`: репозиторій як `store`, `categoryNamesOf` з модуля категорій як `categories`. Там же `ExpenseRuleError` перетворюється на 422 / 409. Маршрути і репозиторій не змінились.

Межі перевіряє dependency-cruiser (`npm run deps`):

- `lib-knows-no-app` - з `packages/` нічого з `src/`;
- `lib-has-no-runtime-deps` - бібліотека не імпортує жодного пакета з `node_modules`;
- `app-uses-lib-entry-only` - додаток бере тільки `@expense-tracker/expense-core`, не файли з `packages/*/src`;
- `only-expenses-module-uses-lib` - з бібліотекою говорить тільки модуль витрат.

Кожне правило перевірене навмисним порушенням: 5 помилок, після відкату 0.

## Consequences

- Логіку сервісу тепер тестують фейкові порти: `packages/expense-core/tests/service.test.ts`, мілісекунди, без БД. Покриття бібліотеки 100% (поріг у `vitest.config.ts`).
- Збирання: `npm run build` спершу збирає пакет (`tsc` з `declaration`), потім додаток. `npm run dev` робить це в `predev`. У Dockerfile пакет копіюється і збирається в першому етапі, у фінальний образ іде тільки `packages/expense-core/dist` і `package.json`.
- Vitest бере бібліотеку з `src` через alias, тож тести не залежать від того, чи зібраний `dist`.
- Звідси і обмеження: якщо змінити бібліотеку і запустити `npm run dev` без перезапуску, додаток побачить старий `dist`. `--watch` стежить тільки за `src/`.
- `src/modules/expenses/expense-rules.ts` зі [spec-task3.md](../spec-task3.md) тепер `packages/expense-core/src/rules.ts`, разом з тестами; поріг покриття 100% і мутації перенесені на нові шляхи.
