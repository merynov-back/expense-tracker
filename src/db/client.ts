import { AsyncLocalStorage } from "node:async_hooks";
import postgres from "postgres";
import { ServiceUnavailableError } from "../shared/errors.ts";
import { logger } from "../shared/logger.ts";
import { isTransient, isUnavailable } from "./errors.ts";

export type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;

let pool: Sql | null = null;
// поточна транзакція, щоб репозиторії всередині transaction() брали її, а не пул
const txStorage = new AsyncLocalStorage<Tx>();

const MAX_ATTEMPTS = 3;

export async function initDb(url: string): Promise<void> {
  pool = postgres(url, {
    max: 10,
    // за замовчуванням 30 с, запит висів би пів хвилини, поки БД лежить
    connect_timeout: 5,
    idle_timeout: 30,
    transform: postgres.camel,
    onnotice: () => {},
  });
  // падаємо на старті, а не на першому запиті
  const [row] = await pool`select now() as now`;
  logger.info({ dbTime: row?.now }, "db connected");
}

export async function closeDb(): Promise<void> {
  await pool?.end({ timeout: 5 });
  pool = null;
}

function db(): Sql {
  const current = txStorage.getStore() ?? pool;
  if (!current) {
    throw new Error("db is not initialized, call initDb() first");
  }
  return current as Sql;
}

function rowsOf(result: unknown): number | undefined {
  if (Array.isArray(result)) {
    return result.length;
  }
  return (result as { count?: number } | null)?.count;
}

// кожен запит іде через цю функцію, щоб у лозі був і запит, і результат
export async function query<T>(name: string, fn: (sql: Sql) => Promise<T>): Promise<T> {
  const started = performance.now();
  try {
    const result = await fn(db());
    logger.info({ db: name, rows: rowsOf(result), ms: elapsed(started) }, "db query");
    return result;
  } catch (err) {
    logger.warn(
      { db: name, ms: elapsed(started), code: (err as { code?: string }).code },
      "db error",
    );
    if (isUnavailable(err)) {
      throw new ServiceUnavailableError();
    }
    throw err;
  }
}

export async function transaction<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const root = pool;
  if (!root) {
    throw new Error("db is not initialized, call initDb() first");
  }
  for (let attempt = 1; ; attempt++) {
    try {
      logger.info({ tx: name, attempt }, "tx begin");
      const result = (await root.begin((tx) => txStorage.run(tx, fn))) as T;
      logger.info({ tx: name }, "tx commit");
      return result;
    } catch (err) {
      if (isTransient(err) && attempt < MAX_ATTEMPTS) {
        logger.warn({ tx: name, attempt }, "tx retry");
        await new Promise((r) => setTimeout(r, 20 * attempt));
        continue;
      }
      logger.warn({ tx: name, attempt }, "tx rollback");
      if (isUnavailable(err) || isTransient(err)) {
        throw new ServiceUnavailableError();
      }
      throw err;
    }
  }
}

function elapsed(started: number): number {
  return Math.round((performance.now() - started) * 10) / 10;
}
