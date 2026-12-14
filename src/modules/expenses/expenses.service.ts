import { currentUserId } from "../../shared/context.ts";
import { ConflictError, UnprocessableError } from "../../shared/errors.ts";
import { getCategory } from "../categories/index.ts";
import { create, listByMonth, sumByCategory } from "./expenses.repo.ts";
import type {
  Expense,
  ExpenseWithCategory,
  MonthlyReportRow,
  NewExpense,
} from "./expenses.types.ts";

// "2026-12" -> ["2026-12-01", "2027-01-01"), кінець не включно
export function monthRange(month: string): [string, string] {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return [`${month}-01`, `${next}-01`];
}

function samePayload(e: Expense, input: NewExpense): boolean {
  return (
    e.categoryId === input.categoryId &&
    e.amount === input.amount &&
    e.spentAt === input.spentAt &&
    e.note === (input.note ?? null)
  );
}

export async function createExpense(
  input: NewExpense,
  idempotencyKey: string | null,
): Promise<{ expense: Expense; created: boolean }> {
  // сервер рахує дату в UTC, а у клієнта вже може бути завтра (Київ UTC+2, максимум UTC+14)
  const latest = new Date(Date.now() + 14 * 3600_000).toISOString().slice(0, 10);
  if (input.spentAt > latest) {
    throw new UnprocessableError("spentAt can not be in the future");
  }
  const result = await create(currentUserId(), input, idempotencyKey);
  if (!result.created && !samePayload(result.expense, input)) {
    throw new ConflictError("idempotency key was used with another body");
  }
  return result;
}

export async function listExpenses(month: string): Promise<ExpenseWithCategory[]> {
  const [from, to] = monthRange(month);
  const rows = await listByMonth(currentUserId(), from, to);
  const result: ExpenseWithCategory[] = [];
  for (const row of rows) {
    const category = await getCategory(row.categoryId);
    result.push({ ...row, categoryName: category.name });
  }
  return result;
}

export async function monthlyReport(month: string): Promise<MonthlyReportRow[]> {
  const [from, to] = monthRange(month);
  const sums = await sumByCategory(currentUserId(), from, to);
  const rows: MonthlyReportRow[] = [];
  for (const s of sums) {
    const category = await getCategory(s.categoryId);
    rows.push({ categoryId: s.categoryId, categoryName: category.name, total: s.total });
  }
  return rows.sort((a, b) => b.total - a.total);
}
