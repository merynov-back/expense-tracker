import { currentUserId } from "../../shared/context.ts";
import { ConflictError, UnprocessableError } from "../../shared/errors.ts";
import { getCategoryNames } from "../categories/index.ts";
import { isFutureDate, monthRange, samePayload } from "./expense-rules.ts";
import { create, listByMonth, sumByCategory } from "./expenses.repo.ts";
import type {
  Expense,
  ExpenseWithCategory,
  MonthlyReportRow,
  NewExpense,
} from "./expenses.types.ts";

export async function createExpense(
  input: NewExpense,
  idempotencyKey: string | null,
): Promise<{ expense: Expense; created: boolean }> {
  if (isFutureDate(input.spentAt)) {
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
  const names = await getCategoryNames(rows.map((r) => r.categoryId));
  return rows.map((r) => ({ ...r, categoryName: names.get(r.categoryId) ?? "" }));
}

export async function monthlyReport(month: string): Promise<MonthlyReportRow[]> {
  const [from, to] = monthRange(month);
  const sums = await sumByCategory(currentUserId(), from, to);
  const names = await getCategoryNames(sums.map((s) => s.categoryId));
  return sums
    .map((s) => ({ ...s, categoryName: names.get(s.categoryId) ?? "" }))
    .sort((a, b) => b.total - a.total);
}
