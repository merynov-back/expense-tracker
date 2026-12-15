import { createExpenseService, ExpenseRuleError } from "@expense-tracker/expense-core";
import { currentUserId } from "../../shared/context.ts";
import { ConflictError, UnprocessableError } from "../../shared/errors.ts";
import { categoryNamesOf } from "../categories/index.ts";
import { create, listByMonth, sumByCategory } from "./expenses.repo.ts";
import type {
  Created,
  ExpenseWithCategory,
  MonthlyReportRow,
  NewExpense,
} from "./expenses.types.ts";

const core = createExpenseService({
  store: { listByMonth, sumByCategory, create },
  categories: { namesOf: categoryNamesOf },
});

function toHttpError(err: unknown): never {
  if (err instanceof ExpenseRuleError) {
    throw err.reason === "FUTURE_DATE"
      ? new UnprocessableError(err.message)
      : new ConflictError(err.message);
  }
  throw err;
}

export async function createExpense(
  input: NewExpense,
  idempotencyKey: string | null,
): Promise<Created> {
  return core.create(currentUserId(), input, idempotencyKey).catch(toHttpError);
}

export async function listExpenses(month: string): Promise<ExpenseWithCategory[]> {
  return core.listMonth(currentUserId(), month);
}

export async function monthlyReport(month: string): Promise<MonthlyReportRow[]> {
  return core.monthlyReport(currentUserId(), month);
}
