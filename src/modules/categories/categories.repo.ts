import { query } from "../../db/client.ts";
import { mapConstraint } from "../../db/errors.ts";
import { ConflictError, UnauthorizedError } from "../../shared/errors.ts";
import type { Category } from "./categories.types.ts";

export async function listByUser(userId: number): Promise<Category[]> {
  return query(
    "categories.listByUser",
    (sql) => sql<Category[]>`
      select id, user_id, name from categories where user_id = ${userId} order by name`,
  );
}

export async function findOne(userId: number, id: number): Promise<Category | null> {
  const [category] = await query(
    "categories.findOne",
    (sql) => sql<Category[]>`
      select id, user_id, name from categories where id = ${id} and user_id = ${userId}`,
  );
  return category ?? null;
}

export async function insert(userId: number, name: string): Promise<Category> {
  const [category] = await query(
    "categories.insert",
    (sql) => sql<Category[]>`
      insert into categories (user_id, name) values (${userId}, ${name})
      returning id, user_id, name`,
  ).catch(
    mapConstraint({
      categories_user_name_key: () => new ConflictError("category with this name already exists"),
      categories_user_id_fkey: () => new UnauthorizedError("unknown user"),
    }),
  );
  if (!category) {
    throw new Error("insert returned no row");
  }
  return category;
}

// false - нема такої категорії у користувача
export async function remove(userId: number, id: number): Promise<boolean> {
  const result = await query(
    "categories.delete",
    (sql) => sql`delete from categories where id = ${id} and user_id = ${userId}`,
  ).catch(
    mapConstraint({
      // FK з expenses ON DELETE RESTRICT
      expenses_category_fkey: () => new ConflictError("category has expenses"),
    }),
  );
  return result.count > 0;
}
