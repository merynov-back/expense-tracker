import { ConflictError, NotImplementedError } from "../../shared/errors.ts";
import { hasExpensesInCategory } from "../expenses/index.ts";
import { assertUserExists } from "../users/index.ts";
import type { Category } from "./categories.types.ts";

export async function listCategories(_userId: number): Promise<Category[]> {
  throw new NotImplementedError();
}

export async function createCategory(userId: number, _name: string): Promise<Category> {
  await assertUserExists(userId);
  throw new NotImplementedError();
}

export async function deleteCategory(userId: number, categoryId: number): Promise<void> {
  await assertCategoryOwned(userId, categoryId);
  if (await hasExpensesInCategory(categoryId)) {
    // по spec: категорію з витратами не видаляємо
    throw new ConflictError("category has expenses");
  }
  throw new NotImplementedError();
}

export async function assertCategoryOwned(_userId: number, _categoryId: number): Promise<void> {
  throw new NotImplementedError();
}
