# Доказ: хуки блокують брудний код

Перевіряв 15.12.2026 на гілці `lab1-foundation`. Вивід терміналу скопійований як є, тільки декоративні символи (галочки, рамки) замінені на ASCII.

## pre-commit: помилка Biome

Додав у `src/app.ts` невикористану змінну і `console.log` без крапки з комою, зробив `git add` і `git commit`.

```
... Backing up original state...
OK Done backing up original state (dff8827)!
... Running tasks for staged files...
    *.{ts,js,json} - 1 file
      ... biome check --no-errors-on-unmatched

X biome check --no-errors-on-unmatched

X Failed to run tasks for staged files!
v Skipped staging changes from tasks...
... Reverting to original state because of errors...
OK Done reverting to original state!
... Cleaning up temporary files...
OK Done cleaning up temporary files!

X biome check --no-errors-on-unmatched:
src/app.ts:22:9 lint/correctness/noUnusedVariables  FIXABLE  --------

  x This variable unused is unused.

    20 |   });
    21 |
  > 22 |   const unused = 1;
       |         ^^^^^^
    23 |   console.log("debug")
    24 |   app.get("/health", async () => ({ status: "ok" }));

  i Unused variables are often the result of typos, incomplete refactors, or other sources of bugs.

  i Unsafe fix: If this is intentional, prepend unused with an underscore.

    20 20 |     });
    21 21 |
    22    | -   const unused = 1;
       22 | +   const _unused = 1;
    23 23 |     console.log("debug")
    24 24 |     app.get("/health", async () => ({ status: "ok" }));


src/app.ts:23:3 lint/suspicious/noConsole  FIXABLE  --------

  x Don't use console.

    22 |   const unused = 1;
  > 23 |   console.log("debug")
       |   ^^^^^^^^^^^
    24 |   app.get("/health", async () => ({ status: "ok" }));
    25 |   app.get("/version", async () => ({ sha: config.gitSha }));

  i The use of console is often reserved for debugging.

  i Unsafe fix: Remove console.

    21 21 |
    22 22 |     const unused = 1;
    23    | -   console.log("debug")
    24 23 |     app.get("/health", async () => ({ status: "ok" }));
    25 24 |     app.get("/version", async () => ({ sha: config.gitSha }));


src/app.ts format --------

  x Formatter would have printed the following content:

    23 |   console.log("debug");
       |                       +

Checked 1 file in 5ms. No fixes applied.
Found 3 errors.
check --------

  x Some errors were emitted while running checks.
husky - pre-commit script failed (code 1)
exit 1
```

Коміт не створився (`git log` показує попередній `4fd2087`). Зміни відкотив.

## pre-push: smoke-тест падає

Змінив відповідь `/health` на `{ status: "up" }`, закомітив (Biome тут не заперечує) і спробував `git push`.

```
RUN  v5.1.2 /Users/merynov/Desktop/Node.js/expense-tracker

 > tests/smoke.test.ts (3 tests | 1 failed) 25ms
   > smoke (3)
     x GET /health -> 200 23ms

------- Failed Tests 1 -------

 FAIL  tests/smoke.test.ts > smoke > GET /health -> 200
AssertionError: expected { status: 'up' } to deeply equal { status: 'ok' }

- Expected
+ Received

  {
-   "status": "ok",
+   "status": "up",
  }

 > tests/smoke.test.ts:13:24
     11|     const res = await app.inject({ method: "GET", url: "/health" });
     12|     expect(res.statusCode).toBe(200);
     13|     expect(res.json()).toEqual({ status: "ok" });
       |                        ^
     14|   });
     15|

--------[1/1]-


 Test Files  1 failed (1)
      Tests  1 failed | 2 passed (3)
   Start at  01:01:46
   Duration  188ms (import 61%, tests 19%, transform 19%, worker 1%)

husky - pre-push script failed (code 1)
error: failed to push some refs to 'https://github.com/merynov-back/expense-tracker.git'
exit 1
```

Гілка на GitHub не з'явилась (`git ls-remote origin lab1-foundation` нічого не повернув). Локальний коміт прибрав, він нікуди не потрапив.
