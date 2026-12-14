import { describe, expect, it } from "vitest";
import {
  insert,
  listByUser,
  namesByIds,
  remove,
} from "../../src/modules/categories/categories.repo.ts";
import { create } from "../../src/modules/expenses/expenses.repo.ts";
import { ConflictError, UnauthorizedError } from "../../src/shared/errors.ts";
import { newUser, useDatabase } from "../setup/helpers.ts";

useDatabase();

describe("categories.repo", () => {
  it("список тільки свій і за назвою", async () => {
    const me = await newUser();
    const other = await newUser();
    await insert(me, "Транспорт");
    await insert(me, "Їжа");
    await insert(other, "Кава");

    const names = (await listByUser(me)).map((c) => c.name);
    expect(names).toEqual(["Їжа", "Транспорт"]);
  });

  it("дубль назви у того ж користувача -> 409", async () => {
    const me = await newUser();
    await insert(me, "Їжа");
    await expect(insert(me, "Їжа")).rejects.toBeInstanceOf(ConflictError);
  });

  it("однакова назва в різних користувачів - можна", async () => {
    const a = await newUser();
    const b = await newUser();
    await insert(a, "Їжа");
    await expect(insert(b, "Їжа")).resolves.toMatchObject({ userId: b, name: "Їжа" });
  });

  it("неіснуючий користувач -> 401", async () => {
    await expect(insert(999_999, "Їжа")).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("видалити свою порожню категорію", async () => {
    const me = await newUser();
    const c = await insert(me, "Тимчасова");
    expect(await remove(me, c.id)).toBe(true);
    expect(await listByUser(me)).toEqual([]);
  });

  it("чужу категорію не видалити, вона лишається", async () => {
    const me = await newUser();
    const other = await newUser();
    const c = await insert(other, "Чужа");
    expect(await remove(me, c.id)).toBe(false);
    expect(await listByUser(other)).toHaveLength(1);
  });

  it("категорію з витратами не видалити -> 409", async () => {
    const me = await newUser();
    const c = await insert(me, "З витратами");
    await create(me, { categoryId: c.id, amount: 100, spentAt: "2026-12-01" }, null);
    await expect(remove(me, c.id)).rejects.toBeInstanceOf(ConflictError);
  });

  it("namesByIds: тільки свої, порожній список без запиту", async () => {
    const me = await newUser();
    const other = await newUser();
    const mine = await insert(me, "Моя");
    const foreign = await insert(other, "Чужа");

    const names = await namesByIds(me, [mine.id, foreign.id]);
    expect([...names]).toEqual([[mine.id, "Моя"]]);
    expect((await namesByIds(me, [])).size).toBe(0);
  });
});
