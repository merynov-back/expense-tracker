import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import postgres from "postgres";
import { logger } from "../shared/logger.ts";

export type MigrationKind = "structure" | "data" | "indexes";

type KindSettings = {
  dir: string;
  table: string;
  inTransaction: boolean;
  lockTimeout: string;
  statementTimeout: string;
};

const KINDS: Record<MigrationKind, KindSettings> = {
  structure: {
    dir: ".",
    table: "schema_migrations",
    inTransaction: true,
    lockTimeout: "5s",
    statementTimeout: "60s",
  },
  data: {
    dir: "data",
    table: "data_migrations",
    inTransaction: true,
    lockTimeout: "5s",
    statementTimeout: "0",
  },
  indexes: {
    dir: "indexes",
    table: "index_migrations",
    inTransaction: false,
    lockTimeout: "0",
    statementTimeout: "0",
  },
};

const LOCK_ID = 7_310_001;

async function listSqlFiles(dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries
      .filter((e) => e.isFile() && e.name.endsWith(".sql"))
      .map((e) => e.name)
      .sort();
  } catch (err) {
    if ((err as { code?: string }).code === "ENOENT") {
      return [];
    }
    throw err;
  }
}

export async function migrate(
  url: string,
  kind: MigrationKind = "structure",
  root: string = join(process.cwd(), "migrations"),
): Promise<string[]> {
  const settings = KINDS[kind];
  const dir = join(root, settings.dir);
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  const applied: string[] = [];
  try {
    await sql`select pg_advisory_lock(${LOCK_ID})`;
    await sql.unsafe(`
      create table if not exists ${settings.table} (
        name text primary key,
        applied_at timestamptz not null default now()
      )`);
    const done = new Set(
      (await sql.unsafe(`select name from ${settings.table}`)).map((r) => r.name as string),
    );

    for (const file of await listSqlFiles(dir)) {
      if (done.has(file)) {
        continue;
      }
      const text = await readFile(join(dir, file), "utf8");
      if (settings.inTransaction) {
        await sql.begin(async (tx) => {
          await tx.unsafe(`set local lock_timeout = '${settings.lockTimeout}'`);
          await tx.unsafe(`set local statement_timeout = '${settings.statementTimeout}'`);
          await tx.unsafe(text);
          await tx.unsafe(`insert into ${settings.table} (name) values ($1)`, [file]);
        });
      } else {
        await sql.unsafe(text);
        await sql.unsafe(`insert into ${settings.table} (name) values ($1)`, [file]);
      }
      logger.info({ migration: file, kind }, "migration applied");
      applied.push(file);
    }
    return applied;
  } finally {
    await sql`select pg_advisory_unlock(${LOCK_ID})`.catch(() => {});
    await sql.end();
  }
}

function parseKind(arg: string | undefined): MigrationKind {
  if (arg === undefined) {
    return "structure";
  }
  if (arg in KINDS) {
    return arg as MigrationKind;
  }
  throw new Error(`unknown migration kind: ${arg}`);
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    logger.fatal("DATABASE_URL is not set");
    process.exit(1);
  }
  const kind = parseKind(process.argv[2]);
  const applied = await migrate(url, kind);
  logger.info({ kind, count: applied.length }, "migrations done");
}
