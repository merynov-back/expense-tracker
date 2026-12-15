import { describe, expect, it } from "vitest";
import {
  type CategoryNames,
  createExpenseService,
  type Expense,
  ExpenseRuleError,
  type ExpenseStore,
} from "../src/index.ts";

const row = (id: number, categoryId: number, amount = 100): Expense => ({
  id,
  userId: 7,
  categoryId,
  amount,
  spentAt: "2026-11-02",
  note: null,
});

function fakes(stored: Expense[] = []) {
  const calls: string[] = [];
  const store: ExpenseStore = {
    async listByMonth(userId, from, to) {
      calls.push(`list ${userId} ${from} ${to}`);
      return stored;
    },
    async sumByCategory(userId, from, to) {
      calls.push(`sum ${userId} ${from} ${to}`);
      return [
        { categoryId: 1, total: 300 },
        { categoryId: 2, total: 900 },
        { categoryId: 3, total: 50 },
      ];
    },
    async create(userId, input, key) {
      calls.push(`create ${userId} ${key}`);
      const found = stored.find((e) => e.id === 1);
      if (key && found) return { expense: found, created: false };
      return {
        expense: { ...row(99, input.categoryId, input.amount), spentAt: input.spentAt },
        created: true,
      };
    },
  };
  const categories: CategoryNames = {
    async namesOf(userId) {
      calls.push(`names ${userId}`);
      return new Map([
        [1, "Їжа"],
        [2, "Таксі"],
      ]);
    },
  };
  return { store, categories, calls };
}

const now = () => new Date("2026-11-20T12:00:00Z");

describe("createExpenseService", () => {
  it("listMonth: межі місяця, імена категорій, невідома категорія -> порожнє ім'я", async () => {
    const { store, categories, calls } = fakes([row(1, 1), row(2, 3)]);
    const service = createExpenseService({ store, categories, now });

    const list = await service.listMonth(7, "2026-11");

    expect(calls.sort()).toEqual(["list 7 2026-11-01 2026-12-01", "names 7"]);
    expect(list).toEqual([
      { ...row(1, 1), categoryName: "Їжа" },
      { ...row(2, 3), categoryName: "" },
    ]);
  });

  it("listMonth: порожній місяць", async () => {
    const { store, categories } = fakes([]);
    expect(await createExpenseService({ store, categories }).listMonth(7, "2026-12")).toEqual([]);
  });

  it("monthlyReport: сортує за сумою, невідома категорія -> порожнє ім'я", async () => {
    const { store, categories } = fakes();
    const report = await createExpenseService({ store, categories }).monthlyReport(7, "2026-11");
    expect(report).toEqual([
      { categoryId: 2, categoryName: "Таксі", total: 900 },
      { categoryId: 1, categoryName: "Їжа", total: 300 },
      { categoryId: 3, categoryName: "", total: 50 },
    ]);
  });

  it("create: дата з майбутнього -> FUTURE_DATE, у сховище не йде", async () => {
    const { store, categories, calls } = fakes();
    const service = createExpenseService({ store, categories, now });

    const err = await service
      .create(7, { categoryId: 1, amount: 5, spentAt: "2026-11-22" }, null)
      .catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ExpenseRuleError);
    expect((err as ExpenseRuleError).reason).toBe("FUTURE_DATE");
    expect((err as Error).message).toBe("spentAt can not be in the future");
    expect(calls).toEqual([]);
  });

  it("create: годинник з deps, а не системний", async () => {
    const { store, categories } = fakes();
    const late = () => new Date("2027-01-10T00:00:00Z");
    const result = await createExpenseService({ store, categories, now: late }).create(
      7,
      { categoryId: 1, amount: 5, spentAt: "2027-01-05" },
      null,
    );
    expect(result.created).toBe(true);
  });

  it("create: той самий ключ і те саме тіло -> повертає збережене", async () => {
    const { store, categories } = fakes([row(1, 1)]);
    const result = await createExpenseService({ store, categories, now }).create(
      7,
      { categoryId: 1, amount: 100, spentAt: "2026-11-02" },
      "k1",
    );
    expect(result).toEqual({ expense: row(1, 1), created: false });
  });

  it("create: той самий ключ, інше тіло -> IDEMPOTENCY_CONFLICT", async () => {
    const { store, categories } = fakes([row(1, 1)]);
    const err = await createExpenseService({ store, categories, now })
      .create(7, { categoryId: 1, amount: 101, spentAt: "2026-11-02" }, "k1")
      .catch((e: unknown) => e);
    expect((err as ExpenseRuleError).reason).toBe("IDEMPOTENCY_CONFLICT");
    expect((err as Error).message).toBe("idempotency key was used with another body");
    expect((err as Error).name).toBe("ExpenseRuleError");
  });
});
