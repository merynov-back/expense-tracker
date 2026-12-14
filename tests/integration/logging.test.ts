import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { buildApp } from "../../src/app.ts";
import { loadConfig } from "../../src/shared/config.ts";
import { logger } from "../../src/shared/logger.ts";
import { newUser, useDatabase } from "../setup/helpers.ts";

useDatabase();

const app = buildApp(loadConfig({ GIT_SHA: "test" }));
beforeAll(() => app.ready());
afterAll(() => app.close());
afterEach(() => vi.restoreAllMocks());

function capture() {
  const lines: { level: string; fields: Record<string, unknown>; msg: string }[] = [];
  for (const level of ["info", "warn", "error"] as const) {
    vi.spyOn(logger, level).mockImplementation(((fields: Record<string, unknown>, msg: string) => {
      lines.push({ level, fields, msg });
    }) as never);
  }
  return lines;
}

describe("логи запиту", () => {
  it("start -> кожен SQL з кількістю рядків -> done зі статусом", async () => {
    const user = await newUser();
    const lines = capture();
    await app.inject({ method: "GET", url: "/categories", headers: { "x-user-id": String(user) } });

    expect(lines.map((l) => l.msg)).toEqual(["request start", "db query", "request done"]);
    expect(lines[0]?.fields).toMatchObject({ method: "GET", url: "/categories" });
    expect(lines[1]?.fields).toMatchObject({ db: "categories.listByUser", rows: 0 });
    expect(lines[1]?.fields.ms).toBeGreaterThanOrEqual(0);
    expect(lines[1]?.fields.ms).toBeLessThan(5000);
    expect(lines[2]?.fields).toMatchObject({ url: "/categories", status: 200 });
  });

  it("для delete рядки беруться з count", async () => {
    const user = await newUser();
    const created = await app.inject({
      method: "POST",
      url: "/categories",
      headers: { "x-user-id": String(user) },
      payload: { name: "del" },
    });
    const lines = capture();
    await app.inject({
      method: "DELETE",
      url: `/categories/${created.json().id}`,
      headers: { "x-user-id": String(user) },
    });
    expect(lines.find((l) => l.msg === "db query")?.fields).toMatchObject({
      db: "categories.delete",
      rows: 1,
    });
  });

  it("помилка SQL логується з кодом, транзакція - begin/rollback", async () => {
    const user = await newUser();
    const lines = capture();
    await app.inject({
      method: "POST",
      url: "/expenses",
      headers: { "x-user-id": String(user) },
      payload: { categoryId: 999999, amount: 1, spentAt: "2026-11-01" },
    });
    const msgs = lines.map((l) => l.msg);
    expect(msgs).toEqual([
      "request start",
      "tx begin",
      "db error",
      "tx rollback",
      "category not found",
      "request done",
    ]);
    expect(lines.find((l) => l.msg === "db error")?.fields).toMatchObject({
      db: "expenses.insert",
      code: "23503",
    });
    expect(lines.find((l) => l.msg === "tx rollback")?.fields).toMatchObject({
      tx: "expenses.create",
      attempt: 1,
      code: "NOT_FOUND",
    });
  });

  it("успішна транзакція: begin -> insert -> commit", async () => {
    const user = await newUser();
    const cat = await app.inject({
      method: "POST",
      url: "/categories",
      headers: { "x-user-id": String(user) },
      payload: { name: "tx" },
    });
    const lines = capture();
    await app.inject({
      method: "POST",
      url: "/expenses",
      headers: { "x-user-id": String(user) },
      payload: { categoryId: cat.json().id, amount: 1, spentAt: "2026-11-01" },
    });
    expect(lines.map((l) => l.fields.db ?? l.fields.tx ?? l.msg)).toEqual([
      "request start",
      "expenses.create",
      "expenses.insert",
      "expenses.create",
      "request done",
    ]);
    expect(lines.map((l) => l.msg)).toContain("tx commit");
  });
});
