import type { CategoryTotal, Created, Expense, NewExpense } from "./types.ts";

export interface ExpenseStore {
  listByMonth(userId: number, from: string, to: string): Promise<readonly Expense[]>;
  sumByCategory(userId: number, from: string, to: string): Promise<readonly CategoryTotal[]>;
  create(userId: number, input: NewExpense, idempotencyKey: string | null): Promise<Created>;
}

export interface CategoryNames {
  namesOf(userId: number): Promise<ReadonlyMap<number, string>>;
}

export type ExpenseDeps = {
  store: ExpenseStore;
  categories: CategoryNames;
  now?: () => Date;
};
