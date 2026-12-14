import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import postgres from "postgres";
import { logger } from "../shared/logger.ts";

const MIGRATIONS_DIR = join(process.cwd(), "migrations");
// будь-яке число, головне однакове: два процеси не будуть мігрувати одночасно
const LOCK_ID = 7_310_001;

export async function migrate(url: string): Promise<string[]> {
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  const applied: string[] = [];
  try {
    await sql`select pg_advisory_lock(${LOCK_ID})`;
    await sql`
      create table if not exists schema_migrations (
        name text primary key,
        applied_at timestamptz not null default now()
      )`;
    const done = new Set((await sql`select name from schema_migrations`).map((r) => r.name));
    const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort();

    for (const file of files) {
      if (done.has(file)) {
        continue;
      }
      const text = await readFile(join(MIGRATIONS_DIR, file), "utf8");
      await sql.begin(async (tx) => {
        await tx.unsafe(text);
        await tx`insert into schema_migrations (name) values (${file})`;
      });
      logger.info({ migration: file }, "migration applied");
      applied.push(file);
    }
    return applied;
  } finally {
    await sql`select pg_advisory_unlock(${LOCK_ID})`.catch(() => {});
    await sql.end();
  }
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    logger.fatal("DATABASE_URL is not set");
    process.exit(1);
  }
  const applied = await migrate(url);
  logger.info({ count: applied.length }, "migrations done");
}
