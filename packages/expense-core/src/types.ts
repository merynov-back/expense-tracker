export type Expense = {
  id: number;
  userId: number;
  categoryId: number;
  amount: number;
  spentAt: string;
  note: string | null;
};

export type NewExpense = {
  categoryId: number;
  amount: number;
  spentAt: string;
  note?: string;
};

export type ExpenseWithCategory = Expense & { categoryName: string };

export type CategoryTotal = { categoryId: number; total: number };

export type MonthlyReportRow = CategoryTotal & { categoryName: string };

export type Created = { expense: Expense; created: boolean };
