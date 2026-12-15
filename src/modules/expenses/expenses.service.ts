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
  const [rows, names] = await Promise.all([
    listByMonth(currentUserId(), from, to),
    getCategoryNames(),
  ]);
  const out: ExpenseWithCategory[] = new Array(rows.length);
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] as Expense;
    out[i] = {
      id: r.id,
      userId: r.userId,
      categoryId: r.categoryId,
      amount: r.amount,
      spentAt: r.spentAt,
      note: r.note,
      categoryName: names.get(r.categoryId) ?? "",
    };
  }
  return out;
}

export async function monthlyReport(month: string): Promise<MonthlyReportRow[]> {
  const [from, to] = monthRange(month);
  const [sums, names] = await Promise.all([
    sumByCategory(currentUserId(), from, to),
    getCategoryNames(),
  ]);
  return sums
    .map((s) => ({ ...s, categoryName: names.get(s.categoryId) ?? "" }))
    .sort((a, b) => b.total - a.total);
}
