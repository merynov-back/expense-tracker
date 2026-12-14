import { afterAll, beforeAll, inject } from "vitest";
import { closeDb, initDb } from "../../src/db/client.ts";
import { insertUser } from "../../src/modules/users/users.repo.ts";
import { runWithContext } from "../../src/shared/context.ts";

export function useDatabase() {
  beforeAll(async () => {
    await initDb(inject("databaseUrl"));
  });
  afterAll(async () => {
    await closeDb();
  });
}

export async function newUser(name = "test"): Promise<number> {
  const user = await insertUser(`${name}-${Math.random().toString(36).slice(2, 8)}`);
  return user.id;
}

export function asUser<T>(userId: number, fn: () => Promise<T>): Promise<T> {
  return runWithContext({ bpId: `test-${userId}`, userId }, fn);
}
