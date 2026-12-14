import { currentUserId } from "../../shared/context.ts";
import { NotFoundError } from "../../shared/errors.ts";
import { findOne, insert, listByUser, remove } from "./categories.repo.ts";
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

export async function getCategory(id: number): Promise<Category> {
  const category = await findOne(currentUserId(), id);
  if (!category) {
    throw new NotFoundError("category");
  }
  return category;
}
