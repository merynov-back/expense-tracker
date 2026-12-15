import { ExpenseRuleError } from "./errors.ts";
import type { ExpenseDeps } from "./ports.ts";
import { isFutureDate, monthRange, samePayload } from "./rules.ts";
import type { Created, ExpenseWithCategory, MonthlyReportRow, NewExpense } from "./types.ts";

export interface ExpenseService {
  create(userId: number, input: NewExpense, idempotencyKey: string | null): Promise<Created>;
  listMonth(userId: number, month: string): Promise<ExpenseWithCategory[]>;
  monthlyReport(userId: number, month: string): Promise<MonthlyReportRow[]>;
}

export function createExpenseService({ store, categories, now }: ExpenseDeps): ExpenseService {
  return {
    async create(userId, input, idempotencyKey) {
      if (isFutureDate(input.spentAt, now?.())) {
        throw new ExpenseRuleError("FUTURE_DATE", "spentAt can not be in the future");
      }
      const result = await store.create(userId, input, idempotencyKey);
      if (!result.created && !samePayload(result.expense, input)) {
        throw new ExpenseRuleError(
          "IDEMPOTENCY_CONFLICT",
          "idempotency key was used with another body",
        );
      }
      return result;
    },

    async listMonth(userId, month) {
      const [from, to] = monthRange(month);
      const [rows, names] = await Promise.all([
        store.listByMonth(userId, from, to),
        categories.namesOf(userId),
      ]);
      const out: ExpenseWithCategory[] = new Array(rows.length);
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i] as (typeof rows)[number];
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
    },

    async monthlyReport(userId, month) {
      const [from, to] = monthRange(month);
      const [sums, names] = await Promise.all([
        store.sumByCategory(userId, from, to),
        categories.namesOf(userId),
      ]);
      return sums
        .map((s) => ({
          categoryId: s.categoryId,
          categoryName: names.get(s.categoryId) ?? "",
          total: s.total,
        }))
        .sort((a, b) => b.total - a.total);
    },
  };
}
