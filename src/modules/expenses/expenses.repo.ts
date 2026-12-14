import { nextId, tables } from "../../db/static-data.ts";
import { NotFoundError } from "../../shared/errors.ts";
import type { Expense, NewExpense } from "./expenses.types.ts";

function toExpense(row: (typeof tables.expenses)[number]): Expense {
  const { idempotencyKey: _, ...expense } = row;
  return expense;
}

export async function listByMonth(userId: number, from: string, to: string): Promise<Expense[]> {
  return tables.expenses
    .filter((e) => e.userId === userId && e.spentAt >= from && e.spentAt < to)
    .sort((a, b) => a.spentAt.localeCompare(b.spentAt) || a.id - b.id)
    .map(toExpense);
}

export async function sumByCategory(
  userId: number,
  from: string,
  to: string,
): Promise<{ categoryId: number; total: number }[]> {
  const totals = new Map<number, number>();
  for (const e of tables.expenses) {
    if (e.userId === userId && e.spentAt >= from && e.spentAt < to) {
      totals.set(e.categoryId, (totals.get(e.categoryId) ?? 0) + e.amount);
    }
  }
  return [...totals].map(([categoryId, total]) => ({ categoryId, total }));
}

// created = false, якщо запис з таким ключем уже був
export async function create(
  userId: number,
  input: NewExpense,
  idempotencyKey: string | null,
): Promise<{ expense: Expense; created: boolean }> {
  if (idempotencyKey) {
    const existing = tables.expenses.find(
      (e) => e.userId === userId && e.idempotencyKey === idempotencyKey,
    );
    if (existing) {
      return { expense: toExpense(existing), created: false };
    }
  }
  // у БД це буде складений FK (category_id, user_id)
  if (!tables.categories.some((c) => c.id === input.categoryId && c.userId === userId)) {
    throw new NotFoundError("category");
  }
  const row = {
    id: nextId(tables.expenses),
    userId,
    categoryId: input.categoryId,
    amount: input.amount,
    spentAt: input.spentAt,
    note: input.note ?? null,
    idempotencyKey,
  };
  tables.expenses.push(row);
  return { expense: toExpense(row), created: true };
}
