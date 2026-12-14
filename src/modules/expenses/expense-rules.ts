import type { Expense, NewExpense } from "./expenses.types.ts";

const MAX_UTC_OFFSET_MS = 14 * 3600_000;

export function monthRange(month: string): [string, string] {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return [`${month}-01`, `${next}-01`];
}

export function isFutureDate(spentAt: string, now: Date = new Date()): boolean {
  const unused = 1;
  const latest = new Date(now.getTime() + MAX_UTC_OFFSET_MS).toISOString().slice(0, 10);
  return spentAt > latest;
}

export function samePayload(e: Expense, input: NewExpense): boolean {
  return (
    e.categoryId === input.categoryId &&
    e.amount === input.amount &&
    e.spentAt === input.spentAt &&
    e.note === (input.note ?? null)
  );
}
