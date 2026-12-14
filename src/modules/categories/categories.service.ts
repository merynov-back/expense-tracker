import { currentUserId } from "../../shared/context.ts";
import { NotFoundError } from "../../shared/errors.ts";
import { insert, listByUser, namesByIds, remove } from "./categories.repo.ts";
import type { Category } from "./categories.types.ts";

export async function listCategories(): Promise<Category[]> {
  return listByUser(currentUserId());
}

export async function createCategory(name: string): Promise<Category> {
  return insert(currentUserId(), name.trim());
}

export async function deleteCategory(id: number): Promise<void> {
  const deleted = await remove(currentUserId(), id);
  if (!deleted) {
    throw new NotFoundError("category");
  }
}

export async function getCategoryNames(ids: number[]): Promise<Map<number, string>> {
  return namesByIds(currentUserId(), [...new Set(ids)]);
}
