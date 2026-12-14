export type Expense = {
  id: number;
  userId: number;
  categoryId: number;
  // копійки, не гривні
  amount: number;
  spentAt: string;
  note: string | null;
};

export type ExpenseWithCategory = Expense & { categoryName: string };

export type NewExpense = {
  categoryId: number;
  amount: number;
  spentAt: string;
  note?: string;
};

export type MonthlyReportRow = {
  categoryId: number;
  categoryName: string;
  total: number;
};
