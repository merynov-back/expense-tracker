import { AsyncLocalStorage } from "node:async_hooks";
import postgres from "postgres";
import { ServiceUnavailableError } from "../shared/errors.ts";
import { logger } from "../shared/logger.ts";
import { isTransient, isUnavailable } from "./errors.ts";

export type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;

let pool: Sql | null = null;
const txStorage = new AsyncLocalStorage<Tx>();

const MAX_ATTEMPTS = 3;

export async function initDb(url: string): Promise<void> {
  pool = postgres(url, {
    max: 10,
    connect_timeout: 5,
    idle_timeout: 30,
    transform: postgres.camel,
    onnotice: () => {},
  });
  const [row] = await pool`select now() as now`;
  logger.info({ dbTime: row?.now }, "db connected");
}

export async function ping(): Promise<void> {
  await query("ping", (sql) => sql`select 1`);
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
  const count = (result as { count?: unknown } | null)?.count;
  if (typeof count === "number") {
    return count;
  }
  return Array.isArray(result) ? result.length : undefined;
}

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
      logger.warn({ tx: name, attempt, code: (err as { code?: string }).code }, "tx rollback");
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
