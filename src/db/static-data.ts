// статичні дані для прототипу, поки нема Postgres. Структура як у таблицях зі spec-task2.md
export type UserRow = { id: number; name: string };
export type CategoryRow = { id: number; userId: number; name: string };
export type ExpenseRow = {
  id: number;
  userId: number;
  categoryId: number;
  amount: number;
  spentAt: string;
  note: string | null;
  idempotencyKey: string | null;
};

export const tables = {
  users: [
    { id: 1, name: "Олена" },
    { id: 2, name: "Тарас" },
  ] as UserRow[],
  categories: [
    { id: 1, userId: 1, name: "Їжа" },
    { id: 2, userId: 1, name: "Транспорт" },
    { id: 3, userId: 1, name: "Кава" },
    { id: 4, userId: 2, name: "Їжа" },
  ] as CategoryRow[],
  expenses: [
    {
      id: 1,
      userId: 1,
      categoryId: 1,
      amount: 45000,
      spentAt: "2026-12-01",
      note: "АТБ",
      idempotencyKey: null,
    },
    {
      id: 2,
      userId: 1,
      categoryId: 2,
      amount: 1500,
      spentAt: "2026-12-02",
      note: null,
      idempotencyKey: null,
    },
    {
      id: 3,
      userId: 1,
      categoryId: 3,
      amount: 7000,
      spentAt: "2026-12-02",
      note: null,
      idempotencyKey: null,
    },
    {
      id: 4,
      userId: 1,
      categoryId: 1,
      amount: 32050,
      spentAt: "2026-12-05",
      note: "Сільпо",
      idempotencyKey: null,
    },
    {
      id: 5,
      userId: 2,
      categoryId: 4,
      amount: 12000,
      spentAt: "2026-12-03",
      note: null,
      idempotencyKey: null,
    },
  ] as ExpenseRow[],
};

export function nextId(rows: { id: number }[]): number {
  return rows.reduce((max, r) => Math.max(max, r.id), 0) + 1;
}
