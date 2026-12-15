# Профіль і план запитів

Все на зібраному `dist/server.js` з тією ж конфігурацією, що в образі, база `perf` (840 000 витрат, 100 МБ), Postgres 17 у Docker. Сценарій - найдорожчий за даними: список за місяць у активного користувача (~1100 рядків). Команда:

```
npm run seed:big
SCENARIO="S1 list (active" npm run profile
```

## CPU проти очікування

| | до (9e4c8d7) | після (8489645) |
| --- | --- | --- |
| RPS під профайлером | 1270 | 1904 |
| CPU процесу Node | 85% | 96% |
| CPU Postgres (сума по ядрах) | 148% | 198% |
| idle у профілі Node | 21% | 9% |
| RSS під навантаженням | 90-242 МБ | 90-238 МБ |

У Docker 10 ядер, Postgres використовує два, тобто він не впирається. Node - один потік, і він зайнятий на 85-96%. Висновок: обмеження в Node, на CPU, а не в очікуванні БД. Затримка p50 6 мс при 10 клієнтах - це черга на event loop: 10 / 1270 RPS = 7.9 мс на запит при ~0.7 мс чистого CPU.

## Топ функцій за self time

До:

| Функція | CPU |
| --- | --- |
| `listExpenses` (expenses.service) | 12.2% |
| `map` з `{ ...r, categoryName }` (expenses.service) | 8.3% |
| `serialize` (fastify, `JSON.stringify`) | 7.6% |
| `preSerializationHookEnd` (fastify) | 7.2% |
| `row` (postgres, розбір рядка) | 6.5% |
| `utf8Slice` | 5.3% |
| `writev` | 3.5% |
| `getCategoryNames` | 2.5% |

Майже 20% - збирання відповіді з рядків драйвера через `map` і spread. Окремий мікрозамір на 1100 рядках: `map` + spread по масиву з драйвера - 0.049 мс, звичайний цикл з літералом фіксованої форми - 0.009 мс. Ще ~15% - `JSON.stringify` без схеми.

Після:

| Функція | CPU |
| --- | --- |
| серіалізація fast-json-stringify (`anonymous0`, `anonymous1`, `asInteger`, `asString`, `escapeStringLoop`) | 26.6% |
| `row` + `DataRow` (postgres) | 12.6% |
| `utf8Slice` | 7.1% |
| `writev` | 4.6% |
| `listMonth` (expense-core) | 3.1% |

`listMonth` - 3% замість ~20%. Те, що лишилось, - розбір рядків драйвером і запис JSON. Обидва ростуть лінійно від кількості рядків у відповіді, і це наступний крок (пагінація), не зроблений тут.

## Час SQL з логів

| Запит | до, мс | після, мс | рядків |
| --- | --- | --- | --- |
| `expenses.listByMonth` | 3.49 | 3.14 | 1093 |
| назви категорій | 2.39 (`namesByIds`, після списку) | 1.78 (`namesByUser`, паралельно зі списком) | 8 |

Запит на 8 рядків "триває" 2 мс, хоча в Postgres він займає десяті частки мілісекунди: решта - чекання, поки event loop звільниться. Це ще одне підтвердження, що час у логах SQL тут показує зайнятість Node, а не базу.

## EXPLAIN ANALYZE

`listByMonth`, звичайний користувач (30 рядків за місяць):

```
Sort  (actual time=0.861..0.862 rows=30 loops=1)
  Sort Key: ((spent_at)::text), id
  ->  Index Scan using expenses_user_spent_idx on expenses (actual time=0.119..0.811 rows=30 loops=1)
        Index Cond: ((user_id = 712) AND (spent_at >= '2026-11-01'::date) AND (spent_at < '2026-12-01'::date))
        Buffers: shared hit=33
Execution Time: 0.916 ms
```

`listByMonth`, активний користувач (1103 рядки):

```
Sort  (actual time=1.091..1.118 rows=1103 loops=1)
  Sort Key: ((spent_at)::text), id
  Sort Method: quicksort  Memory: 100kB
  ->  Bitmap Heap Scan on expenses (actual time=0.128..0.644 rows=1103 loops=1)
        ->  Bitmap Index Scan on expenses_user_spent_idx (actual time=0.109..0.109 rows=1103 loops=1)
Execution Time: 1.183 ms
```

`sumByCategory`: 0.16 мс (30 рядків -> 8 груп) і 0.35 мс (1103 рядки -> 8 груп, HashAggregate). Індекс `(user_id, spent_at)` працює в усіх чотирьох випадках, повного сканування нема.

Знахідка в плані: `Sort Key: ((spent_at)::text)`. У `select` є `spent_at::text as spent_at`, і `order by spent_at` сортував за цим текстовим псевдонімом, а не за датою. Для ISO-дат порядок той самий, але це випадковість, і планувальник не може взяти порядок з індексу. Виправлено: `order by expenses.spent_at, expenses.id` ([7cb88f5](https://github.com/merynov-back/expense-tracker/commit/7cb88f5)).

Індекс `(user_id, spent_at, id)` я пробував (`create index concurrently`) і прибрав:

| План для активного користувача | Execution Time |
| --- | --- |
| планувальник сам (bitmap + sort, новий індекс не бере) | 0.72 мс |
| примусово `enable_bitmapscan = off` (index scan без sort) | 0.31 мс |
| звичайний користувач, новий індекс | 0.16 мс |

Виграш до 0.4 мс CPU Postgres на запит, коли Postgres не вузьке місце, і тільки якщо примусити план. Ціна - ще один індекс на 840 000 рядків і повільніший запис. Не варте того, тому в `migrations/indexes/` нічого не додав.
