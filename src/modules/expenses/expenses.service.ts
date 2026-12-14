import { NotImplementedError } from "../../shared/errors.ts";
import { assertCategoryOwned, listCategories } from "../categories/index.ts";
import type { Expense, MonthlyReportRow, NewExpense } from "./expenses.types.ts";

export async function createExpense(userId: number, input: NewExpense): Promise<Expense> {
  await assertCategoryOwned(userId, input.categoryId);
  throw new NotImplementedError();
}

export async function listExpenses(_userId: number, _month: string): Promise<Expense[]> {
  throw new NotImplementedError();
}

export async function monthlyReport(userId: number, _month: string): Promise<MonthlyReportRow[]> {
  // назви категорій беремо з модуля categories, суми рахуємо тут
  await listCategories(userId);
  throw new NotImplementedError();
}

export async function hasExpensesInCategory(_categoryId: number): Promise<boolean> {
  throw new NotImplementedError();
}
