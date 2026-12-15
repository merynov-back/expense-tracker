import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { migrate } from "../../src/db/migrate.ts";

let root: string;
let sql: postgres.Sql;
const suffix = Date.now();

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "migrations-"));
  await mkdir(join(root, "data"));
  await mkdir(join(root, "indexes"));
  sql = postgres(inject("databaseUrl"), { max: 2, onnotice: () => {} });
  await sql.unsafe(`create table probe_${suffix} (id int primary key, v text)`);
  await sql.unsafe(`insert into probe_${suffix} values (1, ' a '), (2, 'b')`);
});

afterAll(async () => {
  await sql.end();
});

describe("migrate", () => {
  it("індекси: CREATE INDEX CONCURRENTLY поза транзакцією, вдруге нічого не робить", async () => {
    await writeFile(
      join(root, "indexes", `001_probe_${suffix}.sql`),
      `create index concurrently if not exists probe_${suffix}_v_idx on probe_${suffix} (v)`,
    );
    expect(await migrate(inject("databaseUrl"), "indexes", root)).toEqual([
      `001_probe_${suffix}.sql`,
    ]);
    expect(await migrate(inject("databaseUrl"), "indexes", root)).toEqual([]);
    const [row] =
      await sql`select indisvalid from pg_index where indexrelid = ${`probe_${suffix}_v_idx`}::regclass`;
    expect(row?.indisvalid).toBe(true);
  });

  it("дані: окрема таблиця обліку, файл застосовується один раз", async () => {
    await writeFile(
      join(root, "data", `001_trim_${suffix}.sql`),
      `update probe_${suffix} set v = trim(v) where v <> trim(v)`,
    );
    expect(await migrate(inject("databaseUrl"), "data", root)).toHaveLength(1);
    expect(await migrate(inject("databaseUrl"), "data", root)).toHaveLength(0);
    const rows = await sql.unsafe(`select v from probe_${suffix} order by id`);
    expect(rows.map((r) => r.v)).toEqual(["a", "b"]);
    const [logged] =
      await sql`select count(*)::int as n from data_migrations where name = ${`001_trim_${suffix}.sql`}`;
    expect(logged?.n).toBe(1);
  });

  it("структура: таблиця заблокована -> падає за lock_timeout, а не висить", async () => {
    const holder = postgres(inject("databaseUrl"), { max: 1, onnotice: () => {} });
    let release: () => void = () => {};
    const locked = new Promise<void>((resolve) => {
      holder
        .begin(async (tx) => {
          await tx.unsafe(`lock table probe_${suffix} in access exclusive mode`);
          resolve();
          await new Promise<void>((r) => {
            release = r;
          });
        })
        .catch(() => {});
    });
    await locked;

    const structureRoot = join(root, "structure");
    await mkdir(structureRoot);
    await writeFile(
      join(structureRoot, `900_alter_${suffix}.sql`),
      `alter table probe_${suffix} add column extra int`,
    );

    const started = performance.now();
    await expect(migrate(inject("databaseUrl"), "structure", structureRoot)).rejects.toMatchObject({
      code: "55P03",
    });
    const ms = performance.now() - started;
    release();
    await holder.end();

    expect(ms).toBeGreaterThan(4000);
    expect(ms).toBeLessThan(10000);
    const [logged] =
      await sql`select count(*)::int as n from schema_migrations where name = ${`900_alter_${suffix}.sql`}`;
    expect(logged?.n).toBe(0);
  });

  it("нема папки - нема міграцій", async () => {
    expect(await migrate(inject("databaseUrl"), "data", join(root, "nope"))).toEqual([]);
  });
});
