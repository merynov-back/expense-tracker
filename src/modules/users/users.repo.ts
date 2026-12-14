import { nextId, tables } from "../../db/static-data.ts";
import type { User } from "./users.types.ts";

export async function insertUser(name: string): Promise<User> {
  const user = { id: nextId(tables.users), name };
  tables.users.push(user);
  return user;
}

export async function findUserById(id: number): Promise<User | null> {
  return tables.users.find((u) => u.id === id) ?? null;
}
