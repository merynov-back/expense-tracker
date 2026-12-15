import postgres from "postgres";
import { migrate } from "../../src/db/migrate.ts";

const ADMIN_URL = process.env.PERF_ADMIN_URL ?? "postgres://app:app@localhost:56432/postgres";
const DB = "perf";
const USERS = 2000;
const ACTIVE = 20;
const PER_USER = 300;
const PER_ACTIVE = 12000;

const admin = postgres(ADMIN_URL, { max: 1, onnotice: () => {} });
await admin.unsafe(`drop database if exists ${DB} with (force)`);
await admin.unsafe(`create database ${DB}`);
await admin.end();

const url = new URL(ADMIN_URL);
url.pathname = `/${DB}`;
await migrate(url.toString(), "structure");

const sql = postgres(url.toString(), { max: 1, onnotice: () => {} });
const started = performance.now();
await sql.begin(async (tx) => {
  await tx`select setseed(0.42)`;
  await tx`insert into users (name) select 'user-' || g from generate_series(1, ${USERS + ACTIVE}::int) g`;
  await tx`
    insert into categories (user_id, name)
    select u.id, 'cat-' || c from users u, generate_series(1, 8) c order by u.id, c`;
  await tx`
    insert into expenses (user_id, category_id, amount, spent_at)
    select u, (u - 1) * 8 + 1 + floor(random() * 8)::int, 100 + floor(random() * 50000)::int,
           date '2026-01-01' + floor(random() * 334)::int
    from generate_series(1, ${USERS}::int) u, generate_series(1, ${PER_USER}::int) n`;
  await tx`
    insert into expenses (user_id, category_id, amount, spent_at)
    select u, (u - 1) * 8 + 1 + floor(random() * 8)::int, 100 + floor(random() * 50000)::int,
           date '2026-01-01' + floor(random() * 334)::int
    from generate_series(${USERS + 1}::int, ${USERS + ACTIVE}::int) u, generate_series(1, ${PER_ACTIVE}::int) n`;
});
await sql`analyze`;
const [stats] = await sql`
  select (select count(*) from users)::int as users,
         (select count(*) from categories)::int as categories,
         (select count(*) from expenses)::int as expenses,
         pg_size_pretty(pg_database_size(current_database())) as size`;
process.stdout.write(
  `${JSON.stringify({ ...stats, seconds: Math.round((performance.now() - started) / 100) / 10 })}\n`,
);
await sql.end();
