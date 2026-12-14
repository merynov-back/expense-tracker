import { query, transaction } from "../../db/client.ts";
import { mapConstraint } from "../../db/errors.ts";
import { NotFoundError, UnauthorizedError } from "../../shared/errors.ts";
import type { Expense, NewExpense } from "./expenses.types.ts";

export async function listByMonth(userId: number, from: string, to: string): Promise<Expense[]> {
  return query(
    "expenses.listByMonth",
    (sql) => sql<Expense[]>`
      select id, user_id, category_id, amount, spent_at::text as spent_at, note
      from expenses
      where user_id = ${userId} and spent_at >= ${from} and spent_at < ${to}
      order by spent_at, id`,
  );
}

export async function sumByCategory(
  userId: number,
  from: string,
  to: string,
): Promise<{ categoryId: number; total: number }[]> {
  const rows = await query(
    "expenses.sumByCategory",
    (sql) => sql<{ categoryId: number; total: string }[]>`
      select category_id, sum(amount) as total
      from expenses
      where user_id = ${userId} and spent_at >= ${from} and spent_at < ${to}
      group by category_id`,
  );
  // sum() по integer дає bigint, драйвер віддає його рядком
  return rows.map((r) => ({ categoryId: r.categoryId, total: Number(r.total) }));
}

// created = false, якщо запис з таким ключем уже був
export async function create(
  userId: number,
  input: NewExpense,
  idempotencyKey: string | null,
): Promise<{ expense: Expense; created: boolean }> {
  return transaction("expenses.create", async () => {
    const [inserted] = await query(
      "expenses.insert",
      (sql) => sql<Expense[]>`
        insert into expenses (user_id, category_id, amount, spent_at, note, idempotency_key)
        values (${userId}, ${input.categoryId}, ${input.amount}, ${input.spentAt},
                ${input.note ?? null}, ${idempotencyKey})
        on conflict (user_id, idempotency_key) do nothing
        returning id, user_id, category_id, amount, spent_at::text as spent_at, note`,
    ).catch(
      mapConstraint({
        expenses_category_fkey: () => new NotFoundError("category"),
        expenses_user_id_fkey: () => new UnauthorizedError("unknown user"),
      }),
    );
    if (inserted) {
      return { expense: inserted, created: true };
    }
    // сюди потрапляємо тільки коли ключ уже був
    const [existing] = await query(
      "expenses.findByKey",
      (sql) => sql<Expense[]>`
        select id, user_id, category_id, amount, spent_at::text as spent_at, note
        from expenses where user_id = ${userId} and idempotency_key = ${idempotencyKey}`,
    );
    if (!existing) {
      throw new Error("idempotency conflict but no row found");
    }
    return { expense: existing, created: false };
  });
}
