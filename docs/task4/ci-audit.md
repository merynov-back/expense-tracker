# Аудит CI: брудний PR не проходить

PR [#5](https://github.com/merynov-back/expense-tracker/pull/5) з гілки `lab4-ci-audit`, 15.12.2026. Кожен коміт прибирав попереднє порушення і додавав одне нове, щоб у кожному прогоні була рівно одна причина. Локальні хуки обходив через `--no-verify`: якраз це і має ловити CI.

| # | Порушення | Коміт | Прогін | Що впало |
| - | --------- | ----- | ------ | -------- |
| 1 | зайві пробіли в `expense-rules.ts` | [a73bc20](https://github.com/merynov-back/expense-tracker/commit/a73bc20) | [49422243044](https://github.com/merynov-back/expense-tracker/actions/runs/49422243044) | `format and lint` (`biome ci`) |
| 2 | невикористана змінна | [26c775e](https://github.com/merynov-back/expense-tracker/commit/26c775e) | [49422371725](https://github.com/merynov-back/expense-tracker/actions/runs/49422371725) | `format and lint`: `noUnusedVariables` |
| 3 | помилка типів (число замість рядка) | [6563f08](https://github.com/merynov-back/expense-tracker/commit/6563f08) | [49422508158](https://github.com/merynov-back/expense-tracker/actions/runs/49422508158) | `build`: `TS2322` |
| 4 | справжній баг: грудень -> січень того ж року | [3ce975a](https://github.com/merynov-back/expense-tracker/commit/3ce975a) | [49422663020](https://github.com/merynov-back/expense-tracker/actions/runs/49422663020) | `tests`: `expected ['2026-12-01', '2026-01-01'] to deeply equal ['2026-12-01', '2027-01-01']` |
| 5 | код чистий, але коміт `fixed stuff` | [d8df516](https://github.com/merynov-back/expense-tracker/commit/d8df516) | [49422803285](https://github.com/merynov-back/expense-tracker/actions/runs/49422803285) | `commit messages`: `subject may not be empty`, `type may not be empty` |

Після 5-го прогону всі кроки, крім commitlint, зелені, а PR все одно `mergeStateStatus: BLOCKED`, кнопка merge неактивна. PR закрито без мерджу.

## Захист main

Налаштовано через `gh api -X PUT repos/merynov-back/expense-tracker/branches/main/protection`:

```
{"admins":true,"approvals":0,"checks":["ci"],"deletions":false,"force":false,"pr_required":true,"strict":true}
```

Прямий push у `main` (спроба 15.12.2026):

```
remote: error: GH006: Protected branch update failed for refs/heads/main.
remote: - Changes must be made through a pull request.
remote: - Required status check "ci" is expected.
 ! [remote rejected] 2fa2c4d -> main (protected branch hook declined)
```

`approvals: 0` - бо я працюю один; PR обов'язковий, але схвалювати нема кому. Правила діють і на адміна (`admins: true`).
