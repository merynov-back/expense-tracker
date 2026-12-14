import { describe, expect, it } from "vitest";
import { closeDb, query, transaction } from "../../src/db/client.ts";

describe("db client без initDb", () => {
  it("query падає зрозумілою помилкою", async () => {
    await expect(query("x", async () => 1)).rejects.toThrow("db is not initialized");
  });

  it("transaction падає зрозумілою помилкою", async () => {
    await expect(transaction("x", async () => 1)).rejects.toThrow("db is not initialized");
  });

  it("closeDb без пулу нічого не ламає", async () => {
    await expect(closeDb()).resolves.toBeUndefined();
  });
});
