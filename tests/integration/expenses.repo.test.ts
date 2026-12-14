import { describe, expect, it } from "vitest";
import { insert } from "../../src/modules/categories/categories.repo.ts";
import { create, listByMonth, sumByCategory } from "../../src/modules/expenses/expenses.repo.ts";
import { NotFoundError } from "../../src/shared/errors.ts";
import { newUser, useDatabase } from "../setup/helpers.ts";

useDatabase();

async function userWithCategory(name = "Їжа") {
  const userId = await newUser();
  const category = await insert(userId, name);
  return { userId, categoryId: category.id };
}

describe("expenses.repo", () => {
  it("створює витрату і віддає дату рядком", async () => {
    const { userId, categoryId } = await userWithCategory();
    const { expense, created } = await create(
      userId,
      { categoryId, amount: 1250, spentAt: "2026-12-03", note: "кава" },
      null,
    );
    expect(created).toBe(true);
    expect(expense).toMatchObject({
      userId,
      categoryId,
      amount: 1250,
      spentAt: "2026-12-03",
      note: "кава",
    });
  });

  it("той самий ключ -> той самий запис, created = false", async () => {
    const { userId, categoryId } = await userWithCategory();
    const input = { categoryId, amount: 300, spentAt: "2026-12-03" };
    const first = await create(userId, input, "key-1");
    const second = await create(userId, input, "key-1");
    expect(second.created).toBe(false);
    expect(second.expense.id).toBe(first.expense.id);
  });

  it("однаковий ключ у різних користувачів - різні записи", async () => {
    const a = await userWithCategory();
    const b = await userWithCategory();
    const ea = await create(
      a.userId,
      { categoryId: a.categoryId, amount: 1, spentAt: "2026-12-01" },
      "k",
    );
    const eb = await create(
      b.userId,
      { categoryId: b.categoryId, amount: 1, spentAt: "2026-12-01" },
      "k",
    );
    expect(eb.created).toBe(true);
    expect(eb.expense.id).not.toBe(ea.expense.id);
  });

  it("без ключа кожен запит - новий запис", async () => {
    const { userId, categoryId } = await userWithCategory();
    const input = { categoryId, amount: 300, spentAt: "2026-12-03" };
    const first = await create(userId, input, null);
    const second = await create(userId, input, null);
    expect(second.expense.id).not.toBe(first.expense.id);
  });

  it("10 паралельних запитів з одним ключем -> один рядок", async () => {
    const { userId, categoryId } = await userWithCategory();
    const input = { categoryId, amount: 777, spentAt: "2026-12-10" };
    const results = await Promise.all(
      Array.from({ length: 10 }, () => create(userId, input, "parallel")),
    );
    expect(new Set(results.map((r) => r.expense.id)).size).toBe(1);
    expect(results.filter((r) => r.created)).toHaveLength(1);
  });

  it("чужа категорія -> 404 і нічого не записано", async () => {
    const me = await newUser();
    const other = await userWithCategory();
    await expect(
      create(me, { categoryId: other.categoryId, amount: 1, spentAt: "2026-12-01" }, null),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(await listByMonth(me, "2026-12-01", "2027-01-01")).toEqual([]);
  });

  it("межі місяця: 31 грудня входить, 1 січня - ні", async () => {
    const { userId, categoryId } = await userWithCategory();
    for (const spentAt of ["2026-11-30", "2026-12-01", "2026-12-31", "2027-01-01"]) {
      await create(userId, { categoryId, amount: 1, spentAt }, null);
    }
    const dates = (await listByMonth(userId, "2026-12-01", "2027-01-01")).map((e) => e.spentAt);
    expect(dates).toEqual(["2026-12-01", "2026-12-31"]);
  });

  it("сума по категоріях - числа, не рядки, і тільки за місяць", async () => {
    const { userId, categoryId } = await userWithCategory();
    const second = await insert(userId, "Транспорт");
    await create(userId, { categoryId, amount: 2_000_000_000, spentAt: "2026-12-01" }, null);
    await create(userId, { categoryId, amount: 2_000_000_000, spentAt: "2026-12-02" }, null);
    await create(userId, { categoryId: second.id, amount: 50, spentAt: "2026-12-02" }, null);
    await create(userId, { categoryId: second.id, amount: 70, spentAt: "2027-01-01" }, null);

    const sums = await sumByCategory(userId, "2026-12-01", "2027-01-01");
    expect(sums.sort((a, b) => a.categoryId - b.categoryId)).toEqual([
      { categoryId, total: 4_000_000_000 },
      { categoryId: second.id, total: 50 },
    ]);
  });
});
