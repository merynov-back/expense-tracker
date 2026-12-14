import { query } from "../../db/client.ts";
import type { User } from "./users.types.ts";

export async function insertUser(name: string): Promise<User> {
  const [user] = await query(
    "users.insert",
    (sql) => sql<User[]>`insert into users (name) values (${name}) returning id, name`,
  );
  if (!user) {
    throw new Error("insert returned no row");
  }
  return user;
}

export async function findUserById(id: number): Promise<User | null> {
  const [user] = await query(
    "users.findById",
    (sql) => sql<User[]>`select id, name from users where id = ${id}`,
  );
  return user ?? null;
}
