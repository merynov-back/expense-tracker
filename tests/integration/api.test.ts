import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../src/app.ts";
import { loadConfig } from "../../src/shared/config.ts";
import { useDatabase } from "../setup/helpers.ts";

useDatabase();

const app = buildApp(loadConfig({ GIT_SHA: "test" }));
beforeAll(() => app.ready());
afterAll(() => app.close());

async function call(
  method: "GET" | "POST" | "DELETE",
  url: string,
  opts: { user?: number; body?: unknown; headers?: Record<string, string> } = {},
) {
  const headers: Record<string, string> = { ...opts.headers };
  if (opts.user) {
    headers["x-user-id"] = String(opts.user);
  }
  const res = await app.inject({
    method,
    url,
    headers,
    ...(opts.body ? { payload: opts.body as object } : {}),
  });
  return { status: res.statusCode, body: res.body ? res.json() : null, headers: res.headers };
}

async function signUp(name = "api") {
  const { body } = await call("POST", "/users", { body: { name } });
  return body.id as number;
}

describe("API на справжній БД", () => {
  it("/ready - 200, коли БД жива", async () => {
    expect((await call("GET", "/ready")).status).toBe(200);
  });

  it("профіль: свій 200, чужий 403, без заголовка 401", async () => {
    const me = await signUp();
    const other = await signUp();
    expect((await call("GET", `/users/${me}`, { user: me })).status).toBe(200);
    expect((await call("GET", `/users/${other}`, { user: me })).status).toBe(403);
    expect((await call("GET", `/users/${me}`)).status).toBe(401);
  });

  it("неіснуючий користувач у X-User-Id: профіль 404, категорія 401", async () => {
    expect((await call("GET", "/users/987654", { user: 987654 })).status).toBe(404);
    expect((await call("POST", "/categories", { user: 987654, body: { name: "x" } })).status).toBe(
      401,
    );
  });

  it("повний цикл категорій: створити, дубль 409, видалити 204, ще раз 404", async () => {
    const me = await signUp();
    const created = await call("POST", "/categories", { user: me, body: { name: " Їжа " } });
    expect(created.status).toBe(201);
    expect(created.body.name).toBe("Їжа");
    expect((await call("POST", "/categories", { user: me, body: { name: "Їжа" } })).status).toBe(
      409,
    );
    expect((await call("DELETE", `/categories/${created.body.id}`, { user: me })).status).toBe(204);
    expect((await call("DELETE", `/categories/${created.body.id}`, { user: me })).status).toBe(404);
  });

  it("витрати: валідація, майбутнє, ідемпотентність, звіт", async () => {
    const me = await signUp();
    const food = (await call("POST", "/categories", { user: me, body: { name: "Їжа" } })).body;
    const taxi = (await call("POST", "/categories", { user: me, body: { name: "Таксі" } })).body;
    const post = (body: object, key?: string) =>
      call("POST", "/expenses", {
        user: me,
        body,
        ...(key ? { headers: { "idempotency-key": key } } : {}),
      });

    expect((await post({ categoryId: food.id, amount: 0, spentAt: "2026-12-01" })).status).toBe(
      400,
    );
    expect((await post({ categoryId: food.id, amount: 5, spentAt: "2026-02-30" })).status).toBe(
      400,
    );
    expect((await post({ categoryId: food.id, amount: 5, spentAt: "2999-01-01" })).status).toBe(
      422,
    );
    expect((await post({ categoryId: 999999, amount: 5, spentAt: "2026-12-01" })).status).toBe(404);

    const first = await post({ categoryId: food.id, amount: 300, spentAt: "2026-11-01" }, "k1");
    const again = await post({ categoryId: food.id, amount: 300, spentAt: "2026-11-01" }, "k1");
    const changed = await post({ categoryId: food.id, amount: 999, spentAt: "2026-11-01" }, "k1");
    expect([first.status, again.status, changed.status]).toEqual([201, 200, 409]);
    expect(again.body.id).toBe(first.body.id);

    await post({ categoryId: taxi.id, amount: 1000, spentAt: "2026-11-05" });
    await post({ categoryId: food.id, amount: 200, spentAt: "2026-11-30" });
    await post({ categoryId: food.id, amount: 7, spentAt: "2026-12-01" });

    const list = await call("GET", "/expenses?month=2026-11", { user: me });
    expect(list.body.map((e: { categoryName: string }) => e.categoryName)).toEqual([
      "Їжа",
      "Таксі",
      "Їжа",
    ]);

    const report = await call("GET", "/reports/monthly?month=2026-11", { user: me });
    expect(report.body).toEqual([
      { categoryId: taxi.id, categoryName: "Таксі", total: 1000 },
      { categoryId: food.id, categoryName: "Їжа", total: 500 },
    ]);

    expect((await call("DELETE", `/categories/${food.id}`, { user: me })).status).toBe(409);
  });

  it("місяць у неправильному форматі -> 400", async () => {
    const me = await signUp();
    expect((await call("GET", "/expenses?month=2026-13", { user: me })).status).toBe(400);
    expect((await call("GET", "/reports/monthly", { user: me })).status).toBe(400);
  });

  it("порожній і кривий JSON -> 400, не 500", async () => {
    const empty = await app.inject({
      method: "POST",
      url: "/users",
      headers: { "content-type": "application/json" },
    });
    const broken = await app.inject({
      method: "POST",
      url: "/users",
      headers: { "content-type": "application/json" },
      payload: "{bad",
    });
    expect([empty.statusCode, broken.statusCode]).toEqual([400, 400]);
  });

  it.each(["0", "-1", "1.5", "abc", ""])("X-User-Id = %j -> 401", async (value) => {
    const res = await call("GET", "/categories", { headers: { "x-user-id": value } });
    expect(res.status).toBe(401);
  });

  it("x-request-id повертається у відповіді", async () => {
    const res = await call("GET", "/health", { headers: { "x-request-id": "trace-me-123" } });
    expect(res.headers["x-request-id"]).toBe("trace-me-123");
  });
});
