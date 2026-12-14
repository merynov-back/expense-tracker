import { describe, expect, it } from "vitest";
import { query, transaction } from "../../src/db/client.ts";
import { PG } from "../../src/db/errors.ts";
import { ServiceUnavailableError } from "../../src/shared/errors.ts";
import { newUser, useDatabase } from "../setup/helpers.ts";

useDatabase();

function pgError(code: string) {
  return Object.assign(new Error(`pg ${code}`), { code });
}

async function countUsersNamed(name: string): Promise<number> {
  const [row] = await query(
    "count",
    (sql) => sql<{ n: number }[]>`select count(*)::int as n from users where name = ${name}`,
  );
  return row?.n ?? 0;
}

describe("transaction", () => {
  it("40001 на першій спробі -> повтор, запис рівно один", async () => {
    const name = `retry-${Date.now()}`;
    let attempts = 0;
    const result = await transaction("t.retry", async () => {
      attempts++;
      await query("ins", (sql) => sql`insert into users (name) values (${name})`);
      if (attempts === 1) {
        throw pgError(PG.SERIALIZATION);
      }
      return "ok";
    });
    expect(result).toBe("ok");
    expect(attempts).toBe(2);
    expect(await countUsersNamed(name)).toBe(1);
  });

  it("deadlock тричі поспіль -> 503 після 3 спроб, нічого не записано", async () => {
    const name = `deadlock-${Date.now()}`;
    let attempts = 0;
    await expect(
      transaction("t.deadlock", async () => {
        attempts++;
        await query("ins", (sql) => sql`insert into users (name) values (${name})`);
        throw pgError(PG.DEADLOCK);
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
    expect(attempts).toBe(3);
    expect(await countUsersNamed(name)).toBe(0);
  });

  it("звичайна помилка не повторюється і відкочує транзакцію", async () => {
    const name = `plain-${Date.now()}`;
    let attempts = 0;
    const boom = new Error("boom");
    await expect(
      transaction("t.plain", async () => {
        attempts++;
        await query("ins", (sql) => sql`insert into users (name) values (${name})`);
        throw boom;
      }),
    ).rejects.toBe(boom);
    expect(attempts).toBe(1);
    expect(await countUsersNamed(name)).toBe(0);
  });

  it("запити всередині транзакції бачать свої ж незакомічені зміни", async () => {
    const userId = await newUser();
    const seen = await transaction("t.visibility", async () => {
      await query("upd", (sql) => sql`update users set name = 'renamed' where id = ${userId}`);
      const [row] = await query(
        "sel",
        (sql) => sql<{ name: string }[]>`select name from users where id = ${userId}`,
      );
      return row?.name;
    });
    expect(seen).toBe("renamed");
  });
});

describe("query", () => {
  it("помилка з'єднання -> 503", async () => {
    await expect(
      query("dead", () => Promise.reject(pgError("ECONNREFUSED"))),
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
  });

  it("помилка SQL кидається як є", async () => {
    await expect(query("bad", (sql) => sql`select * from no_such_table`)).rejects.toMatchObject({
      code: "42P01",
    });
  });
});
