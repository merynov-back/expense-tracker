import { nextId, tables } from "../../db/static-data.ts";
import { ConflictError } from "../../shared/errors.ts";
import type { Category } from "./categories.types.ts";

export async function listByUser(userId: number): Promise<Category[]> {
  return tables.categories
    .filter((c) => c.userId === userId)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function findOne(userId: number, id: number): Promise<Category | null> {
  return tables.categories.find((c) => c.id === id && c.userId === userId) ?? null;
}

export async function insert(userId: number, name: string): Promise<Category> {
  if (tables.categories.some((c) => c.userId === userId && c.name === name)) {
    throw new ConflictError("category with this name already exists");
  }
  const category = { id: nextId(tables.categories), userId, name };
  tables.categories.push(category);
  return category;
}

// false - нема такої категорії у користувача
export async function remove(userId: number, id: number): Promise<boolean> {
  const idx = tables.categories.findIndex((c) => c.id === id && c.userId === userId);
  if (idx === -1) {
    return false;
  }
  // так само поводитиметься FK ON DELETE RESTRICT
  if (tables.expenses.some((e) => e.categoryId === id)) {
    throw new ConflictError("category has expenses");
  }
  tables.categories.splice(idx, 1);
  return true;
}
