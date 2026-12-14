import postgres from "postgres";
import { logger } from "../shared/logger.ts";
import { tables } from "./static-data.ts";

// ті самі дані, що були в прототипі. Тільки для локальної розробки, не для проду
export async function seed(url: string): Promise<boolean> {
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    const [{ count }] = (await sql`select count(*)::int as count from users`) as unknown as [
      { count: number },
    ];
    if (count > 0) {
      return false;
    }
    await sql.begin(async (tx) => {
      const userIds = new Map<number, number>();
      for (const u of tables.users) {
        const [row] = await tx`insert into users (name) values (${u.name}) returning id`;
        userIds.set(u.id, row?.id);
      }
      const categoryIds = new Map<number, number>();
      for (const c of tables.categories) {
        const [row] = await tx`
          insert into categories (user_id, name)
          values (${userIds.get(c.userId) ?? null}, ${c.name}) returning id`;
        categoryIds.set(c.id, row?.id);
      }
      for (const e of tables.expenses) {
        await tx`
          insert into expenses (user_id, category_id, amount, spent_at, note)
          values (${userIds.get(e.userId) ?? null}, ${categoryIds.get(e.categoryId) ?? null},
                  ${e.amount}, ${e.spentAt}, ${e.note})`;
      }
    });
    return true;
  } finally {
    await sql.end();
  }
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    logger.fatal("DATABASE_URL is not set");
    process.exit(1);
  }
  const inserted = await seed(url);
  logger.info({ inserted }, inserted ? "seed done" : "db is not empty, seed skipped");
}
